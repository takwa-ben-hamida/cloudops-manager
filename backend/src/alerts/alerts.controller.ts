import {
  Body,
  Controller,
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
import { AuthGuard } from '../auth/auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { AlertStatus, Role } from '../generated/prisma/enums';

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
  @ApiOperation({ summary: "Créer une règle d'alerte (ADMIN, DEVOPS)" })
  @ApiResponse({ status: 201, description: 'Règle créée' })
  @ApiResponse({ status: 400, description: 'Données invalides' })
  @ApiResponse({ status: 404, description: 'Serveur introuvable' })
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
  @ApiOperation({ summary: 'Activer / désactiver une règle (ADMIN, DEVOPS)' })
  @ApiResponse({ status: 404, description: 'Règle introuvable' })
  toggleRule(@Param('id', ParseIntPipe) id: number) {
    return this.alertsService.toggleRule(id);
  }

  // ---------- Alertes ----------

  @Get()
  @ApiOperation({ summary: 'Lister les alertes' })
  @ApiQuery({ name: 'status', required: false, enum: AlertStatus })
  findAll(
    @Query('status', new ParseEnumPipe(AlertStatus, { optional: true }))
    status?: AlertStatus,
  ) {
    return this.alertsService.findAll(status);
  }

  @Patch(':id/acknowledge')
  @Roles(Role.ADMIN, Role.DEVOPS)
  @ApiOperation({
    summary: 'Prendre en charge une alerte (OPEN → ACKNOWLEDGED)',
  })
  @ApiResponse({ status: 404, description: 'Alerte introuvable' })
  @ApiResponse({ status: 409, description: "L'alerte n'est pas OPEN" })
  acknowledge(@Param('id', ParseIntPipe) id: number) {
    return this.alertsService.acknowledge(id);
  }

  @Patch(':id/resolve')
  @Roles(Role.ADMIN, Role.DEVOPS)
  @ApiOperation({ summary: 'Résoudre une alerte (→ RESOLVED)' })
  @ApiResponse({ status: 404, description: 'Alerte introuvable' })
  @ApiResponse({ status: 409, description: 'Alerte déjà résolue' })
  resolve(@Param('id', ParseIntPipe) id: number) {
    return this.alertsService.resolve(id);
  }
}
