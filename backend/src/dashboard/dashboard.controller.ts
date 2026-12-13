import { Controller, Get, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';

import { DashboardService } from './dashboard.service';
import { AuthGuard } from '../auth/auth.guard';

@ApiTags('Dashboard')
@ApiBearerAuth('JWT-auth')
@UseGuards(AuthGuard)
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get('summary')
  @ApiOperation({
    summary:
      'Résumé du tableau de bord (serveurs, applications, alertes, incidents, CPU/RAM sur 24 h)',
  })
  @ApiResponse({ status: 200, description: 'Résumé récupéré avec succès' })
  @ApiResponse({ status: 401, description: 'Token manquant ou invalide' })
  getSummary() {
    return this.dashboardService.getSummary();
  }
}