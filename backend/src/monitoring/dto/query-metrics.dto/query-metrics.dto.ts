import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsDateString, IsInt, IsOptional, Min } from 'class-validator';

// Filtres optionnels pour la liste des métriques
export class QueryMetricsDto {
  @ApiPropertyOptional({ example: 1, description: 'ID du serveur' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  serverId?: number;

  @ApiPropertyOptional({
    example: '2026-12-01T00:00:00.000Z',
    description: 'Date de début (incluse)',
  })
  @IsOptional()
  @IsDateString()
  from?: string;

  @ApiPropertyOptional({
    example: '2026-12-31T23:59:59.000Z',
    description: 'Date de fin (incluse)',
  })
  @IsOptional()
  @IsDateString()
  to?: string;
}