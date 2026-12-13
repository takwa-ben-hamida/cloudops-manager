import { Test, TestingModule } from '@nestjs/testing';
import { DashboardService } from './dashboard.service';
import { PrismaService } from '../prisma/prisma.service';

describe('DashboardService', () => {
  let service: DashboardService;

  // Faux Prisma : pas de vraie base de données
  const prismaMock = {
    project: { count: jest.fn() },
    server: { groupBy: jest.fn() },
    application: { groupBy: jest.fn() },
    alert: { groupBy: jest.fn() },
    incident: { count: jest.fn() },
    metric: { aggregate: jest.fn() },
  };

  // Base vide par défaut
  function emptyDatabase() {
    prismaMock.project.count.mockResolvedValue(0);
    prismaMock.server.groupBy.mockResolvedValue([]);
    prismaMock.application.groupBy.mockResolvedValue([]);
    prismaMock.alert.groupBy.mockResolvedValue([]);
    prismaMock.incident.count.mockResolvedValue(0);
    prismaMock.metric.aggregate.mockResolvedValue({
      _count: { _all: 0 },
      _avg: { cpuUsage: null, ramUsage: null },
    });
  }

  beforeEach(async () => {
    jest.clearAllMocks();
    emptyDatabase();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DashboardService,
        { provide: PrismaService, useValue: prismaMock },
      ],
    }).compile();

    service = module.get<DashboardService>(DashboardService);
  });

  it('renvoie des compteurs à 0 si la base est vide', async () => {
    const summary = await service.getSummary();

    expect(summary.projects).toBe(0);
    expect(summary.servers.total).toBe(0);
    expect(summary.servers.byStatus).toEqual({
      RUNNING: 0,
      STOPPED: 0,
      MAINTENANCE: 0,
      ERROR: 0,
    });
    expect(summary.alerts.openBySeverity).toEqual({
      INFO: 0,
      WARNING: 0,
      CRITICAL: 0,
    });
    expect(summary.last24h.avgCpu).toBeNull();
  });

  it('compte les serveurs et les applications par statut', async () => {
    prismaMock.project.count.mockResolvedValue(2);
    prismaMock.server.groupBy.mockResolvedValue([
      { status: 'RUNNING', _count: { _all: 3 } },
      { status: 'ERROR', _count: { _all: 1 } },
    ]);
    prismaMock.application.groupBy.mockResolvedValue([
      { status: 'DEPLOYING', _count: { _all: 2 } },
    ]);

    const summary = await service.getSummary();

    expect(summary.projects).toBe(2);
    expect(summary.servers.total).toBe(4);
    expect(summary.servers.byStatus.RUNNING).toBe(3);
    expect(summary.servers.byStatus.ERROR).toBe(1);
    expect(summary.servers.byStatus.STOPPED).toBe(0);
    expect(summary.applications.total).toBe(2);
    expect(summary.applications.byStatus.DEPLOYING).toBe(2);
  });

  it('compte seulement les alertes non résolues par gravité', async () => {
    prismaMock.alert.groupBy.mockResolvedValue([
      { severity: 'CRITICAL', _count: { _all: 2 } },
      { severity: 'WARNING', _count: { _all: 1 } },
    ]);

    const summary = await service.getSummary();

    expect(prismaMock.alert.groupBy).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { status: { not: 'RESOLVED' } },
      }),
    );
    expect(summary.alerts.open).toBe(3);
    expect(summary.alerts.openBySeverity.CRITICAL).toBe(2);
  });

  it('compte les incidents non résolus', async () => {
    prismaMock.incident.count.mockResolvedValue(4);

    const summary = await service.getSummary();

    expect(prismaMock.incident.count).toHaveBeenCalledWith({
      where: { status: { not: 'RESOLVED' } },
    });
    expect(summary.incidents.open).toBe(4);
  });

  it('calcule la moyenne CPU/RAM des dernières 24 h', async () => {
    prismaMock.metric.aggregate.mockResolvedValue({
      _count: { _all: 3 },
      _avg: { cpuUsage: 51.666, ramUsage: 40 },
    });

    const summary = await service.getSummary();

    expect(summary.last24h).toEqual({
      metricsCount: 3,
      avgCpu: 51.7,
      avgRam: 40,
    });
  });
});