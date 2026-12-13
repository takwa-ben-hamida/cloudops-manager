import { ApiProperty } from '@nestjs/swagger';
import { IsEnum } from 'class-validator';
import { ServerStatus } from '../../generated/prisma/enums';

export class UpdateServerStatusDto {
  @ApiProperty({ enum: ServerStatus, example: 'MAINTENANCE' })
  @IsEnum(ServerStatus, {
    message: 'status doit être RUNNING, STOPPED, MAINTENANCE ou ERROR',
  })
  status: ServerStatus;
}