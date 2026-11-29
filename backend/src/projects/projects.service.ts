import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateProjectDto } from './dto/create-project.dto';
import { UpdateProjectDto } from './dto/update-project.dto';

@Injectable()
export class ProjectsService {
  constructor(private readonly prisma: PrismaService) {}

  // Créer un projet
  async create(dto: CreateProjectDto) {
    return this.prisma.project.create({
      data: {
        name: dto.name,
        description: dto.description,
      },
    });
  }

  // Afficher tous les projets
  async findAll() {
    return this.prisma.project.findMany();
  }

  // Chercher un projet par son ID
  async findOne(id: number) {
    const project = await this.prisma.project.findUnique({
      where: { id },
    });

    if (!project) {
      throw new NotFoundException('Projet introuvable');
    }

    return project;
  }

  // Modifier un projet
  async update(id: number, dto: UpdateProjectDto) {
    await this.findOne(id);

    return this.prisma.project.update({
      where: { id },
      data: {
        name: dto.name,
        description: dto.description,
      },
    });
  }

  // Supprimer un projet
    // Supprimer un projet (refusé s'il contient encore des éléments liés)
  async remove(id: number) {
    await this.findOne(id);

    const [teams, environments, servers, members] = await Promise.all([
      this.prisma.team.count({ where: { projectId: id } }),
      this.prisma.environment.count({ where: { projectId: id } }),
      this.prisma.server.count({ where: { projectId: id } }),
      this.prisma.projectMember.count({ where: { projectId: id } }),
    ]);

    if (teams + environments + servers + members > 0) {
      throw new ConflictException(
        `Impossible de supprimer ce projet : il contient encore ${teams} équipe(s), ${environments} environnement(s), ${servers} serveur(s) et ${members} membre(s)`,
      );
    }

    return this.prisma.project.delete({
      where: { id },
    });
  }

}
