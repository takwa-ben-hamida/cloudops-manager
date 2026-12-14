import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';

import { MetricType } from '../../generated/prisma/enums';

export class UpdateAlertRuleDto {
  @ApiPropertyOptional({ example: 'CPU élevé' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  name?: string;

  @ApiPropertyOptional({ enum: MetricType, example: 'CPU' })
  @IsOptional()
  @IsEnum(MetricType)
  type?: MetricType;

  @ApiPropertyOptional({
    example: 85,
    description: 'Seuil en pourcentage (0-100)',
  })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  threshold?: number;

  @ApiPropertyOptional({ example: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  serverId?: number;
}
