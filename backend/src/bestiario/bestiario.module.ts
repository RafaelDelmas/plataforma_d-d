import { Module } from '@nestjs/common';
import { ModuloBanco } from '../banco/banco.module.js';
import { ControladorBestiario } from './bestiario.controller.js';
import { ServicoBestiario } from './bestiario.service.js';

@Module({
  imports: [ModuloBanco],
  controllers: [ControladorBestiario],
  providers: [ServicoBestiario],
})
export class ModuloBestiario {}
