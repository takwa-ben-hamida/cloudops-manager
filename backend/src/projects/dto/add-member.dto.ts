import { ApiProperty } from '@nestjs/swagger';
import { IsInt, Min } from 'class-validator';

export class AddMemberDto {
  @ApiProperty({ example: 2, description: "ID de l'utilisateur à ajouter" })
  @IsInt()
  @Min(1)
  userId: number;
}