import { Injectable } from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service';
import {
  AlertSeverity,
  AlertStatus,
  ApplicationStatus,
  ServerStatus,
} from '../generated/prisma/enums';

// Transforme le résultat d'un groupBy en objet { STATUT: nombre }
// avec 0 pour les statuts absents
function toCounts<K extends string>(
  keys: K[],
  rows: { key: string; count: number }[],
): Record<K, number> {
  const result = {} as Record<K, number>;
  for (const key of keys) {
    result[key] = 0;
  }
  for (const row of rows) {
    if (row.key in result) {
      result[row.key as K] = row.count;
    }
  }
  return result;
}

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  // Résumé global pour la page Dashboard (une seule requête côté frontend)
  async getSummary() {
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000);

    const [
      projectsCount,
      serversByStatus,
      applicationsByStatus,
      openAlertsBySeverity,
      openIncidents,
      metrics24h,
    ] = await Promise.all([
      this.prisma.project.count(),
      this.prisma.server.groupBy({
        by: ['status'],
        _count: { _all: true },
      }),
      this.prisma.application.groupBy({
        by: ['status'],
        _count: { _all: true },
      }),
      // Alerte "ouverte" = pas encore résolue
      this.prisma.alert.groupBy({
        by: ['severity'],
        where: { status: { not: AlertStatus.RESOLVED } },
        _count: { _all: true },
      }),
      this.prisma.incident.count({
        where: { status: { not: 'RESOLVED' } },
      }),
      this.prisma.metric.aggregate({
        where: { recordedAt: { gte: since } },
        _avg: { cpuUsage: true, ramUsage: true },
        _count: { _all: true },
      }),
    ]);

    const servers = toCounts(
      Object.values(ServerStatus),
      serversByStatus.map((r) => ({ key: r.status, count: r._count._all })),
    );
    const applications = toCounts(
      Object.values(ApplicationStatus),
      applicationsByStatus.map((r) => ({ key: r.status, count: r._count._all })),
    );
    const alerts = toCounts(
      Object.values(AlertSeverity),
      openAlertsBySeverity.map((r) => ({ key: r.severity, count: r._count._all })),
    );

    const sum = (values: Record<string, number>) =>
      Object.values(values).reduce((a, b) => a + b, 0);
    const round = (value: number | null) =>
      value === null ? null : Math.round(value * 10) / 10;

    return {
      projects: projectsCount,
      servers: { total: sum(servers), byStatus: servers },
      applications: { total: sum(applications), byStatus: applications },
      alerts: { open: sum(alerts), openBySeverity: alerts },
      incidents: { open: openIncidents },
      last24h: {
        metricsCount: metrics24h._count._all,
        avgCpu: round(metrics24h._avg.cpuUsage),
        avgRam: round(metrics24h._avg.ramUsage),
      },
    };
  }
}