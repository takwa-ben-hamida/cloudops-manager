
import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateIncidentDto } from './dto/create-incident.dto/create-incident.dto';
import { UpdateIncidentStatusDto } from './dto/update-incident-status.dto';
@Injectable()
export class IncidentsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll() {
    return this.prisma.incident.findMany({
      include: {
        alert: true,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  async findOne(id: number) {
    const incident = await this.prisma.incident.findUnique({
      where: { id },
      include: {
        alert: true,
      },
    });

    if (!incident) {
      throw new NotFoundException('Incident introuvable');
    }

    return incident;
  }

  async updateStatus(id: number, dto: UpdateIncidentStatusDto) {
    const incident = await this.findOne(id);

    const allowedTransitions: Record<string, string[]> = {
      OPEN: ['IN_PROGRESS'],
      IN_PROGRESS: ['RESOLVED'],
      RESOLVED: [],
    };

    if (!allowedTransitions[incident.status]?.includes(dto.status)) {
      throw new ConflictException(
        `Transition impossible : ${incident.status} vers ${dto.status}`,
      );
    }

    return this.prisma.incident.update({
      where: { id },
      data: { status: dto.status },
      include: {
        alert: true,
      },
    });
  }

  async create(dto: CreateIncidentDto) {
    if (dto.alertId) {
      const alert = await this.prisma.alert.findUnique({
        where: { id: dto.alertId },
      });

      if (!alert) {
        throw new NotFoundException('Alerte introuvable');
      }
    }

    return this.prisma.incident.create({
      data: {
        description: dto.description,
        status: dto.status ?? 'OPEN',
        alertId: dto.alertId ?? null,
      },
      include: {
        alert: true,
      },
    });
  }
}
