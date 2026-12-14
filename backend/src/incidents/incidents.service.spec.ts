
import { Test, TestingModule } from '@nestjs/testing';
import {
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { IncidentsService } from './incidents.service';
import { PrismaService } from '../prisma/prisma.service';

describe('IncidentsService', () => {
  let service: IncidentsService;

  const prismaMock = {
    incident: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    alert: {
      findUnique: jest.fn(),
    },
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        IncidentsService,
        { provide: PrismaService, useValue: prismaMock },
      ],
    }).compile();

    service = module.get<IncidentsService>(IncidentsService);
  });

  it('récupère la liste des incidents', async () => {
    prismaMock.incident.findMany.mockResolvedValue([{ id: 1 }]);

    const result = await service.findAll();

    expect(result).toHaveLength(1);
    expect(prismaMock.incident.findMany).toHaveBeenCalled();
  });

  it('récupère un incident par son ID', async () => {
    prismaMock.incident.findUnique.mockResolvedValue({
      id: 1,
      description: 'Serveur indisponible',
      status: 'OPEN',
      alert: null,
    });

    const result = await service.findOne(1);

    expect(result.id).toBe(1);
    expect(result.status).toBe('OPEN');
  });

  it('renvoie 404 si l’incident est introuvable', async () => {
    prismaMock.incident.findUnique.mockResolvedValue(null);

    await expect(service.findOne(99)).rejects.toThrow(NotFoundException);
  });

  it('modifie le statut OPEN vers IN_PROGRESS', async () => {
    prismaMock.incident.findUnique.mockResolvedValue({
      id: 1,
      status: 'OPEN',
      alert: null,
    });

    prismaMock.incident.update.mockResolvedValue({
      id: 1,
      status: 'IN_PROGRESS',
    });

    const result = await service.updateStatus(1, {
      status: 'IN_PROGRESS',
    });

    expect(result.status).toBe('IN_PROGRESS');
  });

  it('modifie le statut IN_PROGRESS vers RESOLVED', async () => {
    prismaMock.incident.findUnique.mockResolvedValue({
      id: 1,
      status: 'IN_PROGRESS',
      alert: null,
    });

    prismaMock.incident.update.mockResolvedValue({
      id: 1,
      status: 'RESOLVED',
    });

    const result = await service.updateStatus(1, {
      status: 'RESOLVED',
    });

    expect(result.status).toBe('RESOLVED');
  });

  it('refuse une transition directe de OPEN vers RESOLVED', async () => {
    prismaMock.incident.findUnique.mockResolvedValue({
      id: 1,
      status: 'OPEN',
      alert: null,
    });

    await expect(
      service.updateStatus(1, { status: 'RESOLVED' }),
    ).rejects.toThrow(ConflictException);

    expect(prismaMock.incident.update).not.toHaveBeenCalled();
  });

  it('refuse de modifier un incident déjà résolu', async () => {
    prismaMock.incident.findUnique.mockResolvedValue({
      id: 1,
      status: 'RESOLVED',
      alert: null,
    });

    await expect(
      service.updateStatus(1, { status: 'IN_PROGRESS' }),
    ).rejects.toThrow(ConflictException);
  });

  it('crée un incident associé à une alerte existante', async () => {
    prismaMock.alert.findUnique.mockResolvedValue({ id: 5 });

    prismaMock.incident.create.mockResolvedValue({
      id: 1,
      description: 'CPU élevé',
      status: 'OPEN',
      alertId: 5,
      alert: { id: 5 },
    });

    const result = await service.create({
      description: 'CPU élevé',
      alertId: 5,
    });

    expect(result.alertId).toBe(5);
    expect(prismaMock.incident.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          description: 'CPU élevé',
          alertId: 5,
        }),
      }),
    );
  });

  it('refuse de créer un incident avec une alerte inexistante', async () => {
    prismaMock.alert.findUnique.mockResolvedValue(null);

    await expect(
      service.create({
        description: 'CPU élevé',
        alertId: 99,
      }),
    ).rejects.toThrow(NotFoundException);

    expect(prismaMock.incident.create).not.toHaveBeenCalled();
  });
});
