import { Module } from '@nestjs/common';
import { ModuloS3 } from '../armazenamento/s3.module.js';
import { ModuloBanco } from '../banco/banco.module.js';
import { ControladorConvites, ControladorSessoes, ControladorUsuariosSessoes } from './sessoes.controller.js';
import { ServicoSessoes } from './sessoes.service.js';

@Module({
  imports: [ModuloBanco, ModuloS3],
  controllers: [ControladorSessoes, ControladorConvites, ControladorUsuariosSessoes],
  providers: [ServicoSessoes],
})
export class ModuloSessoes {}
