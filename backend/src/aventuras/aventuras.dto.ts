import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';

export class CriarAventuraDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name!: string;
}

export class RenomearAventuraDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name!: string;
}

export class FavoritarAventuraDto {
  @IsBoolean()
  favorite!: boolean;
}

export class DuplicarAventuraDto {
  @IsOptional()
  @IsString()
  @MaxLength(120)
  name?: string;
}

export class CriarItemTextoDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  title!: string;

  @IsOptional()
  @IsUUID()
  folderId?: string;
}

export class MoverItemTextoDto {
  @ValidateIf((_objeto, valor) => valor !== null && valor !== undefined)
  @IsUUID()
  folderId?: string | null;
}

export class PastaTextoDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name!: string;
}

export class SalvarItemTextoDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  title!: string;

  @IsString()
  @MaxLength(200000)
  content!: string;
}

export class EntidadeDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(40)
  category!: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(99)
  cr?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(999)
  ca?: number;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  hp?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(120, { each: true })
  attacks?: string[];

  @IsString()
  @MaxLength(2000)
  note!: string;
}

export class ItemCatalogoDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(40)
  category!: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  damage?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(99)
  defense?: number;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  value?: string;

  @IsOptional()
  @IsString()
  @MaxLength(12)
  icon?: string;
}
