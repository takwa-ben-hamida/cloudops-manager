import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { MonitoringService } from './monitoring.service';
import { PrismaService } from '../prisma/prisma.service';
import { AlertsService } from '../alerts/alerts.service';

describe('MonitoringService', () => {
  let service: MonitoringService;

  // Faux Prisma et faux AlertsService : pas de vraie base de données
  const prismaMock = {
    server: { findUnique: jest.fn() },
    metric: { findMany: jest.fn(), create: jest.fn() },
  };
  const alertsMock = { evaluateMetric: jest.fn() };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MonitoringService,
        { provide: PrismaService, useValue: prismaMock },
        { provide: AlertsService, useValue: alertsMock },
      ],
    }).compile();

    service = module.get<MonitoringService>(MonitoringService);
  });

  it('renvoie toutes les métriques sans filtre', async () => {
    prismaMock.metric.findMany.mockResolvedValue([]);

    await service.findAll();

    expect(prismaMock.metric.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: {} }),
    );
  });

  it('filtre par serveur et par période', async () => {
    prismaMock.metric.findMany.mockResolvedValue([]);

    await service.findAll({
      serverId: 1,
      from: '2026-12-01T00:00:00.000Z',
      to: '2026-12-31T00:00:00.000Z',
    });

    expect(prismaMock.metric.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          serverId: 1,
          recordedAt: {
            gte: new Date('2026-12-01T00:00:00.000Z'),
            lte: new Date('2026-12-31T00:00:00.000Z'),
          },
        },
      }),
    );
  });

  it('renvoie 400 si la date de début est après la date de fin', async () => {
    await expect(
      service.findAll({
        from: '2026-12-31T00:00:00.000Z',
        to: '2026-12-01T00:00:00.000Z',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('calcule les statistiques d’un serveur', async () => {
    prismaMock.server.findUnique.mockResolvedValue({ id: 1, name: 'Web 01' });
    prismaMock.metric.findMany.mockResolvedValue([
      { id: 3, cpuUsage: 90, ramUsage: 50, available: true },
      { id: 2, cpuUsage: 40, ramUsage: 70, available: false },
      { id: 1, cpuUsage: 20, ramUsage: 30, available: true },
    ]);

    const stats = await service.getServerStats(1);

    expect(stats.count).toBe(3);
    expect(stats.avgCpu).toBe(50);
    expect(stats.maxCpu).toBe(90);
    expect(stats.avgRam).toBe(50);
    expect(stats.maxRam).toBe(70);
    expect(stats.availability).toBe(66.7);
    expect(stats.lastMetric?.id).toBe(3);
  });

  it('renvoie des statistiques vides si aucune mesure', async () => {
    prismaMock.server.findUnique.mockResolvedValue({ id: 1, name: 'Web 01' });
    prismaMock.metric.findMany.mockResolvedValue([]);

    const stats = await service.getServerStats(1);

    expect(stats.count).toBe(0);
    expect(stats.avgCpu).toBeNull();
    expect(stats.lastMetric).toBeNull();
  });

  it('renvoie 404 si le serveur est introuvable (stats)', async () => {
    prismaMock.server.findUnique.mockResolvedValue(null);

    await expect(service.getServerStats(99)).rejects.toThrow(NotFoundException);
  });

  it('ajoute une métrique et vérifie les règles d’alerte', async () => {
    prismaMock.server.findUnique.mockResolvedValue({ id: 1 });
    prismaMock.metric.create.mockResolvedValue({ id: 10 });

    await service.create({ serverId: 1, cpuUsage: 95, ramUsage: 40 });

    expect(prismaMock.metric.create).toHaveBeenCalled();
    expect(alertsMock.evaluateMetric).toHaveBeenCalledWith(1, 95, 40);
  });
});