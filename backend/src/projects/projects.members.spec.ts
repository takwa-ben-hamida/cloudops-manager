import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { ProjectsService } from './projects.service';
import { PrismaService } from '../prisma/prisma.service';

// Tests des membres d'un projet (ajouter / retirer / lister)
describe('ProjectsService — membres', () => {
  let service: ProjectsService;

  const prismaMock = {
    project: { findUnique: jest.fn() },
    user: { findUnique: jest.fn() },
    projectMember: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      delete: jest.fn(),
    },
    team: { updateMany: jest.fn() },
    $transaction: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    // Par défaut, le projet n° 1 existe
    prismaMock.project.findUnique.mockResolvedValue({ id: 1 });

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProjectsService,
        { provide: PrismaService, useValue: prismaMock },
      ],
    }).compile();

    service = module.get<ProjectsService>(ProjectsService);
  });

  it('liste les membres d’un projet', async () => {
    prismaMock.projectMember.findMany.mockResolvedValue([{ id: 1 }]);

    const result = await service.findMembers(1);

    expect(result).toHaveLength(1);
  });

  it('ajoute un utilisateur au projet', async () => {
    prismaMock.user.findUnique.mockResolvedValue({ id: 2 });
    prismaMock.projectMember.findUnique.mockResolvedValue(null);
    prismaMock.projectMember.create.mockResolvedValue({
      id: 10,
      projectId: 1,
      userId: 2,
    });

    const result = await service.addMember(1, 2);

    expect(result.userId).toBe(2);
  });

  it('refuse un utilisateur déjà membre (409)', async () => {
    prismaMock.user.findUnique.mockResolvedValue({ id: 2 });
    prismaMock.projectMember.findUnique.mockResolvedValue({ id: 10 });

    await expect(service.addMember(1, 2)).rejects.toThrow(ConflictException);
    expect(prismaMock.projectMember.create).not.toHaveBeenCalled();
  });

  it('refuse un utilisateur introuvable (404)', async () => {
    prismaMock.user.findUnique.mockResolvedValue(null);

    await expect(service.addMember(1, 99)).rejects.toThrow(NotFoundException);
  });

  it('refuse un projet introuvable (404)', async () => {
    prismaMock.project.findUnique.mockResolvedValue(null);

    await expect(service.addMember(99, 2)).rejects.toThrow(NotFoundException);
  });

  it('retire un membre du projet', async () => {
    prismaMock.projectMember.findUnique.mockResolvedValue({ id: 10 });

    const result = await service.removeMember(1, 2);

    expect(prismaMock.$transaction).toHaveBeenCalled();
    expect(result.message).toBe('Membre retiré du projet');
  });

  it('renvoie 404 si l’utilisateur n’est pas membre', async () => {
    prismaMock.projectMember.findUnique.mockResolvedValue(null);

    await expect(service.removeMember(1, 2)).rejects.toThrow(NotFoundException);
    expect(prismaMock.$transaction).not.toHaveBeenCalled();
  });
});