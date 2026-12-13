
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiQuery,
} from '@nestjs/swagger';

import {
  Body,
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  ParseIntPipe,
  Query,
  UseGuards,
} from '@nestjs/common';

import { ApplicationsService } from './applications.service';
import { CreateApplicationDto } from './dto/create-application.dto/create-application.dto';
import { UpdateApplicationDto } from './dto/update-application.dto/update-application.dto';
import { UpdateApplicationStatusDto } from './dto/update-application-status.dto/update-application-status.dto';

import { AuthGuard } from '../auth/auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { Role } from '../generated/prisma/enums';

@ApiTags('Applications')
@ApiBearerAuth('JWT-auth')
@UseGuards(AuthGuard, RolesGuard)
@Controller('applications')
export class ApplicationsController {
  constructor(
    private readonly applicationsService: ApplicationsService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Récupérer la liste des applications avec filtres' })
  @ApiResponse({ status: 200, description: 'Liste des applications récupérée avec succès' })
  @ApiQuery({ name: 'serverId', required: false, type: Number })
  @ApiQuery({ name: 'environmentId', required: false, type: Number })
  @ApiQuery({ name: 'status', required: false, enum: ['RUNNING', 'STOPPED', 'DEPLOYING', 'ERROR'] })
  findAll(
    @Query('serverId') serverId?: string,
    @Query('environmentId') environmentId?: string,
    @Query('status') status?: 'RUNNING' | 'STOPPED' | 'DEPLOYING' | 'ERROR',
  ) {
    return this.applicationsService.findAll({
      serverId: serverId !== undefined ? Number(serverId) : undefined,
      environmentId: environmentId !== undefined ? Number(environmentId) : undefined,
      status,
    });
  }

  @Get(':id')
  @ApiOperation({ summary: 'Récupérer une application par ID' })
  @ApiResponse({ status: 200, description: 'Application récupérée avec succès' })
  @ApiResponse({ status: 404, description: 'Application introuvable' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.applicationsService.findOne(id);
  }

  @Post()
  @Roles(Role.ADMIN, Role.DEVOPS)
  @ApiOperation({ summary: 'Créer une application' })
  @ApiResponse({ status: 201, description: 'Application créée avec succès' })
  @ApiResponse({ status: 400, description: 'Données invalides' })
  create(@Body() dto: CreateApplicationDto) {
    return this.applicationsService.create(dto);
  }

  @Patch(':id')
  @Roles(Role.ADMIN, Role.DEVOPS)
  @ApiOperation({ summary: 'Modifier une application' })
  @ApiResponse({ status: 200, description: 'Application modifiée avec succès' })
  @ApiResponse({ status: 404, description: 'Application introuvable' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateApplicationDto,
  ) {
    return this.applicationsService.update(id, dto);
  }

  @Patch(':id/status')
  @Roles(Role.ADMIN, Role.DEVOPS)
  @ApiOperation({ summary: 'Changer le statut d’une application' })
  @ApiResponse({ status: 200, description: 'Statut modifié avec succès' })
  updateStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateApplicationStatusDto,
  ) {
    return this.applicationsService.updateStatus(id, dto);
  }

  @Delete(':id')
  @Roles(Role.ADMIN, Role.DEVOPS)
  @ApiOperation({ summary: 'Supprimer une application' })
  @ApiResponse({ status: 200, description: 'Application supprimée avec succès' })
  @ApiResponse({ status: 404, description: 'Application introuvable' })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.applicationsService.remove(id);
  }
}
