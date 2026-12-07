import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { AlertsService } from './alerts.service';
import { PrismaService } from '../prisma/prisma.service';

describe('AlertsService', () => {
  let service: AlertsService;

  // Faux Prisma : les tests ne touchent pas la vraie base de données
  const prismaMock = {
    server: { findUnique: jest.fn() },
    alertRule: {
      create: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    alert: {
      create: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
    },
  };

  const cpuRule = {
    id: 1,
    type: 'CPU',
    threshold: 80,
    server: { name: 'Web Server 01' },
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AlertsService,
        { provide: PrismaService, useValue: prismaMock },
      ],
    }).compile();

    service = module.get<AlertsService>(AlertsService);
  });

  it('refuse une règle si le serveur est introuvable (404)', async () => {
    prismaMock.server.findUnique.mockResolvedValue(null);

    await expect(
      service.createRule({
        name: 'CPU élevé',
        type: 'CPU',
        threshold: 80,
        serverId: 99,
      }),
    ).rejects.toThrow(NotFoundException);
  });

  it('crée une alerte WARNING quand le seuil est dépassé', async () => {
    prismaMock.alertRule.findMany.mockResolvedValue([cpuRule]);
    prismaMock.alert.findFirst.mockResolvedValue(null);
    prismaMock.alert.create.mockResolvedValue({ id: 1 });

    const created = await service.evaluateMetric(1, 85, 40);

    expect(created).toHaveLength(1);
    expect(prismaMock.alert.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        severity: 'WARNING',
        value: 85,
        ruleId: 1,
      }),
    });
  });

  it('crée une alerte CRITICAL à partir de 90 %', async () => {
    prismaMock.alertRule.findMany.mockResolvedValue([cpuRule]);
    prismaMock.alert.findFirst.mockResolvedValue(null);
    prismaMock.alert.create.mockResolvedValue({ id: 1 });

    await service.evaluateMetric(1, 95, 40);

    expect(prismaMock.alert.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ severity: 'CRITICAL' }),
    });
  });

  it("ne crée pas d'alerte sous le seuil", async () => {
    prismaMock.alertRule.findMany.mockResolvedValue([cpuRule]);

    const created = await service.evaluateMetric(1, 50, 40);

    expect(created).toHaveLength(0);
    expect(prismaMock.alert.create).not.toHaveBeenCalled();
  });

  it('ne crée pas de doublon si une alerte est déjà ouverte', async () => {
    prismaMock.alertRule.findMany.mockResolvedValue([cpuRule]);
    prismaMock.alert.findFirst.mockResolvedValue({ id: 7, status: 'OPEN' });

    const created = await service.evaluateMetric(1, 95, 40);

    expect(created).toHaveLength(0);
    expect(prismaMock.alert.create).not.toHaveBeenCalled();
  });

  it('prend en charge une alerte OPEN', async () => {
    prismaMock.alert.findUnique.mockResolvedValue({ id: 1, status: 'OPEN' });
    prismaMock.alert.update.mockResolvedValue({
      id: 1,
      status: 'ACKNOWLEDGED',
    });

    const result = await service.acknowledge(1);

    expect(result.status).toBe('ACKNOWLEDGED');
  });

  it('refuse de prendre en charge une alerte déjà résolue (409)', async () => {
    prismaMock.alert.findUnique.mockResolvedValue({
      id: 1,
      status: 'RESOLVED',
    });

    await expect(service.acknowledge(1)).rejects.toThrow(ConflictException);
  });

  it('résout une alerte et enregistre la date', async () => {
    prismaMock.alert.findUnique.mockResolvedValue({
      id: 1,
      status: 'ACKNOWLEDGED',
    });
    prismaMock.alert.update.mockResolvedValue({ id: 1, status: 'RESOLVED' });

    await service.resolve(1);

    expect(prismaMock.alert.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { status: 'RESOLVED', resolvedAt: expect.any(Date) },
      }),
    );
  });

  it('renvoie 404 si l’alerte est introuvable', async () => {
    prismaMock.alert.findUnique.mockResolvedValue(null);

    await expect(service.resolve(42)).rejects.toThrow(NotFoundException);
  });
});
