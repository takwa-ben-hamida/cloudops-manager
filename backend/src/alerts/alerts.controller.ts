
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseEnumPipe,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';

import { AlertsService } from './alerts.service';
import { CreateAlertRuleDto } from './dto/create-alert-rule.dto';
import { UpdateAlertRuleDto } from './dto/update-alert-rule.dto';
import { AuthGuard } from '../auth/auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import {
  AlertSeverity,
  AlertStatus,
  Role,
} from '../generated/prisma/enums';

@ApiTags('Alerts')
@ApiBearerAuth('JWT-auth')
@ApiResponse({ status: 401, description: 'Token manquant ou invalide' })
@UseGuards(AuthGuard, RolesGuard)
@Controller('alerts')
export class AlertsController {
  constructor(private readonly alertsService: AlertsService) {}

  // ---------- Règles ----------

  @Post('rules')
  @Roles(Role.ADMIN, Role.DEVOPS)
  @ApiOperation({ summary: "Créer une règle d'alerte" })
  createRule(@Body() dto: CreateAlertRuleDto) {
    return this.alertsService.createRule(dto);
  }

  @Get('rules')
  @ApiOperation({ summary: "Lister les règles d'alerte" })
  findAllRules() {
    return this.alertsService.findAllRules();
  }

  @Patch('rules/:id/toggle')
  @Roles(Role.ADMIN, Role.DEVOPS)
  @ApiOperation({ summary: 'Activer / désactiver une règle' })
  toggleRule(@Param('id', ParseIntPipe) id: number) {
    return this.alertsService.toggleRule(id);
  }

  @Patch('rules/:id')
  @Roles(Role.ADMIN, Role.DEVOPS)
  @ApiOperation({ summary: "Modifier une règle d'alerte" })
  @ApiResponse({ status: 404, description: 'Règle ou serveur introuvable' })
  updateRule(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateAlertRuleDto,
  ) {
    return this.alertsService.updateRule(id, dto);
  }

  @Delete('rules/:id')
  @Roles(Role.ADMIN, Role.DEVOPS)
  @ApiOperation({ summary: "Supprimer une règle d'alerte" })
  @ApiResponse({ status: 404, description: 'Règle introuvable' })
  @ApiResponse({ status: 409, description: 'Règle associée à des alertes' })
  deleteRule(@Param('id', ParseIntPipe) id: number) {
    return this.alertsService.deleteRule(id);
  }

  // ---------- Alertes ----------

  @Get()
  @ApiOperation({ summary: 'Lister les alertes avec filtres' })
  @ApiQuery({ name: 'status', required: false, enum: AlertStatus })
  @ApiQuery({ name: 'severity', required: false, enum: AlertSeverity })
  @ApiQuery({ name: 'serverId', required: false, type: Number })
  findAll(
    @Query('status', new ParseEnumPipe(AlertStatus, { optional: true }))
    status?: AlertStatus,

    @Query('severity', new ParseEnumPipe(AlertSeverity, { optional: true }))
    severity?: AlertSeverity,

    @Query('serverId', new ParseIntPipe({ optional: true }))
    serverId?: number,
  ) {
    return this.alertsService.findAll(status, severity, serverId);
  }

  @Patch(':id/acknowledge')
  @Roles(Role.ADMIN, Role.DEVOPS)
  @ApiOperation({ summary: 'Prendre en charge une alerte' })
  acknowledge(@Param('id', ParseIntPipe) id: number) {
    return this.alertsService.acknowledge(id);
  }

  @Patch(':id/resolve')
  @Roles(Role.ADMIN, Role.DEVOPS)
  @ApiOperation({ summary: 'Résoudre une alerte' })
  resolve(@Param('id', ParseIntPipe) id: number) {
    return this.alertsService.resolve(id);
  }
}
