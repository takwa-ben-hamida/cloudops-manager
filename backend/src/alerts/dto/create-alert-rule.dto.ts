import { ApiProperty } from '@nestjs/swagger';
import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsString,
  Max,
  Min,
} from 'class-validator';

import { MetricType } from '../../generated/prisma/enums';

export class CreateAlertRuleDto {
  @ApiProperty({ example: 'CPU élevé' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({ enum: MetricType, example: 'CPU' })
  @IsEnum(MetricType, { message: 'type doit être CPU ou RAM' })
  type: MetricType;

  @ApiProperty({ example: 80, description: 'Seuil en pourcentage (0-100)' })
  @IsNumber()
  @Min(0)
  @Max(100)
  threshold: number;

  @ApiProperty({ example: 1, description: 'ID du serveur surveillé' })
  @IsInt()
  @Min(1)
  serverId: number;
}
