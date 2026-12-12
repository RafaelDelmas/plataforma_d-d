import { Type } from 'class-transformer';
import { IsIn, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength, ValidateNested } from 'class-validator';
import type { TipoNpc } from '../banco/esquema.js';
import { ConteudoFichaDto } from '../fichas/fichas.dto.js';

export const tiposNpc: TipoNpc[] = ['npc', 'aliado'];

export class CriarNpcDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name!: string;

  @IsIn(tiposNpc)
  kind!: TipoNpc;

  /** Quando informado, o NPC já nasce vinculado à aventura do próprio mestre. */
  @IsOptional()
  @IsUUID()
  adventureId?: string;
}

export class AtualizarNpcDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name!: string;

  @IsIn(tiposNpc)
  kind!: TipoNpc;

  @ValidateNested()
  @Type(() => ConteudoFichaDto)
  content!: ConteudoFichaDto;
}

export class AtualizarMetadadosNpcDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name?: string;

  @IsOptional()
  @IsIn(tiposNpc)
  kind?: TipoNpc;
}

export class DuplicarNpcDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name?: string;

  /** Vincula a cópia a uma aventura do mesmo mestre. */
  @IsOptional()
  @IsUUID()
  adventureId?: string;
}

export class VincularNpcDto {
  @IsUUID()
  npcId!: string;
}
