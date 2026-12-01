import {
  Controller, Get, Post, Patch, Param,
  Body, UseGuards,
} from '@nestjs/common';
import { RequestsService } from './requests.service';
import { CreateRequestDto } from './create-request.dto';
import { RejectRequestDto } from './reject-request.dto';
import { AssignNumberDto } from './assign-number.dto';
import { UpdateRequestDto } from './update-request.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';

// Tipo mínimo del usuario inyectado por JwtAuthGuard
interface AuthUser {
  id: string;
  username: string;
}

@Controller('requests')
@UseGuards(JwtAuthGuard)
export class RequestsController {
  constructor(private readonly requestsService: RequestsService) {}

  /**
    POST /requests
    Crea una nueva solicitud de inversión (Solicitante)
   */
  @Post()
  create(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateRequestDto,
  ) {
    return this.requestsService.create(user.id, dto);
  }

  /**
    GET /requests
    Lista las solicitudes visibles para el usuario autenticado
   */
  @Get()
  findAll(@CurrentUser() user: AuthUser) {
    return this.requestsService.findAll(user.id);
  }

  /**
    GET /requests/pending
    Lista solicitudes pendientes de aprobación para el usuario
   */
  @Get('pending')
  findPending(@CurrentUser() user: AuthUser) {
    return this.requestsService.findPending(user.id);
  }

  /**
    GET /requests/rejected
    Lista solicitudes rechazadas del Solicitante para corrección
   */
  @Get('rejected')
  findRejected(@CurrentUser() user: AuthUser) {
    return this.requestsService.findRejected(user.id);
  }

  /**
    GET /requests/:id
    Detalle completo de una solicitud
   */
  @Get(':id')
    findOne(
      @CurrentUser() user: AuthUser,
      @Param('id') id: string,
    ) {
    return this.requestsService.findOne(user.id, id);
  }

  /**
    PATCH /requests/:id/submit
    El Solicitante envía la solicitud al Director Económico
   */
  @Patch(':id/submit')
  submit(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ) {
    return this.requestsService.submit(user.id, id);
  }

  /**
    PATCH /requests/:id/approve
    Aprueba la solicitud y la avanza al siguiente nivel
   */
  @Patch(':id/approve')
  approve(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ) {
    return this.requestsService.approve(user.id, id);
  }

  /**
    PATCH /requests/:id/reject
    Rechaza la solicitud con motivo y observaciones
   */
  @Patch(':id/reject')
  reject(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: RejectRequestDto,
  ) {
    return this.requestsService.reject(user.id, id, dto);
  }

  /**
    PATCH /requests/:id/resubmit
    El Solicitante corrige y reenvía una solicitud rechazada
   */
  @Patch(':id/resubmit')
  resubmit(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateRequestDto,
  ) {
    return this.requestsService.resubmit(user.id, id, dto);
  }

  /**
    PATCH /requests/:id/assign-number
    El Especialista asigna el número de aprobación del Comité
   */
  @Patch(':id/assign-number')
  assignNumber(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: AssignNumberDto,
  ) {
    return this.requestsService.assignNumber(user.id, id, dto);
  }
}
