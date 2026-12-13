
import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service';
import { CreateApplicationDto } from './dto/create-application.dto/create-application.dto';
import { UpdateApplicationDto } from './dto/update-application.dto/update-application.dto';
import { UpdateApplicationStatusDto } from './dto/update-application-status.dto/update-application-status.dto';

@Injectable()
export class ApplicationsService {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  // Récupérer toutes les applications avec filtres
  async findAll(filters?: {
    serverId?: number;
    environmentId?: number;
    status?: 'RUNNING' | 'STOPPED' | 'DEPLOYING' | 'ERROR';
  }) {
    return this.prisma.application.findMany({
      where: {
        ...(filters?.serverId !== undefined && {
          serverId: filters.serverId,
        }),
        ...(filters?.environmentId !== undefined && {
          environmentId: filters.environmentId,
        }),
        ...(filters?.status !== undefined && {
          status: filters.status,
        }),
      },
      include: {
        server: true,
        environment: true,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  // Récupérer une application par ID
  async findOne(id: number) {
    const application = await this.prisma.application.findUnique({
      where: { id },
      include: {
        server: true,
        environment: true,
      },
    });

    if (!application) {
      throw new NotFoundException('Application introuvable');
    }

    return application;
  }

  // Créer une application
  async create(dto: CreateApplicationDto) {
    const server = await this.prisma.server.findUnique({
      where: { id: dto.serverId },
    });

    if (!server) {
      throw new NotFoundException('Serveur introuvable');
    }

    const environment = await this.prisma.environment.findUnique({
      where: { id: dto.environmentId },
    });

    if (!environment) {
      throw new NotFoundException('Environnement introuvable');
    }

    if (server.projectId !== environment.projectId) {
  throw new BadRequestException(
    'Le serveur et l’environnement doivent appartenir au même projet',
  );
}

    return this.prisma.application.create({
      data: {
        name: dto.name,
        version: dto.version,
        serverId: dto.serverId,
        environmentId: dto.environmentId,
        status: dto.status ?? 'STOPPED',
      },
      include: {
        server: true,
        environment: true,
      },
    });
  }

  // Modifier une application
  async update(id: number, dto: UpdateApplicationDto) {
    await this.findOne(id);

    if (dto.serverId !== undefined) {
      const server = await this.prisma.server.findUnique({
        where: { id: dto.serverId },
      });

      if (!server) {
        throw new NotFoundException('Serveur introuvable');
      }
    }

    if (dto.environmentId !== undefined) {
      const environment = await this.prisma.environment.findUnique({
        where: { id: dto.environmentId },
      });

      if (!environment) {
        throw new NotFoundException('Environnement introuvable');
      }
    }

    return this.prisma.application.update({
      where: { id },
      data: dto,
      include: {
        server: true,
        environment: true,
      },
    });
  }

  // Modifier le statut d'une application
  async updateStatus(id: number, dto: UpdateApplicationStatusDto) {
    await this.findOne(id);

    return this.prisma.application.update({
      where: { id },
      data: {
        status: dto.status,
      },
      include: {
        server: true,
        environment: true,
      },
    });
  }

  // Supprimer une application
  async remove(id: number) {
    await this.findOne(id);

    return this.prisma.application.delete({
      where: { id },
    });
  }
}
