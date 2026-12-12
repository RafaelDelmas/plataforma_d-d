import { Module } from '@nestjs/common';
import { ModuloBanco } from '../banco/banco.module.js';
import { ControladorNpcs, ControladorNpcsAventura } from './npcs.controller.js';
import { ServicoNpcs } from './npcs.service.js';

@Module({
  imports: [ModuloBanco],
  controllers: [ControladorNpcs, ControladorNpcsAventura],
  providers: [ServicoNpcs],
})
export class ModuloNpcs {}
