import { Test, TestingModule } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { UnauthorizedException } from '@nestjs/common';
import { AuthService } from './auth.service';
import { PrismaService } from '../prisma/prisma.service';
import * as bcrypt from 'bcrypt';

const mockPrismaService = {
  user: { findUnique: jest.fn() },
};
const mockJwtService = {
  sign: jest.fn().mockReturnValue('mock-jwt-token'),
};

describe('AuthService', () => {
  let service: AuthService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: mockPrismaService },
        { provide: JwtService, useValue: mockJwtService },
      ],
    }).compile();
    service = module.get<AuthService>(AuthService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('login', () => {
    it('debe retornar accessToken cuando las credenciales son correctas', async () => {
      const hashedPassword = await bcrypt.hash('password123', 12);
      mockPrismaService.user.findUnique.mockResolvedValue({
        id: 'user-uuid-1', username: 'jsmith', password: hashedPassword,
        firstName: 'Juan', lastName: 'Smith', email: 'jsmith@cimex.cu',
        entityMembers: [],
      });
      const result = await service.login({ username: 'jsmith', password: 'password123' });
      expect(result).toHaveProperty('accessToken', 'mock-jwt-token');
      expect(result.user).toMatchObject({ username: 'jsmith', firstName: 'Juan' });
    });

    it('debe lanzar UnauthorizedException cuando el usuario no existe', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(null);
      await expect(
        service.login({ username: 'noexiste', password: 'cualquiera' }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('debe lanzar UnauthorizedException cuando la contraseña es incorrecta', async () => {
      const hashedPassword = await bcrypt.hash('passwordcorrecto', 12);
      mockPrismaService.user.findUnique.mockResolvedValue({
        id: 'user-uuid-1', username: 'jsmith', password: hashedPassword,
        firstName: 'Juan', lastName: 'Smith', email: null, entityMembers: [],
      });
      await expect(
        service.login({ username: 'jsmith', password: 'passwordincorrecto' }),
      ).rejects.toThrow(UnauthorizedException);
    });
  });
});
