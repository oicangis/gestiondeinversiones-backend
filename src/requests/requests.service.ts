import {
  Injectable, NotFoundException,
  ForbiddenException, BadRequestException, Logger,
} from '@nestjs/common';
import { RequestStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { PdfService } from '../pdf/pdf.service';
import { DocusealService } from '../docuseal/docuseal.service';
import { CreateRequestDto } from './create-request.dto';
import { RejectRequestDto } from './reject-request.dto';
import { AssignNumberDto } from './assign-number.dto';
import { UpdateRequestDto } from './update-request.dto';

const ROLES = {
  SOLICITANTE:'SOLICITANTE',
  DIRECTOR_ECONOMICO:'DIRECTOR_ECONOMICO',
  JEFE_DE_ENTIDAD:'JEFE_DE_ENTIDAD',
  ESPECIALISTA_INVERSIONES: 'ESPECIALISTA_INVERSIONES',
} as const;

const REQUEST_INCLUDE = {
  entity: { select: { id: true, name: true, code: true } },
  creator: { select: { id: true, username: true, firstName: true, lastName: true, email: true } },
} satisfies Prisma.RequestInclude;

const APPROVABLE: RequestStatus[] = [
  RequestStatus.PENDING_ECONOMY,
  RequestStatus.PENDING_ENTITY_HEAD,
  RequestStatus.PENDING_SPECIALIST,
];

@Injectable()
export class RequestsService {
  private readonly logger = new Logger(RequestsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly pdf: PdfService,
    private readonly docuseal: DocusealService,
  ) {}

  // Helpers 

  private async hasRole(userId: string, entityId: string, roleName: string) {
    const r = await this.prisma.entityMember.findFirst({
      where: { userId, entityId, memberOnRoles: { some: { role: { name: roleName } } } },
    });
    return r !== null;
  }

  private async generateRequestNumber(): Promise<string> {
    const date = new Date();
    const datePart = date.toISOString().slice(0, 10).replace(/-/g, '');
    const count = await this.prisma.request.count();
    const seq = String(count + 1).padStart(4, '0');
    return `REQ-${datePart}-${seq}`;
  }

  private async findOrFail(id: string) {
    const r = await this.prisma.request.findUnique({ where: { id }, include: REQUEST_INCLUDE });
    if (!r) throw new NotFoundException(`Solicitud "${id}" no encontrada`);
    return r;
  }

  //  CU: Crear 

  async create(userId: string, dto: CreateRequestDto) {
    if (!await this.hasRole(userId, dto.entityId, ROLES.SOLICITANTE))
      throw new ForbiddenException('No tienes rol de Solicitante en la entidad seleccionada');

    const entity = await this.prisma.entity.findUnique({ where: { id: dto.entityId } });
    if (!entity?.active) throw new BadRequestException('La entidad no está activa');

    const requestNumber = await this.generateRequestNumber();

    return this.prisma.request.create({
      data: {
        requestNumber,
        entityId: dto.entityId,
        creatorId: userId,
        program: dto.program,
        investmentType: dto.investmentType,
        description: dto.description,
        amount: dto.amount,
        provider: dto.provider,
        destination: dto.destination,
        justification: dto.justification,
        isReplacement: dto.isReplacement ?? false,
        providerOfferUrl: dto.providerOfferUrl,
        status: RequestStatus.DRAFT,
      },
      include: REQUEST_INCLUDE,
    });
  }

  // CU: Enviar 

  async submit(userId: string, requestId: string) {
    const request = await this.findOrFail(requestId);

    if (request.status !== RequestStatus.DRAFT)
      throw new BadRequestException('Solo se pueden enviar solicitudes en estado Borrador');
    if (request.creatorId !== userId)
      throw new ForbiddenException('Solo el creador puede enviar la solicitud');

    const creator = await this.prisma.user.findUnique({ where: { id: userId } });

    // 1. Generar PDF y guardarlo localmente
    const { buffer: pdfBuffer, localUrl } = await this.pdf.generateAndSave({
      requestNumber: request.requestNumber,
      createdAt:request.createdAt,
      entity: { name: request.entity.name, code: request.entity.code },
      creator: { firstName: request.creator.firstName, lastName: request.creator.lastName },
      program: request.program,
      investmentType: request.investmentType,
      description: request.description,
      amount: request.amount,
      provider: request.provider,
      destination: request.destination,
      isReplacement: request.isReplacement,
      justification: request.justification,
      providerOfferUrl: request.providerOfferUrl,
    });

    this.logger.log(`PDF generado: ${localUrl}`);

    // 2. Intentar firma digital con DocuSeal (Pro Edition)
    let signingUrl: string | null = null;
    try {
      const result = await this.docuseal.createSignatureRequest({
        requestId: requestId,
        requestNumber: request.requestNumber,
        signerName: `${request.creator.firstName} ${request.creator.lastName}`,
        signerEmail: creator?.email ?? `${request.creator.username}@cimex.cu`,
        pdfBuffer,
      });
      signingUrl = result.signingUrl;
      this.logger.log(`Firma digital creada en DocuSeal: ${signingUrl}`);
    } catch (err: any) {
      // DocuSeal Pro hay que pagarlo xd — el PDF local sigue accesible
      this.logger.warn(
        `DocuSeal no disponible (requiere Pro Edition). PDF accesible en: ${localUrl}. Error: ${err?.message}`,
      );
    }

    // 3. Actualizar solicitud — guardar URL del PDF local siempre
    return this.prisma.request.update({
      where: { id: requestId },
      data: {
        status:              RequestStatus.PENDING_ECONOMY,
        signedByRequestorAt: new Date(),
        rejectionReason:       null,
        rejectionObservations: null,
        // Si DocuSeal funcionó URL de firma, si no URL del PDF local
        finalPdfUrl: signingUrl ?? localUrl,
      },
      include: REQUEST_INCLUDE,
    });
  }

  // CU: Aprobar 

  async approve(userId: string, requestId: string) {
    const request  = await this.findOrFail(requestId);
    const entityId = request.entityId;
    let nextStatus:     RequestStatus;
    let signatureField: Prisma.RequestUpdateInput = {};

    switch (request.status) {
      case RequestStatus.PENDING_ECONOMY:
        if (!await this.hasRole(userId, entityId, ROLES.DIRECTOR_ECONOMICO))
          throw new ForbiddenException('Se requiere rol de Director Económico');
        nextStatus     = RequestStatus.PENDING_ENTITY_HEAD;
        signatureField = { signedByEconomyAt: new Date() };
        break;
      case RequestStatus.PENDING_ENTITY_HEAD:
        if (!await this.hasRole(userId, entityId, ROLES.JEFE_DE_ENTIDAD))
          throw new ForbiddenException('Se requiere rol de Jefe de Entidad');
        nextStatus     = RequestStatus.PENDING_SPECIALIST;
        signatureField = { signedByEntityHeadAt: new Date() };
        break;
      case RequestStatus.PENDING_SPECIALIST:
        if (!await this.hasRole(userId, entityId, ROLES.ESPECIALISTA_INVERSIONES))
          throw new ForbiddenException('Se requiere rol de Especialista de Inversiones');
        nextStatus     = RequestStatus.APPROVED;
        signatureField = { approvedBySpecialistAt: new Date() };
        break;
      default:
        throw new BadRequestException('La solicitud no puede aprobarse en su estado actual');
    }

    return this.prisma.request.update({
      where: { id: requestId },
      data:  { status: nextStatus, currentHolderId: userId, ...signatureField },
      include: REQUEST_INCLUDE,
    });
  }

  // CU: Rechazar 

  async reject(userId: string, requestId: string, dto: RejectRequestDto) {
    const request = await this.findOrFail(requestId);

    if (!APPROVABLE.includes(request.status))
      throw new BadRequestException('La solicitud no está en estado que permita rechazo');

    const hasRole = await this.prisma.entityMember.findFirst({
      where: {
        userId, entityId: request.entityId,
        memberOnRoles: {
          some: {
            role: { name: { in: [ROLES.DIRECTOR_ECONOMICO, ROLES.JEFE_DE_ENTIDAD, ROLES.ESPECIALISTA_INVERSIONES] } },
          },
        },
      },
    });
    if (!hasRole) throw new ForbiddenException('No tienes permisos para rechazar esta solicitud');

    return this.prisma.request.update({
      where: { id: requestId },
      data: {
        status:                RequestStatus.REJECTED,
        currentHolderId:       null,
        rejectionReason:       dto.rejectionReason,
        rejectionObservations: dto.rejectionObservations,
      },
      include: REQUEST_INCLUDE,
    });
  }

  // CU: Resubmit 
  async resubmit(userId: string, requestId: string, dto: UpdateRequestDto) {
    const request = await this.findOrFail(requestId);
    if (request.status !== RequestStatus.REJECTED)
      throw new BadRequestException('Solo se pueden corregir solicitudes rechazadas');
    if (request.creatorId !== userId)
      throw new ForbiddenException('Solo el creador puede corregir la solicitud');

    const data: Prisma.RequestUpdateInput = {
      ...(dto.program        && { program:        dto.program        }),
      ...(dto.investmentType && { investmentType: dto.investmentType }),
      ...(dto.description    && { description:    dto.description    }),
      ...(dto.amount         && { amount:         dto.amount         }),
      ...(dto.provider       && { provider:       dto.provider       }),
      ...(dto.destination    && { destination:    dto.destination    }),
      ...(dto.justification  && { justification:  dto.justification  }),
      ...(dto.isReplacement  !== undefined && { isReplacement: dto.isReplacement }),
      ...(dto.providerOfferUrl && { providerOfferUrl: dto.providerOfferUrl }),
      status:               RequestStatus.PENDING_ECONOMY,
      signedByRequestorAt:  new Date(),
      rejectionReason:      null,
      rejectionObservations: null,
    };

    return this.prisma.request.update({ where: { id: requestId }, data, include: REQUEST_INCLUDE });
  }

  // CU: Asignar Número 

  async assignNumber(userId: string, requestId: string, dto: AssignNumberDto) {
    const request = await this.findOrFail(requestId);
    if (request.status !== RequestStatus.APPROVED)
      throw new BadRequestException('Solo se puede asignar número a solicitudes aprobadas');
    if (!await this.hasRole(userId, request.entityId, ROLES.ESPECIALISTA_INVERSIONES))
      throw new ForbiddenException('Solo el Especialista puede asignar el número de aprobación');

    return this.prisma.request.update({
      where: { id: requestId },
      data:  { approvalNumber: dto.approvalNumber },
      include: REQUEST_INCLUDE,
    });
  }

  // Consultas

  async findAll(userId: string) {
    const memberships = await this.prisma.entityMember.findMany({
      where:   { userId },
      include: { memberOnRoles: { include: { role: true } } },
    });
    if (memberships.length === 0) return [];

    const entityIds     = memberships.map((m) => m.entityId);
    const roleNames     = memberships.flatMap((m) => m.memberOnRoles.map((mor) => mor.role.name));
    const isApprover    = roleNames.some((r) =>
      [ROLES.DIRECTOR_ECONOMICO, ROLES.JEFE_DE_ENTIDAD, ROLES.ESPECIALISTA_INVERSIONES].includes(r as any));
    const isSolicitante = roleNames.includes(ROLES.SOLICITANTE);

    const orConditions: Prisma.RequestWhereInput[] = [];
    if (isSolicitante) orConditions.push({ creatorId: userId });
    if (isApprover) {
      orConditions.push({
        entityId: { in: entityIds },
        status:   { in: [RequestStatus.PENDING_ECONOMY, RequestStatus.PENDING_ENTITY_HEAD,
                         RequestStatus.PENDING_SPECIALIST, RequestStatus.APPROVED] },
      });
    }
    if (orConditions.length === 0) return [];

    return this.prisma.request.findMany({
      where:   { OR: orConditions },
      include: REQUEST_INCLUDE,
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(userId: string, requestId: string) {
    const request = await this.prisma.request.findUnique({
      where:   { id: requestId },
      include: { ...REQUEST_INCLUDE, entity: true },
    });
    if (!request) throw new NotFoundException(`Solicitud "${requestId}" no encontrada`);

    const hasAccess = await this.prisma.entityMember.findFirst({
      where: { userId, entityId: request.entityId },
    });
    if (!hasAccess && request.creatorId !== userId)
      throw new ForbiddenException('No tienes acceso a esta solicitud');

    return request;
  }

  async findRejected(userId: string) {
    return this.prisma.request.findMany({
      where:   { creatorId: userId, status: RequestStatus.REJECTED },
      include: REQUEST_INCLUDE,
      orderBy: { updatedAt: 'desc' },
    });
  }

  async findPending(userId: string) {
    const memberships = await this.prisma.entityMember.findMany({ where: { userId } });
    const entityIds   = memberships.map((m) => m.entityId);
    return this.prisma.request.findMany({
      where:   { entityId: { in: entityIds }, status: { in: APPROVABLE } },
      include: REQUEST_INCLUDE,
      orderBy: { createdAt: 'asc' },
    });
  }
}
