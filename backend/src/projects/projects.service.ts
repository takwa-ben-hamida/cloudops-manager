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

  // ---------- Membres du projet ----------

  // Champs de l'utilisateur renvoyés (jamais le mot de passe)
  private readonly memberUserFields = {
    id: true,
    fullName: true,
    email: true,
    role: true,
  };

  // Lister les membres d'un projet
  async findMembers(projectId: number) {
    await this.findOne(projectId);

    return this.prisma.projectMember.findMany({
      where: { projectId },
      include: { user: { select: this.memberUserFields } },
      orderBy: { joinedAt: 'asc' },
    });
  }

  // Ajouter un utilisateur au projet (409 s'il est déjà membre)
  async addMember(projectId: number, userId: number) {
    await this.findOne(projectId);

    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException('Utilisateur introuvable');
    }

    const existing = await this.prisma.projectMember.findUnique({
      where: { userId_projectId: { userId, projectId } },
    });
    if (existing) {
      throw new ConflictException('Cet utilisateur est déjà membre du projet');
    }

    return this.prisma.projectMember.create({
      data: { projectId, userId },
      include: { user: { select: this.memberUserFields } },
    });
  }

  // Retirer un utilisateur du projet (404 s'il n'est pas membre)
  async removeMember(projectId: number, userId: number) {
    await this.findOne(projectId);

    const member = await this.prisma.projectMember.findUnique({
      where: { userId_projectId: { userId, projectId } },
    });
    if (!member) {
      throw new NotFoundException("Cet utilisateur n'est pas membre du projet");
    }

    // Détacher ses équipes, puis supprimer l'adhésion
    await this.prisma.$transaction([
      this.prisma.team.updateMany({
        where: { projectMemberId: member.id },
        data: { projectMemberId: null },
      }),
      this.prisma.projectMember.delete({ where: { id: member.id } }),
    ]);

    return { message: 'Membre retiré du projet' };
  }
}