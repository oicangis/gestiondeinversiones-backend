import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AssignMemberDto } from './assignmember.dto';

@Injectable()
export class EntityMembersService {
  constructor(private readonly prisma: PrismaService) {}

  /**
    Asigna un usuario a una entidad con uno o más roles.
    Si el usuario ya es miembro, agrega los roles nuevos.
    POST /entities/:entityId/members
   */
  async assignMember(entityId: string, dto: AssignMemberDto) {
    // 1. Verificar que la entidad existe
    const entity = await this.prisma.entity.findUnique({
      where: { id: entityId },
    });
    if (!entity) {
      throw new NotFoundException(`Entidad "${entityId}" no encontrada`);
    }

    // 2. Verificar que el usuario existe
    const user = await this.prisma.user.findUnique({
      where: { id: dto.userId },
    });
    if (!user) {
      throw new NotFoundException(`Usuario "${dto.userId}" no encontrado`);
    }

    // 3. Verificar que todos los roles existen
    const roles = await this.prisma.role.findMany({
      where: { id: { in: dto.roleIds } },
    });
    if (roles.length !== dto.roleIds.length) {
      throw new BadRequestException(
        'Uno o más roleIds no corresponden a roles existentes',
      );
    }

    // 4. Crear o recuperar el EntityMember
    let member = await this.prisma.entityMember.findUnique({
      where: {
        userId_entityId: { userId: dto.userId, entityId },
      },
    });

    if (!member) {
      member = await this.prisma.entityMember.create({
        data: { userId: dto.userId, entityId },
      });
    }

    // 5. Agregar los roles que no tenga ya asignados
    const existingRoles = await this.prisma.memberOnRole.findMany({
      where: { memberId: member.id },
    });
    const existingRoleIds = existingRoles.map((r) => r.roleId);
    const newRoleIds = dto.roleIds.filter((id) => !existingRoleIds.includes(id));

    if (newRoleIds.length === 0) {
      throw new ConflictException(
        'El usuario ya tiene todos los roles indicados en esta entidad',
      );
    }

    await this.prisma.memberOnRole.createMany({
      data: newRoleIds.map((roleId) => ({
        memberId: member.id,
        roleId,
      })),
    });

    // 6. Retornar el miembro actualizado con sus roles
    return this.prisma.entityMember.findUnique({
      where: { id: member.id },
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
    });
  }

  /**
    Lista todos los miembros de una entidad.
    GET /entities/:entityId/members
   */
  async findMembersByEntity(entityId: string) {
    const entity = await this.prisma.entity.findUnique({
      where: { id: entityId },
    });
    if (!entity) {
      throw new NotFoundException(`Entidad "${entityId}" no encontrada`);
    }

    return this.prisma.entityMember.findMany({
      where: { entityId },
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
    });
  }

  /**
    Elimina un rol específico de un miembro en una entidad.
    DELETE /entities/:entityId/members/:userId/roles/:roleId
   */
  async removeRole(entityId: string, userId: string, roleId: string) {
    const member = await this.prisma.entityMember.findUnique({
      where: { userId_entityId: { userId, entityId } },
    });
    if (!member) {
      throw new NotFoundException(
        `El usuario "${userId}" no es miembro de la entidad "${entityId}"`,
      );
    }

    const memberOnRole = await this.prisma.memberOnRole.findUnique({
      where: { memberId_roleId: { memberId: member.id, roleId } },
    });
    if (!memberOnRole) {
      throw new NotFoundException(
        `El usuario no tiene el rol "${roleId}" en esta entidad`,
      );
    }

    await this.prisma.memberOnRole.delete({
      where: { memberId_roleId: { memberId: member.id, roleId } },
    });

    // Si no le quedan roles, eliminar el EntityMember también
    const remainingRoles = await this.prisma.memberOnRole.count({
      where: { memberId: member.id },
    });
    if (remainingRoles === 0) {
      await this.prisma.entityMember.delete({ where: { id: member.id } });
      return { message: 'Rol eliminado. El usuario ya no tiene membresía en esta entidad.' };
    }

    return { message: `Rol eliminado correctamente del usuario en la entidad` };
  }

  /**
    Elimina completamente a un usuario de una entidad (todos sus roles).
    DELETE /entities/:entityId/members/:userId
   */
  async removeMember(entityId: string, userId: string) {
    const member = await this.prisma.entityMember.findUnique({
      where: { userId_entityId: { userId, entityId } },
    });
    if (!member) {
      throw new NotFoundException(
        `El usuario "${userId}" no es miembro de la entidad "${entityId}"`,
      );
    }

    await this.prisma.entityMember.delete({ where: { id: member.id } });
    return { message: `Usuario eliminado de la entidad correctamente` };
  }

  /**
    Verifica si un usuario tiene un rol específico en una entidad.
    Usado internamente por otros servicios para autorización.
   */
  async userHasRoleInEntity(
    userId: string,
    entityId: string,
    roleName: string,
  ): Promise<boolean> {
    const result = await this.prisma.entityMember.findFirst({
      where: {
        userId,
        entityId,
        memberOnRoles: {
          some: { role: { name: roleName } },
        },
      },
    });
    return result !== null;
  }
}
