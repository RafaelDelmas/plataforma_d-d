import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsBoolean, IsIn, IsInt, IsNotEmpty, IsOptional, IsString, IsUUID, Matches, Max, MaxLength, Min, ValidateNested } from 'class-validator';
import type { ChaveAtributo } from '../banco/esquema.js';
import { chavesAtributos } from './fichas.conteudo.js';

export class AtributosDto {
  @IsInt() @Min(1) @Max(30) strength!: number;
  @IsInt() @Min(1) @Max(30) dexterity!: number;
  @IsInt() @Min(1) @Max(30) constitution!: number;
  @IsInt() @Min(1) @Max(30) intelligence!: number;
  @IsInt() @Min(1) @Max(30) wisdom!: number;
  @IsInt() @Min(1) @Max(30) charisma!: number;
}

export class PontosDeVidaDto {
  @IsInt() @Min(0) @Max(999) current!: number;
  @IsInt() @Min(0) @Max(999) maximum!: number;
}

export class PericiaDto {
  @IsString() @IsNotEmpty() @MaxLength(60) @Matches(/^[A-Za-z0-9]+$/) key!: string;
  @IsInt() @Min(-99) @Max(99) value!: number;
}

export class CriarPericiaDto {
  @IsString() @IsNotEmpty() @MaxLength(120) name!: string;
  @IsIn(chavesAtributos) ability!: ChaveAtributo;
}

export class DefesasDto {
  @IsInt() @Min(-99) @Max(999) ac!: number;
  @IsInt() @Min(-99) @Max(999) fortitude!: number;
  @IsInt() @Min(-99) @Max(999) reflex!: number;
  @IsInt() @Min(-99) @Max(999) will!: number;
}

export class TalentoDto {
  @IsString() @MaxLength(120) name!: string;
  @IsOptional() @IsString() @MaxLength(2000) description?: string;
}

export class PoderDto {
  @IsString() @MaxLength(120) name!: string;
  @IsString() @MaxLength(4000) description!: string;
  @IsOptional() @IsInt() @Min(0) @Max(30) level!: number | null;
  @IsOptional() @IsString() @MaxLength(120) uses?: string;
  @IsOptional() @IsInt() @Min(1) @Max(99) usesMax?: number | null;
  @IsOptional() @IsInt() @Min(0) @Max(99) usesLeft?: number | null;
}

export class MoedasDto {
  @IsInt() @Min(0) @Max(99_999_999) gold!: number;
  @IsInt() @Min(0) @Max(99_999_999) silver!: number;
}

export class UsosPoderDto {
  @IsIn([-1, 1]) delta!: -1 | 1;
}

export class AcaoDto {
  @IsString() @MaxLength(120) name!: string;
  @IsString() @MaxLength(2000) description!: string;
}

export class ItemInventarioDto {
  @IsOptional() @IsUUID() id?: string;
  @IsString() @MaxLength(120) name!: string;
  @IsString() @MaxLength(40) category!: string;
  @IsInt() @Min(0) @Max(9999) quantity!: number;
  @IsString() @MaxLength(2000) description!: string;
  @IsString() @MaxLength(120) damage!: string;
  @IsInt() @Min(-99) @Max(99) defense!: number;
  @IsString() @MaxLength(80) value!: string;
  @IsBoolean() equipped!: boolean;
  @IsString() @MaxLength(12) icon!: string;
}

export class ConteudoFichaDto {
  @IsString() @MaxLength(120) characterName!: string;
  @IsString() @MaxLength(60) race!: string;
  @IsString() @MaxLength(60) characterClass!: string;
  @IsString() @MaxLength(60) background!: string;
  @IsOptional() @IsString() @MaxLength(40) alignment?: string;

  @IsInt() @Min(1) @Max(20) level!: number;

  @ValidateNested() @Type(() => AtributosDto) attributes!: AtributosDto;
  @ValidateNested() @Type(() => PontosDeVidaDto) hitPoints!: PontosDeVidaDto;

  @ValidateNested() @Type(() => DefesasDto) defenseExtras!: DefesasDto;
  @IsInt() @Min(-10) @Max(30) initiative!: number;
  @IsInt() @Min(0) @Max(120) speed!: number;

  @IsArray() @ArrayMaxSize(6) @IsIn(chavesAtributos, { each: true }) savingThrows!: ChaveAtributo[];

  @IsArray() @ArrayMaxSize(60)
  @ValidateNested({ each: true }) @Type(() => PericiaDto) skills!: PericiaDto[];

  @IsArray() @ArrayMaxSize(200)
  @ValidateNested({ each: true }) @Type(() => PoderDto) powers!: PoderDto[];

  @IsOptional() @IsArray() @ArrayMaxSize(50)
  @ValidateNested({ each: true }) @Type(() => AcaoDto) actions?: AcaoDto[];

  @IsOptional() @IsArray() @ArrayMaxSize(20)
  @ValidateNested({ each: true }) @Type(() => TalentoDto)
  archetypes?: TalentoDto[];

  @IsOptional() @IsArray() @ArrayMaxSize(20)
  @ValidateNested({ each: true }) @Type(() => TalentoDto)
  fightingStyles?: TalentoDto[];

  @IsOptional() @IsArray() @ArrayMaxSize(20)
  @ValidateNested({ each: true }) @Type(() => TalentoDto)
  advantages?: TalentoDto[];

  @IsArray() @ArrayMaxSize(20) @IsString({ each: true }) @MaxLength(60, { each: true })
  languages!: string[];

  @IsArray() @ArrayMaxSize(200)
  @ValidateNested({ each: true }) @Type(() => ItemInventarioDto) inventory!: ItemInventarioDto[];

  @IsOptional() @ValidateNested() @Type(() => MoedasDto) coins?: MoedasDto;

  @IsString() @MaxLength(8000) history!: string;
  @IsString() @MaxLength(4000) notes!: string;
}

export class AtualizarFichaDto {
  @ValidateNested() @Type(() => ConteudoFichaDto) content!: ConteudoFichaDto;
}

export class AtualizarAnotacoesDto {
  @IsString() @MaxLength(4000) notes!: string;
}

export class AtualizarVidaDto {
  @IsInt() @Min(0) @Max(999) current!: number;
}

export class AtualizarInventarioDto {
  @IsArray() @ArrayMaxSize(200)
  @ValidateNested({ each: true }) @Type(() => ItemInventarioDto)
  inventory!: ItemInventarioDto[];
}
