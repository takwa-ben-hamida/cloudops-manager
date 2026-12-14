import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service';
import { CreateAlertRuleDto } from './dto/create-alert-rule.dto';
import {
  AlertSeverity,
  AlertStatus,
} from '../generated/prisma/enums';

import { UpdateAlertRuleDto } from './dto/update-alert-rule.dto';

// Au-dessus de ce pourcentage, l'alerte est CRITICAL (sinon WARNING)
const CRITICAL_LEVEL = 90;

@Injectable()
export class AlertsService {
  constructor(private readonly prisma: PrismaService) {}

  // ---------- Règles d'alerte ----------

  async createRule(dto: CreateAlertRuleDto) {
    const server = await this.prisma.server.findUnique({
      where: { id: dto.serverId },
    });

    if (!server) {
      throw new NotFoundException('Serveur introuvable');
    }

    return this.prisma.alertRule.create({
      data: {
        name: dto.name,
        type: dto.type,
        threshold: dto.threshold,
        serverId: dto.serverId,
      },
      include: { server: true },
    });
  }

  findAllRules() {
    return this.prisma.alertRule.findMany({
      include: { server: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  // Activer / désactiver une règle
  async toggleRule(id: number) {
    const rule = await this.prisma.alertRule.findUnique({ where: { id } });

    if (!rule) {
      throw new NotFoundException('Règle introuvable');
    }

    return this.prisma.alertRule.update({
      where: { id },
      data: { enabled: !rule.enabled },
      include: { server: true },
    });
  }

  // Modifier une règle d'alerte
async updateRule(id: number, dto: UpdateAlertRuleDto) {
  const rule = await this.prisma.alertRule.findUnique({
    where: { id },
  });

  if (!rule) {
    throw new NotFoundException('Règle introuvable');
  }

  if (dto.serverId !== undefined) {
    const server = await this.prisma.server.findUnique({
      where: { id: dto.serverId },
    });

    if (!server) {
      throw new NotFoundException('Serveur introuvable');
    }
  }

  return this.prisma.alertRule.update({
    where: { id },
    data: dto,
    include: { server: true },
  });
}

// Supprimer une règle d'alerte
async deleteRule(id: number) {
  const rule = await this.prisma.alertRule.findUnique({
    where: { id },
  });

  if (!rule) {
    throw new NotFoundException('Règle introuvable');
  }

  const existingAlert = await this.prisma.alert.findFirst({
    where: { ruleId: id },
  });

  if (existingAlert) {
    throw new ConflictException(
      'Impossible de supprimer une règle associée à des alertes',
    );
  }

  return this.prisma.alertRule.delete({
    where: { id },
  });
}
  // ---------- Alertes ----------

  findAll(
  status?: AlertStatus,
  severity?: AlertSeverity,
  serverId?: number,
) {
  return this.prisma.alert.findMany({
    where: {
      ...(status && { status }),
      ...(severity && { severity }),
      ...(serverId !== undefined && { serverId }),
    },
    include: { server: true, rule: true },
    orderBy: { createdAt: 'desc' },
  });
}

  // OPEN -> ACKNOWLEDGED
  async acknowledge(id: number) {
    const alert = await this.findAlertOrFail(id);

    if (alert.status !== AlertStatus.OPEN) {
      throw new ConflictException(
        'Seule une alerte OPEN peut être prise en charge',
      );
    }

    return this.prisma.alert.update({
      where: { id },
      data: { status: AlertStatus.ACKNOWLEDGED },
      include: { server: true, rule: true },
    });
  }

  // OPEN ou ACKNOWLEDGED -> RESOLVED
  async resolve(id: number) {
    const alert = await this.findAlertOrFail(id);

    if (alert.status === AlertStatus.RESOLVED) {
      throw new ConflictException('Cette alerte est déjà résolue');
    }

    return this.prisma.alert.update({
      where: { id },
      data: { status: AlertStatus.RESOLVED, resolvedAt: new Date() },
      include: { server: true, rule: true },
    });
  }

  // Appelée à chaque nouvelle métrique : crée une alerte pour chaque
  // règle active dépassée (sauf si une alerte non résolue existe déjà)
  async evaluateMetric(serverId: number, cpuUsage: number, ramUsage: number) {
    const rules = await this.prisma.alertRule.findMany({
      where: { serverId, enabled: true },
      include: { server: true },
    });

    const created: unknown[] = [];

    for (const rule of rules) {
      const value = rule.type === 'CPU' ? cpuUsage : ramUsage;

      if (value <= rule.threshold) continue;

      const existing = await this.prisma.alert.findFirst({
        where: {
          ruleId: rule.id,
          status: { in: [AlertStatus.OPEN, AlertStatus.ACKNOWLEDGED] },
        },
      });

      if (existing) continue;

      created.push(
        await this.prisma.alert.create({
          data: {
            message: `${rule.type} à ${value}% (seuil ${rule.threshold}%) sur ${rule.server.name}`,
            severity: value >= CRITICAL_LEVEL ? 'CRITICAL' : 'WARNING',
            value,
            serverId,
            ruleId: rule.id,
          },
        }),
      );
    }

    return created;
  }

  private async findAlertOrFail(id: number) {
    const alert = await this.prisma.alert.findUnique({ where: { id } });

    if (!alert) {
      throw new NotFoundException('Alerte introuvable');
    }

    return alert;
  }
}
