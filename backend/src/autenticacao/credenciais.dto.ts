import { Transform } from 'class-transformer';
import { IsBoolean, IsEmail, IsString, Length, MaxLength } from 'class-validator';

export function normalizarEmail(valor: unknown) {
  return typeof valor === 'string' ? valor.trim().normalize('NFC').toLowerCase() : '';
}

export class LoginDto {
  @Transform(({ value: valor }) => normalizarEmail(valor))
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @IsString()
  @Length(1, 128)
  password!: string;
}

export class CriarUsuarioDto {
  @Transform(({ value: valor }) => typeof valor === 'string' ? valor.trim() : valor)
  @IsString()
  @Length(1, 100)
  name!: string;

  @Transform(({ value: valor }) => normalizarEmail(valor))
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @IsString()
  @Length(6, 128)
  password!: string;
}

export class DefinirMestreDto {
  @IsBoolean()
  isMaster!: boolean;
}

export class DefinirSenhaDto {
  @IsString()
  @Length(6, 128)
  password!: string;
}
