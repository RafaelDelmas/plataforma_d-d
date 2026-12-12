import { Module } from '@nestjs/common';
import { ModuloBanco } from '../banco/banco.module.js';
import { ControladorFichas, ControladorFichasAdmin } from './fichas.controller.js';
import { ServicoFichas } from './fichas.service.js';

@Module({
  imports: [ModuloBanco],
  controllers: [ControladorFichas, ControladorFichasAdmin],
  providers: [ServicoFichas],
})
export class ModuloFichas {}
