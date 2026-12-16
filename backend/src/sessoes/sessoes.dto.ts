import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsDateString,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class CriarSessaoDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name!: string;

  @IsUUID()
  adventureId!: string;

  @IsOptional()
  @IsDateString()
  startsAt?: string;
}

export class AtualizarAventuraSessaoDto {
  @IsUUID()
  adventureId!: string;
}

export class ConvidarDto {
  @IsUUID()
  userId!: string;
}

export class CondicaoDto {
  @IsUUID()
  userId!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  text!: string;
}

export class ItemIniciativaDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  nome!: string;

  @IsInt()
  @Min(-999)
  @Max(999)
  valor!: number;
}

export class SalvarIniciativaDto {
  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => ItemIniciativaDto)
  ordem!: ItemIniciativaDto[];
}

export class RolagemDto {
  @IsIn([4, 6, 8, 10, 12, 20, 100])
  faces!: number;

  @IsOptional()
  @IsInt()
  @Min(-99)
  @Max(99)
  modifier?: number;

  @IsOptional()
  @IsIn(['normal', 'advantage', 'disadvantage'])
  mode?: 'normal' | 'advantage' | 'disadvantage';
}

export class NotasMesaDto {
  @IsString()
  @MaxLength(4000)
  notes!: string;
}

export class ConcederXpDto {
  @IsUUID()
  userId!: string;

  @IsInt()
  @Min(-999999)
  @Max(999999)
  amount!: number;
}

export class MensagemDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  text!: string;
}

export class ImagemSessaoDto {
  @IsOptional()
  @IsString()
  @MaxLength(120)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  caption?: string;
}

export class ProjetarImagemDto {
  @IsOptional()
  @IsUUID()
  imageId?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  caption?: string;
}

export class TokenCombateDto {
  @IsUUID()
  id!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  name!: string;

  @IsIn(['jogador', 'inimigo', 'aliado'])
  kind!: 'jogador' | 'inimigo' | 'aliado';

  @IsInt()
  @Min(0)
  @Max(99)
  column!: number;

  @IsInt()
  @Min(0)
  @Max(99)
  row!: number;

  @IsOptional()
  @IsUUID()
  usuarioId?: string | null;
}

export class TituloCenarioDto {
  @IsUUID()
  id!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  text!: string;

  @IsInt()
  @Min(0)
  @Max(99)
  column!: number;

  @IsInt()
  @Min(0)
  @Max(99)
  row!: number;

  @IsOptional()
  @Matches(/^#[0-9A-Fa-f]{6}$/)
  color?: string | null;

  @IsOptional()
  @IsInt()
  @Min(8)
  @Max(48)
  fonte?: number | null;
}

export class SalvarCombateDto {
  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => TokenCombateDto)
  tokens!: TokenCombateDto[];

  @IsOptional()
  @IsObject()
  chao?: Record<string, string>;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => TituloCenarioDto)
  titulos?: TituloCenarioDto[];
}

export class CombatenteBatalhaDto {
  @IsUUID()
  id!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  name!: string;

  @IsInt()
  @Min(0)
  @Max(9999)
  current!: number;

  @IsInt()
  @Min(1)
  @Max(9999)
  maximum!: number;
}

export class SalvarBatalhaDto {
  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => CombatenteBatalhaDto)
  combatants!: CombatenteBatalhaDto[];
}

export type AcaoCronometro = 'start' | 'pause' | 'resume' | 'stop' | 'reset';
export const acoesCronometro: AcaoCronometro[] = ['start', 'pause', 'resume', 'stop', 'reset'];

export class CronometroDto {
  @IsIn(acoesCronometro)
  action!: AcaoCronometro;
}
