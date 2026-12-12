import { Module } from '@nestjs/common';
import { ModuloBanco } from '../banco/banco.module.js';
import { ControladorMapas } from './mapas.controller.js';
import { ServicoMapas } from './mapas.service.js';

@Module({
  imports: [ModuloBanco],
  controllers: [ControladorMapas],
  providers: [ServicoMapas],
})
export class ModuloMapas {}
