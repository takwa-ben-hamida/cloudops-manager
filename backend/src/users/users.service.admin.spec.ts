import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { UsersService } from './users.service';
import { PrismaService } from '../prisma/prisma.service';

// Tests de la gestion des utilisateurs par l'ADMIN (modifier / supprimer)
describe('UsersService — gestion ADMIN', () => {
  let service: UsersService;

  const prismaMock = {
    user: {
      findUnique: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    projectMember: { count: jest.fn() },
  };

  const ADMIN_ID = 1;

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: PrismaService, useValue: prismaMock },
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);
  });

  it('change le rôle d’un autre utilisateur', async () => {
    prismaMock.user.findUnique.mockResolvedValue({ id: 2 });
    prismaMock.user.update.mockResolvedValue({ id: 2, role: 'DEVOPS' });

    const result = await service.update(2, { role: 'DEVOPS' }, ADMIN_ID);

    expect(result.role).toBe('DEVOPS');
  });

  it('refuse que l’admin retire son propre rôle ADMIN (400)', async () => {
    prismaMock.user.findUnique.mockResolvedValue({ id: ADMIN_ID });

    await expect(
      service.update(ADMIN_ID, { role: 'VIEWER' }, ADMIN_ID),
    ).rejects.toThrow(BadRequestException);
    expect(prismaMock.user.update).not.toHaveBeenCalled();
  });

  it('hache le nouveau mot de passe', async () => {
    prismaMock.user.findUnique.mockResolvedValue({ id: 2 });
    prismaMock.user.update.mockResolvedValue({ id: 2 });

    await service.update(2, { password: 'nouveau123' }, ADMIN_ID);

    const data = prismaMock.user.update.mock.calls[0][0].data;
    expect(data.password).toBeDefined();
    expect(data.password).not.toBe('nouveau123');
  });

  it('renvoie 404 si l’utilisateur à modifier est introuvable', async () => {
    prismaMock.user.findUnique.mockResolvedValue(null);

    await expect(
      service.update(99, { role: 'VIEWER' }, ADMIN_ID),
    ).rejects.toThrow(NotFoundException);
  });

  it('supprime un utilisateur sans projet', async () => {
    prismaMock.user.findUnique.mockResolvedValue({ id: 2 });
    prismaMock.projectMember.count.mockResolvedValue(0);

    await service.remove(2, ADMIN_ID);

    expect(prismaMock.user.delete).toHaveBeenCalledWith({ where: { id: 2 } });
  });

  it('refuse que l’admin supprime son propre compte (400)', async () => {
    await expect(service.remove(ADMIN_ID, ADMIN_ID)).rejects.toThrow(
      BadRequestException,
    );
  });

  it('refuse de supprimer un membre de projet (409)', async () => {
    prismaMock.user.findUnique.mockResolvedValue({ id: 2 });
    prismaMock.projectMember.count.mockResolvedValue(1);

    await expect(service.remove(2, ADMIN_ID)).rejects.toThrow(
      ConflictException,
    );
    expect(prismaMock.user.delete).not.toHaveBeenCalled();
  });
});