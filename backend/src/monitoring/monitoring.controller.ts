import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';

import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';

import { MonitoringService } from './monitoring.service';
import { CreateMetricDto } from './dto/create-metric.dto/create-metric.dto';
import { QueryMetricsDto } from './dto/query-metrics.dto/query-metrics.dto';

import { AuthGuard } from '../auth/auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { Role } from '../generated/prisma/enums';

@ApiTags('Monitoring')
@ApiBearerAuth('JWT-auth')
@UseGuards(AuthGuard, RolesGuard)
@Controller('monitoring')
export class MonitoringController {
  constructor(
    private readonly monitoringService: MonitoringService,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'Récupérer les métriques (filtres : serverId, from, to)',
  })
  @ApiResponse({ status: 200, description: 'Liste des métriques récupérée avec succès' })
  @ApiResponse({ status: 400, description: 'Filtres invalides' })
  findAll(@Query() query: QueryMetricsDto) {
    return this.monitoringService.findAll(query);
  }

  @Get('servers/:id/stats')
  @ApiOperation({
    summary: 'Statistiques d’un serveur (moyenne, max, disponibilité)',
  })
  @ApiResponse({ status: 200, description: 'Statistiques du serveur' })
  @ApiResponse({ status: 400, description: 'Filtres invalides' })
  @ApiResponse({ status: 404, description: 'Serveur introuvable' })
  getServerStats(
    @Param('id', ParseIntPipe) id: number,
    @Query() query: QueryMetricsDto,
  ) {
    return this.monitoringService.getServerStats(id, query);
  }

  @Post()
  @Roles(Role.ADMIN, Role.DEVOPS)
  @ApiOperation({ summary: 'Ajouter une métrique' })
  @ApiResponse({ status: 201, description: 'Métrique ajoutée avec succès' })
  @ApiResponse({ status: 400, description: 'Données invalides' })
  @ApiResponse({ status: 404, description: 'Serveur introuvable' })
  create(@Body() dto: CreateMetricDto) {
    return this.monitoringService.create(dto);
  }
}