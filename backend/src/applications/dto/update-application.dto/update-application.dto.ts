
import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsNotEmpty,
  IsInt,
  IsOptional,
  IsEnum,
  Min,
} from 'class-validator';

export class UpdateApplicationDto {
  @ApiPropertyOptional({ example: 'CloudOps Dashboard' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  name?: string;

  @ApiPropertyOptional({ example: '2.0.0' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  version?: string;

  @ApiPropertyOptional({ example: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  serverId?: number;

  @ApiPropertyOptional({ example: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  environmentId?: number;

  @ApiPropertyOptional({
    enum: ['RUNNING', 'STOPPED', 'DEPLOYING', 'ERROR'],
  })
  @IsOptional()
  @IsEnum(['RUNNING', 'STOPPED', 'DEPLOYING', 'ERROR'])
  status?: 'RUNNING' | 'STOPPED' | 'DEPLOYING' | 'ERROR';
}
