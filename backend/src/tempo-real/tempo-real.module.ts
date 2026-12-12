import { Global, Module } from '@nestjs/common';
import { ModuloAutenticacao } from '../autenticacao/autenticacao.module.js';
import { GatewayTempoReal } from './tempo-real.gateway.js';
import { GuardaTempoReal } from './tempo-real.guard.js';
import { ServicoTempoReal } from './tempo-real.service.js';

@Global()
@Module({
  imports: [ModuloAutenticacao],
  providers: [ServicoTempoReal, GuardaTempoReal, GatewayTempoReal],
  exports: [ServicoTempoReal],
})
export class ModuloTempoReal {}
