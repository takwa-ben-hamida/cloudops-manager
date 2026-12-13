import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { ServersService } from './servers.service';
import { PrismaService } from '../prisma/prisma.service';

describe('ServersService', () => {
  let service: ServersService;

  // Faux Prisma : les tests ne touchent pas la vraie base de données
  const prismaMock = {
    server: {
      findUnique: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    project: { findUnique: jest.fn() },
    application: { count: jest.fn() },
    metric: { count: jest.fn() },
    alertRule: { count: jest.fn() },
    alert: { count: jest.fn() },
  };

  // Aucun lien par défaut
  function noLinks() {
    prismaMock.application.count.mockResolvedValue(0);
    prismaMock.metric.count.mockResolvedValue(0);
    prismaMock.alertRule.count.mockResolvedValue(0);
    prismaMock.alert.count.mockResolvedValue(0);
  }

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ServersService,
        { provide: PrismaService, useValue: prismaMock },
      ],
    }).compile();

    service = module.get<ServersService>(ServersService);
  });

  it('renvoie le détail d’un serveur', async () => {
    prismaMock.server.findUnique.mockResolvedValue({ id: 1, name: 'Web 01' });

    const result = await service.findOne(1);

    expect(result.name).toBe('Web 01');
  });

  it('renvoie 404 si le serveur est introuvable', async () => {
    prismaMock.server.findUnique.mockResolvedValue(null);

    await expect(service.findOne(99)).rejects.toThrow(NotFoundException);
  });

  it('modifie seulement les champs envoyés', async () => {
    prismaMock.server.findUnique.mockResolvedValue({ id: 1 });
    prismaMock.server.update.mockResolvedValue({ id: 1, cpu: 8 });

    await service.update(1, { cpu: 8 });

    expect(prismaMock.server.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 1 }, data: { cpu: 8 } }),
    );
  });

  it('refuse de déplacer un serveur vers un projet inexistant (404)', async () => {
    prismaMock.server.findUnique.mockResolvedValue({ id: 1 });
    prismaMock.project.findUnique.mockResolvedValue(null);

    await expect(service.update(1, { projectId: 42 })).rejects.toThrow(
      NotFoundException,
    );
    expect(prismaMock.server.update).not.toHaveBeenCalled();
  });

  it('change le statut d’un serveur', async () => {
    prismaMock.server.findUnique.mockResolvedValue({ id: 1 });
    prismaMock.server.update.mockResolvedValue({
      id: 1,
      status: 'MAINTENANCE',
    });

    const result = await service.updateStatus(1, 'MAINTENANCE');

    expect(result.status).toBe('MAINTENANCE');
  });

  it('supprime un serveur sans lien', async () => {
    prismaMock.server.findUnique.mockResolvedValue({ id: 1 });
    noLinks();

    await service.remove(1);

    expect(prismaMock.server.delete).toHaveBeenCalledWith({ where: { id: 1 } });
  });

  it('refuse de supprimer un serveur avec des applications ou métriques (409)', async () => {
    prismaMock.server.findUnique.mockResolvedValue({ id: 1 });
    noLinks();
    prismaMock.application.count.mockResolvedValue(2);
    prismaMock.metric.count.mockResolvedValue(5);

    await expect(service.remove(1)).rejects.toThrow(
      'Suppression impossible : le serveur est lié à 2 application(s), 5 métrique(s)',
    );
    expect(prismaMock.server.delete).not.toHaveBeenCalled();
  });

  it('renvoie 404 en supprimant un serveur introuvable', async () => {
    prismaMock.server.findUnique.mockResolvedValue(null);

    await expect(service.remove(99)).rejects.toThrow(NotFoundException);
  });

  it('lève bien une ConflictException pour un serveur lié', async () => {
    prismaMock.server.findUnique.mockResolvedValue({ id: 1 });
    noLinks();
    prismaMock.alert.count.mockResolvedValue(1);

    await expect(service.remove(1)).rejects.toThrow(ConflictException);
  });
});