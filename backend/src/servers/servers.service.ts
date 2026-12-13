import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service';
import { CreateServerDto } from './dto/create-server.dto/create-server.dto';
import { UpdateServerDto } from './dto/update-server.dto';
import { ServerStatus } from '../generated/prisma/enums';

@Injectable()
export class ServersService {
  constructor(private readonly prisma: PrismaService) {}

  // Récupérer tous les serveurs
  async findAll() {
    return this.prisma.server.findMany({
      include: {
        project: true,
      },
      orderBy: { id: 'asc' },
    });
  }

  // Détail d'un serveur : projet, applications et 10 dernières métriques
  async findOne(id: number) {
    const server = await this.prisma.server.findUnique({
      where: { id },
      include: {
        project: true,
        applications: true,
        metrics: { orderBy: { recordedAt: 'desc' }, take: 10 },
      },
    });

    if (!server) {
      throw new NotFoundException('Serveur introuvable');
    }

    return server;
  }

  // Créer un serveur
  async create(dto: CreateServerDto) {
    await this.ensureProjectExists(dto.projectId);

    return this.prisma.server.create({
      data: {
        name: dto.name,
        provider: dto.provider,
        region: dto.region,
        cpu: dto.cpu,
        ram: dto.ram,
        storage: dto.storage,
        ipAddress: dto.ipAddress,
        projectId: dto.projectId,
        status: dto.status ?? 'STOPPED',
      },
      include: {
        project: true,
      },
    });
  }

  // Modifier un serveur (seulement les champs envoyés)
  async update(id: number, dto: UpdateServerDto) {
    await this.ensureServerExists(id);

    if (dto.projectId !== undefined) {
      await this.ensureProjectExists(dto.projectId);
    }

    return this.prisma.server.update({
      where: { id },
      data: dto,
      include: { project: true },
    });
  }

  // Changer seulement le statut (RUNNING, STOPPED, MAINTENANCE, ERROR)
  async updateStatus(id: number, status: ServerStatus) {
    await this.ensureServerExists(id);

    return this.prisma.server.update({
      where: { id },
      data: { status },
      include: { project: true },
    });
  }

  // Supprimer un serveur, seulement s'il n'a plus rien de lié (sinon 409)
  async remove(id: number) {
    await this.ensureServerExists(id);

    const [applications, metrics, alertRules, alerts] = await Promise.all([
      this.prisma.application.count({ where: { serverId: id } }),
      this.prisma.metric.count({ where: { serverId: id } }),
      this.prisma.alertRule.count({ where: { serverId: id } }),
      this.prisma.alert.count({ where: { serverId: id } }),
    ]);

    const linked = [
      applications && `${applications} application(s)`,
      metrics && `${metrics} métrique(s)`,
      alertRules && `${alertRules} règle(s) d'alerte`,
      alerts && `${alerts} alerte(s)`,
    ].filter(Boolean);

    if (linked.length > 0) {
      throw new ConflictException(
        `Suppression impossible : le serveur est lié à ${linked.join(', ')}`,
      );
    }

    await this.prisma.server.delete({ where: { id } });
    return { message: 'Serveur supprimé' };
  }

  private async ensureServerExists(id: number) {
    const server = await this.prisma.server.findUnique({ where: { id } });

    if (!server) {
      throw new NotFoundException('Serveur introuvable');
    }

    return server;
  }

  private async ensureProjectExists(projectId: number) {
    const project = await this.prisma.project.findUnique({
      where: { id: projectId },
    });

    if (!project) {
      throw new NotFoundException('Projet introuvable');
    }
  }
}