import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  MinLength,
} from 'class-validator';
import { Role } from '../../generated/prisma/enums';

// Tous les champs sont facultatifs : on modifie seulement ce qui est envoyé
export class UpdateUserDto {
  @ApiPropertyOptional({ example: 'Takwa Ben Hamida' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  fullName?: string;

  @ApiPropertyOptional({ enum: Role, example: 'DEVOPS' })
  @IsOptional()
  @IsEnum(Role, { message: 'role doit être ADMIN, DEVOPS ou VIEWER' })
  role?: Role;

  @ApiPropertyOptional({
    example: 'nouveau123',
    description: 'Nouveau mot de passe (6 caractères minimum)',
  })
  @IsOptional()
  @IsString()
  @MinLength(6)
  password?: string;
}