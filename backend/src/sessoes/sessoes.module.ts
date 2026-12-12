import { Module } from '@nestjs/common';
import { ModuloBanco } from '../banco/banco.module.js';
import { ControladorConvites, ControladorSessoes, ControladorUsuariosSessoes } from './sessoes.controller.js';
import { ServicoSessoes } from './sessoes.service.js';

@Module({
  imports: [ModuloBanco],
  controllers: [ControladorSessoes, ControladorConvites, ControladorUsuariosSessoes],
  providers: [ServicoSessoes],
})
export class ModuloSessoes {}
