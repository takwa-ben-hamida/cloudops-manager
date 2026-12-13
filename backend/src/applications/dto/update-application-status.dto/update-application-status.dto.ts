
import { ApiProperty } from '@nestjs/swagger';
import { IsEnum } from 'class-validator';

export class UpdateApplicationStatusDto {
  @ApiProperty({
    enum: ['RUNNING', 'STOPPED', 'DEPLOYING', 'ERROR'],
    example: 'RUNNING',
  })
  @IsEnum(['RUNNING', 'STOPPED', 'DEPLOYING', 'ERROR'])
  status: 'RUNNING' | 'STOPPED' | 'DEPLOYING' | 'ERROR';
}
