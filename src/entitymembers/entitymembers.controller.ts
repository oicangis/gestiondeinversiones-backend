import {
  Controller, Get, Post, Delete,
  Param, Body, UseGuards,
} from '@nestjs/common';
import { EntityMembersService } from './entitymembers.service';
import { AssignMemberDto } from './assignmember.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';

@Controller('entities/:entityId/members')
@UseGuards(JwtAuthGuard)
export class EntityMembersController {
  constructor(private readonly entityMembersService: EntityMembersService) {}

  /**
   POST /entities/:entityId/members
    Asigna un usuario a la entidad con uno o más roles
   */
  @Post()
  assignMember(
    @Param('entityId') entityId: string,
    @Body() dto: AssignMemberDto,
  ) {
    return this.entityMembersService.assignMember(entityId, dto);
  }

  /**
    GET /entities/:entityId/members
    Lista todos los miembros de la entidad
   */
  @Get()
  findAll(@Param('entityId') entityId: string) {
    return this.entityMembersService.findMembersByEntity(entityId);
  }

  /**
    DELETE /entities/:entityId/members/:userId
    Elimina completamente a un usuario de la entidad
   */
  @Delete(':userId')
  removeMember(
    @Param('entityId') entityId: string,
    @Param('userId') userId: string,
  ) {
    return this.entityMembersService.removeMember(entityId, userId);
  }

  /**
    DELETE /entities/:entityId/members/:userId/roles/:roleId
    Elimina un rol específico de un usuario en la entidad
   */
  @Delete(':userId/roles/:roleId')
  removeRole(
    @Param('entityId') entityId: string,
    @Param('userId') userId: string,
    @Param('roleId') roleId: string,
  ) {
    return this.entityMembersService.removeRole(entityId, userId, roleId);
  }
}
