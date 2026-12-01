import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
import { LoginDto } from './login.dto';
import { JwtPayload } from '../common/types/jwt-payload.type';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  async login(loginDto: LoginDto) {
    const { username, password } = loginDto;

    // Buscar usuario
    const user = await this.prisma.user.findUnique({
      where: { username },
      include: {
        entityMembers: {
          include: {
            entity: true,
            memberOnRoles: {
              include: { role: true },
            },
          },
        },
      },
    });

    if (!user) {
      throw new UnauthorizedException('Credenciales incorrectas');
    }

    // Validar contraseña
    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      throw new UnauthorizedException('Credenciales incorrectas');
    }

    // Generar token JWT
    const payload: JwtPayload = {
      sub: user.id,
      username: user.username,
    };

    const accessToken = this.jwtService.sign(payload);

    // Retornar token y datos básicos del usuario
    return {
      accessToken,
      user: {
        id: user.id,
        username: user.username,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        entityMembers: user.entityMembers.map((em) => ({
          entityId: em.entityId,
          entityName: em.entity.name,
          entityCode: em.entity.code,
          roles: em.memberOnRoles.map((mor) => mor.role.name),
        })),
      },
    };
  }

  async getProfile(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        entityMembers: {
          include: {
            entity: true,
            memberOnRoles: {
              include: { role: true },
            },
          },
        },
      },
    });

    if (!user) {
      throw new UnauthorizedException('Usuario no encontrado');
    }

    const { password: _password, ...userWithoutPassword } = user;
    return userWithoutPassword;
  }
}
