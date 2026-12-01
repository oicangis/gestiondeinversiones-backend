import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, ConflictException } from '@nestjs/common';
import { UsersService } from './users.service';
import { PrismaService } from '../prisma/prisma.service';

const mockPrismaService = {
  user: {
    findUnique: jest.fn(),
    findMany: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  },
};

describe('UsersService', () => {
  let service: UsersService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();
    service = module.get<UsersService>(UsersService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('create', () => {
    it('debe crear un usuario y retornar los datos sin contraseña', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(null);
      mockPrismaService.user.create.mockResolvedValue({
        id: 'user-uuid-1', username: 'jsmith', password: 'hashed',
        firstName: 'Juan', lastName: 'Smith', email: 'jsmith@cimex.cu',
      });
      const result = await service.create({
        username: 'jsmith', password: 'password123',
        firstName: 'Juan', lastName: 'Smith', email: 'jsmith@cimex.cu',
      });
      expect(result).not.toHaveProperty('password');
      expect(result).toMatchObject({ username: 'jsmith', firstName: 'Juan' });
    });

    it('debe lanzar ConflictException si el username ya existe', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue({ id: 'existing' });
      await expect(
        service.create({ username: 'jsmith', password: 'password123', firstName: 'Juan', lastName: 'Smith' }),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('findOne', () => {
    it('debe lanzar NotFoundException si el usuario no existe', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(null);
      await expect(service.findOne('uuid-inexistente')).rejects.toThrow(NotFoundException);
    });
  });
});
