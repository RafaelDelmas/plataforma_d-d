import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import { ServicoBanco } from './banco/banco.module.js';
import { RotaPublica } from './autenticacao/sessao.js';

@Controller('health')
export class ControladorSaude {
  constructor(private readonly servicoBanco: ServicoBanco) {}

  @RotaPublica()
  @Get()
  async verificar() {
    try {
      await this.servicoBanco.banco.execute(sql`select 1`);
      return { status: 'ok', database: 'up' };
    } catch {
      throw new ServiceUnavailableException('PostgreSQL indisponível.');
    }
  }
}
