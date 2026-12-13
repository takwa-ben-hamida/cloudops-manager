import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';

import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';

import { ServersService } from './servers.service';
import { CreateServerDto } from './dto/create-server.dto/create-server.dto';
import { UpdateServerDto } from './dto/update-server.dto';
import { UpdateServerStatusDto } from './dto/update-server-status.dto';

import { AuthGuard } from '../auth/auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { Role } from '../generated/prisma/enums';

@ApiTags('Servers')
@ApiBearerAuth('JWT-auth')
@ApiResponse({ status: 401, description: 'Token manquant ou invalide' })
@UseGuards(AuthGuard, RolesGuard)
@Controller('servers')
export class ServersController {
  constructor(private readonly serversService: ServersService) {}

  @Get()
  @ApiOperation({ summary: 'Récupérer la liste des serveurs' })
  @ApiResponse({ status: 200, description: 'Liste des serveurs' })
  findAll() {
    return this.serversService.findAll();
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Détail d’un serveur (projet, applications, dernières métriques)',
  })
  @ApiResponse({ status: 404, description: 'Serveur introuvable' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.serversService.findOne(id);
  }

  @Post()
  @Roles(Role.ADMIN, Role.DEVOPS)
  @ApiOperation({ summary: 'Créer un serveur (ADMIN, DEVOPS)' })
  @ApiResponse({ status: 201, description: 'Serveur créé avec succès' })
  @ApiResponse({ status: 400, description: 'Données invalides' })
  @ApiResponse({ status: 404, description: 'Projet introuvable' })
  create(@Body() dto: CreateServerDto) {
    return this.serversService.create(dto);
  }

  @Patch(':id')
  @Roles(Role.ADMIN, Role.DEVOPS)
  @ApiOperation({ summary: 'Modifier un serveur (ADMIN, DEVOPS)' })
  @ApiResponse({ status: 400, description: 'Données invalides' })
  @ApiResponse({ status: 404, description: 'Serveur ou projet introuvable' })
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateServerDto) {
    return this.serversService.update(id, dto);
  }

  @Patch(':id/status')
  @Roles(Role.ADMIN, Role.DEVOPS)
  @ApiOperation({ summary: 'Changer le statut d’un serveur (ADMIN, DEVOPS)' })
  @ApiResponse({ status: 400, description: 'Statut invalide' })
  @ApiResponse({ status: 404, description: 'Serveur introuvable' })
  updateStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateServerStatusDto,
  ) {
    return this.serversService.updateStatus(id, dto.status);
  }

  @Delete(':id')
  @Roles(Role.ADMIN, Role.DEVOPS)
  @ApiOperation({ summary: 'Supprimer un serveur (ADMIN, DEVOPS)' })
  @ApiResponse({ status: 404, description: 'Serveur introuvable' })
  @ApiResponse({
    status: 409,
    description: 'Serveur lié à des applications, métriques ou alertes',
  })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.serversService.remove(id);
  }
}