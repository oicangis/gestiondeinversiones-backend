import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_PIPE } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { EntitiesModule } from './entities/entities.module';
import { RolesModule } from './roles/roles.module';
import { EntityMembersModule } from './entitymembers/entitymembers.module';
import { RequestsModule } from './requests/requests.module';
import { PdfModule } from './pdf/pdf.module';
import { DocusealModule } from './docuseal/docuseal.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    AuthModule,
    UsersModule,
    EntitiesModule,
    RolesModule,
    EntityMembersModule,
    RequestsModule,
    PdfModule,
    DocusealModule,
  ],
  providers: [
    {
      provide: APP_PIPE,
      useValue: new ValidationPipe({
        whitelist:            true,
        forbidNonWhitelisted: true,
        transform:            true,
      }),
    },
  ],
})
export class AppModule {}
