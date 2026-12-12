import { Module } from '@nestjs/common';
import { ModuloAutenticacao } from './autenticacao/autenticacao.module.js';
import { ModuloAventuras } from './aventuras/aventuras.module.js';
import { ModuloBanco } from './banco/banco.module.js';
import { ModuloBestiario } from './bestiario/bestiario.module.js';
import { ModuloFichas } from './fichas/fichas.module.js';
import { ModuloMapas } from './mapas/mapas.module.js';
import { ModuloMapasAventura } from './mapas-aventura/mapas-aventura.module.js';
import { ModuloNpcs } from './npcs/npcs.module.js';
import { ControladorSaude } from './saude.controller.js';
import { ModuloSessoes } from './sessoes/sessoes.module.js';
import { ModuloSprites } from './sprites/sprites.module.js';
import { tempoRealHabilitado } from './tempo-real/tempo-real.config.js';
import { ModuloTempoReal } from './tempo-real/tempo-real.module.js';

@Module({
  imports: [
    ModuloBanco,
    ModuloAutenticacao,
    ModuloAventuras,
    ModuloBestiario,
    ModuloFichas,
    ModuloMapas,
    ModuloMapasAventura,
    ModuloNpcs,
    ModuloSessoes,
    ModuloSprites,
    ...(tempoRealHabilitado ? [ModuloTempoReal] : []),
  ],
  controllers: [ControladorSaude],
})
export class ModuloAplicacao {}
