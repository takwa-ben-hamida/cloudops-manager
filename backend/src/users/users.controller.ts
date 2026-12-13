import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';

import { UsersService } from './users.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { AuthGuard, JwtPayload } from '../auth/auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { Role } from '../generated/prisma/enums';

// Gestion des utilisateurs : réservée à l'ADMIN (toutes les routes)
@ApiTags('Users')
@ApiBearerAuth('JWT-auth')
@ApiResponse({ status: 401, description: 'Token manquant ou invalide' })
@ApiResponse({ status: 403, description: 'Réservé à l’ADMIN' })
@UseGuards(AuthGuard, RolesGuard)
@Roles(Role.ADMIN)
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  @ApiOperation({ summary: 'Lister les utilisateurs (ADMIN)' })
  findAll() {
    return this.usersService.findAll();
  }

  @Post()
  @ApiOperation({ summary: 'Créer un utilisateur avec un rôle (ADMIN)' })
  @ApiResponse({ status: 201, description: 'Utilisateur créé' })
  @ApiResponse({ status: 400, description: 'Données invalides' })
  @ApiResponse({ status: 409, description: 'Email déjà utilisé' })
  create(@Body() dto: CreateUserDto) {
    return this.usersService.create(dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Modifier nom, rôle ou mot de passe (ADMIN)' })
  @ApiResponse({ status: 400, description: 'Retirer son propre rôle ADMIN' })
  @ApiResponse({ status: 404, description: 'Utilisateur introuvable' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateUserDto,
    @Req() request: { user: JwtPayload },
  ) {
    return this.usersService.update(id, dto, request.user.sub);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Supprimer un utilisateur (ADMIN)' })
  @ApiResponse({ status: 400, description: 'Supprimer son propre compte' })
  @ApiResponse({ status: 404, description: 'Utilisateur introuvable' })
  @ApiResponse({ status: 409, description: 'Utilisateur membre d’un projet' })
  remove(
    @Param('id', ParseIntPipe) id: number,
    @Req() request: { user: JwtPayload },
  ) {
    return this.usersService.remove(id, request.user.sub);
  }
}