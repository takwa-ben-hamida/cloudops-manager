import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { Role } from '../generated/prisma/enums';

// Champs renvoyés au client : jamais le mot de passe
const publicUserFields = {
  id: true,
  fullName: true,
  email: true,
  role: true,
  createdAt: true,
  updatedAt: true,
};

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  // Créer un utilisateur avec un mot de passe haché
  async create(dto: CreateUserDto) {
    const existing = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });

    if (existing) {
      throw new ConflictException('Cet email est déjà utilisé');
    }

    const hashedPassword = await bcrypt.hash(dto.password, 10);

    return this.prisma.user.create({
      data: {
        fullName: dto.fullName,
        email: dto.email,
        password: hashedPassword,
        role: dto.role,
      },
      select: publicUserFields,
    });
  }

  // Afficher tous les utilisateurs (sans mot de passe)
  async findAll() {
    return this.prisma.user.findMany({
      select: publicUserFields,
      orderBy: { id: 'asc' },
    });
  }

  // Chercher un utilisateur par ID (sans mot de passe)
  async findOne(id: number) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: publicUserFields,
    });

    if (!user) {
      throw new NotFoundException('Utilisateur introuvable');
    }

    return user;
  }

  // Modifier un utilisateur (nom, rôle, mot de passe) — ADMIN seulement.
  // currentUserId = l'admin connecté : il ne peut pas retirer son propre rôle ADMIN.
  async update(id: number, dto: UpdateUserDto, currentUserId: number) {
    await this.findOne(id);

    if (id === currentUserId && dto.role && dto.role !== Role.ADMIN) {
      throw new BadRequestException(
        'Vous ne pouvez pas retirer votre propre rôle ADMIN',
      );
    }

    return this.prisma.user.update({
      where: { id },
      data: {
        fullName: dto.fullName,
        role: dto.role,
        password: dto.password
          ? await bcrypt.hash(dto.password, 10)
          : undefined,
      },
      select: publicUserFields,
    });
  }

  // Supprimer un utilisateur — ADMIN seulement
  async remove(id: number, currentUserId: number) {
    if (id === currentUserId) {
      throw new BadRequestException(
        'Vous ne pouvez pas supprimer votre propre compte',
      );
    }

    await this.findOne(id);

    const memberships = await this.prisma.projectMember.count({
      where: { userId: id },
    });

    if (memberships > 0) {
      throw new ConflictException(
        `Suppression impossible : l'utilisateur est membre de ${memberships} projet(s)`,
      );
    }

    await this.prisma.user.delete({ where: { id } });
    return { message: 'Utilisateur supprimé' };
  }

  // Utilisé par le login : renvoie aussi le mot de passe haché
  async findByEmail(email: string) {
    return this.prisma.user.findUnique({ where: { email } });
  }
}