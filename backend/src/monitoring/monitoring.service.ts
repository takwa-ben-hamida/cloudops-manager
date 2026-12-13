import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service';
import { CreateMetricDto } from './dto/create-metric.dto/create-metric.dto';
import { QueryMetricsDto } from './dto/query-metrics.dto/query-metrics.dto';
import { AlertsService } from '../alerts/alerts.service';

@Injectable()
export class MonitoringService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly alertsService: AlertsService,
  ) {}

  // Construire le filtre Prisma (serveur + période)
  private buildWhere(query: QueryMetricsDto = {}) {
    const from = query.from ? new Date(query.from) : undefined;
    const to = query.to ? new Date(query.to) : undefined;

    if (from && to && from > to) {
      throw new BadRequestException(
        'La date de début doit être avant la date de fin',
      );
    }

    return {
      ...(query.serverId ? { serverId: query.serverId } : {}),
      ...(from || to
        ? {
            recordedAt: {
              ...(from ? { gte: from } : {}),
              ...(to ? { lte: to } : {}),
            },
          }
        : {}),
    };
  }

  // Récupérer les métriques (avec filtres optionnels)
  async findAll(query: QueryMetricsDto = {}) {
    return this.prisma.metric.findMany({
      where: this.buildWhere(query),
      include: {
        server: true,
      },
      orderBy: {
        recordedAt: 'desc',
      },
    });
  }

  // Statistiques d'un serveur sur une période
  async getServerStats(serverId: number, query: QueryMetricsDto = {}) {
    const server = await this.prisma.server.findUnique({
      where: { id: serverId },
    });

    if (!server) {
      throw new NotFoundException('Serveur introuvable');
    }

    const metrics = await this.prisma.metric.findMany({
      where: this.buildWhere({ ...query, serverId }),
      orderBy: { recordedAt: 'desc' },
    });

    const count = metrics.length;

    // Aucune mesure : on renvoie des valeurs vides
    if (count === 0) {
      return {
        serverId: server.id,
        serverName: server.name,
        count: 0,
        avgCpu: null,
        maxCpu: null,
        avgRam: null,
        maxRam: null,
        availability: null,
        lastMetric: null,
      };
    }

    const round = (value: number) => Math.round(value * 10) / 10;
    const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

    const cpu = metrics.map((m) => m.cpuUsage);
    const ram = metrics.map((m) => m.ramUsage);
    const availableCount = metrics.filter((m) => m.available).length;

    return {
      serverId: server.id,
      serverName: server.name,
      count,
      avgCpu: round(sum(cpu) / count),
      maxCpu: Math.max(...cpu),
      avgRam: round(sum(ram) / count),
      maxRam: Math.max(...ram),
      availability: round((availableCount / count) * 100),
      lastMetric: metrics[0],
    };
  }

  // Ajouter une métrique
  async create(dto: CreateMetricDto) {
    const server = await this.prisma.server.findUnique({
      where: {
        id: dto.serverId,
      },
    });

    if (!server) {
      throw new NotFoundException('Serveur introuvable');
    }

    const metric = await this.prisma.metric.create({
      data: {
        cpuUsage: dto.cpuUsage,
        ramUsage: dto.ramUsage,
        serverId: dto.serverId,
        available: dto.available ?? true,
      },
      include: {
        server: true,
      },
    });

    // Vérifier les règles d'alerte du serveur avec cette nouvelle métrique
    await this.alertsService.evaluateMetric(
      dto.serverId,
      dto.cpuUsage,
      dto.ramUsage,
    );

    return metric;
  }
}