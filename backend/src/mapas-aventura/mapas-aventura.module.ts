import { Module } from '@nestjs/common';
import { ModuloBanco } from '../banco/banco.module.js';
import { ControladorMapasAventura } from './mapas-aventura.controller.js';
import { ServicoMapasAventura } from './mapas-aventura.service.js';

@Module({
  imports: [ModuloBanco],
  controllers: [ControladorMapasAventura],
  providers: [ServicoMapasAventura],
})
export class ModuloMapasAventura {}
