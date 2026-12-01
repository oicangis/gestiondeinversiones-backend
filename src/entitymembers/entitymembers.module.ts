import { Module } from '@nestjs/common';
import { EntityMembersController } from './entitymembers.controller';
import { EntityMembersService } from './entitymembers.service';

@Module({
  controllers: [EntityMembersController],
  providers: [EntityMembersService],
  exports: [EntityMembersService],
})
export class EntityMembersModule {}
