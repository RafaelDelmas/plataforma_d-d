import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { minutes, ThrottlerModule } from '@nestjs/throttler';
import { ModuloBanco } from '../banco/banco.module.js';
import { ControladorAutenticacao, ControladorUsuariosAdmin } from './autenticacao.controller.js';
import { ServicoAutenticacao } from './autenticacao.service.js';
import { normalizarEmail } from './credenciais.dto.js';
import { GuardaSessao } from './sessao.guard.js';

@Module({
  imports: [ModuloBanco, ThrottlerModule.forRoot([
    { name: 'global', ttl: minutes(1), limit: 40, getTracker: () => 'login' },
    { name: 'account', ttl: minutes(15), limit: 8, getTracker: (requisicao) => normalizarEmail(requisicao.body?.email).slice(0, 254) },
  ])],
  controllers: [ControladorAutenticacao, ControladorUsuariosAdmin],
  providers: [ServicoAutenticacao, { provide: APP_GUARD, useClass: GuardaSessao }],
  exports: [ServicoAutenticacao],
})
export class ModuloAutenticacao {}
