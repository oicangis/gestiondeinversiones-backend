import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateEntityDto } from './create-entity.dto';
import { UpdateEntityDto } from './update-entity.dto';

@Injectable()
export class EntitiesService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateEntityDto) {
    const existing = await this.prisma.entity.findFirst({
      where: { OR: [{ name: dto.name }, { code: dto.code }] },
    });
    if (existing) {
      throw new ConflictException(
        'Ya existe una entidad con ese nombre o código',
      );
    }
    return this.prisma.entity.create({ data: dto });
  }

  // Solo retorna entidades activas por defecto
  async findAll(includeInactive = false) {
    return this.prisma.entity.findMany({
      where: includeInactive ? undefined : { active: true },
      include: {
        members: {
          include: {
            user: {
              select: {
                id: true,
                username: true,
                firstName: true,
                lastName: true,
                email: true,
              },
            },
            memberOnRoles: { include: { role: true } },
          },
        },
        _count: { select: { requests: true } },
      },
      orderBy: { code: 'asc' },
    });
  }

  async findOne(id: string) {
    const entity = await this.prisma.entity.findUnique({
      where: { id },
      include: {
        members: {
          include: {
            user: {
              select: {
                id: true,
                username: true,
                firstName: true,
                lastName: true,
                email: true,
              },
            },
            memberOnRoles: { include: { role: true } },
          },
        },
        _count: { select: { requests: true } },
      },
    });

    if (!entity) {
      throw new NotFoundException(`Entidad con id "${id}" no encontrada`);
    }

    return entity;
  }

  async update(id: string, dto: UpdateEntityDto) {
    await this.findOne(id);

    const data: Prisma.EntityUpdateInput = {
      ...(dto.name !== undefined && { name: dto.name }),
      ...(dto.code !== undefined && { code: dto.code }),
      ...(dto.description !== undefined && { description: dto.description }),
      ...(dto.active !== undefined && { active: dto.active }),
    };

    return this.prisma.entity.update({ where: { id }, data });
  }

  async remove(id: string) {
    await this.findOne(id);
    await this.prisma.entity.delete({ where: { id } });
    return { message: `Entidad "${id}" eliminada correctamente` };
  }
}
