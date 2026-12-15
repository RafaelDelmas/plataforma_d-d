import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export type TipoElementoMapa = 'sprite' | 'titulo';

export class ReferenciaElementoDto {
  @IsIn(['criatura', 'entidade', 'npc'])
  tipo!: 'criatura' | 'entidade' | 'npc';

  // Id no banco (uuid) ou "base:<nome>" para criaturas nativas do bestiário.
  @IsString()
  @IsNotEmpty()
  @MaxLength(140)
  id!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  nome!: string;
}

export class DestinoElementoDto {
  @IsUUID()
  mapaId!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  nome!: string;
}

export class TextoElementoDto {
  @IsUUID()
  itemId!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  nome!: string;
}

export class ItemLootDto {
  // Aponta para o catálogo da aventura; null em mapas pessoais ou itens manuais.
  @IsOptional()
  @IsUUID()
  itemId?: string | null;

  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  nome!: string;

  @IsInt()
  @Min(1)
  @Max(999)
  quantidade!: number;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  descricao?: string | null;
}

export class ElementoMapaPessoalDto {
  @IsUUID()
  id!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  name!: string;

  @IsIn(['sprite', 'titulo'])
  tipo!: TipoElementoMapa;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  icon?: string | null;

  @IsOptional()
  @Matches(/^#[0-9A-Fa-f]{6}$/, {
    message: 'A cor deve estar no formato hexadecimal (ex: #ff0000).',
  })
  cor?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  titulo?: string | null;

  @IsOptional()
  @IsInt()
  @Min(6)
  @Max(128)
  fonte?: number | null;

  @IsOptional()
  @IsUUID()
  spriteId?: string | null;

  // Quadro infinito: aceita coordenadas negativas e positivas (o serviço
  // valida inteiros seguros dentro da faixa prática de -1.000.000 a 1.000.000).
  @IsInt()
  column!: number;

  @IsInt()
  row!: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(9999)
  hpCurrent?: number | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(9999)
  hpMax?: number | null;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  loot?: string | null;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => ItemLootDto)
  lootItems?: ItemLootDto[];

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  attacks?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string | null;

  @IsOptional()
  @ValidateNested()
  @Type(() => ReferenciaElementoDto)
  referencia?: ReferenciaElementoDto | null;

  @IsOptional()
  @ValidateNested()
  @Type(() => DestinoElementoDto)
  destino?: DestinoElementoDto | null;

  @IsOptional()
  @ValidateNested()
  @Type(() => TextoElementoDto)
  texto?: TextoElementoDto | null;
}

export class CriarPastaMapaDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name!: string;
}

export class RenomearPastaMapaDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name!: string;
}

export class CriarMapaPessoalDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name!: string;

  @IsOptional()
  @IsUUID()
  folderId?: string | null;
}

export class AtualizarMapaPessoalDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name?: string;

  @IsOptional()
  @IsUUID()
  folderId?: string | null;
}

export class SalvarMapaPessoalDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name!: string;

  @IsOptional()
  chao?: Record<string, string>;

  @IsArray()
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => ElementoMapaPessoalDto)
  elements!: ElementoMapaPessoalDto[];
}

export class FavoritarMapaDto {
  @IsBoolean()
  favorite!: boolean;
}
