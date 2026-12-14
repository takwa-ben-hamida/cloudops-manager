import { ApiProperty } from '@nestjs/swagger';
import { IsIn } from 'class-validator';

export class UpdateIncidentStatusDto {
  @ApiProperty({
    example: 'IN_PROGRESS',
    enum: ['OPEN', 'IN_PROGRESS', 'RESOLVED'],
  })
  @IsIn(['OPEN', 'IN_PROGRESS', 'RESOLVED'])
  status: string;
}