import { Injectable, Logger, Module, type OnModuleDestroy } from '@nestjs/common';
import { criarConexaoBanco } from './cliente.js';

@Injectable()
export class ServicoBanco implements OnModuleDestroy {
  private readonly conexao = criarConexaoBanco();
  private readonly registrador = new Logger(ServicoBanco.name);
  readonly banco = this.conexao.banco;

  constructor() {
    this.conexao.poolConexoes.on('error', (erro) => this.registrador.error(erro));
  }

  async onModuleDestroy() {
    await this.conexao.poolConexoes.end();
  }
}

@Module({
  providers: [ServicoBanco],
  exports: [ServicoBanco],
})
export class ModuloBanco {}
