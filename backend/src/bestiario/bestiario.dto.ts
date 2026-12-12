import { IsIn, IsInt, IsNotEmpty, IsNumber, IsString, Max, MaxLength, Min } from 'class-validator';

export const categoriasBestiario = [
  'Humanoides',
  'Mortos-vivos',
  'Bestias',
  'Monstros',
  'Dragões',
  'Elementais',
] as const;

export class CriarCriaturaDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name!: string;

  @IsIn(categoriasBestiario)
  category!: string;

  @IsNumber()
  @Min(0)
  @Max(99)
  cr!: number;

  @IsInt()
  @Min(0)
  @Max(999)
  ca!: number;

  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  hp!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  attack!: string;

  @IsString()
  @MaxLength(300)
  note!: string;
}
