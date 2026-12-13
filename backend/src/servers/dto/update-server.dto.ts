import { PartialType } from '@nestjs/swagger';
import { CreateServerDto } from './create-server.dto/create-server.dto';

// Mêmes champs que la création, mais tous facultatifs
export class UpdateServerDto extends PartialType(CreateServerDto) {}