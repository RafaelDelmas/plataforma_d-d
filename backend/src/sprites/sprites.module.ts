import { Module } from '@nestjs/common';
import { ModuloS3 } from '../armazenamento/s3.module.js';
import { ModuloBanco } from '../banco/banco.module.js';
import { ControladorSprites } from './sprites.controller.js';
import { ServicoSprites } from './sprites.service.js';

@Module({
  imports: [ModuloBanco, ModuloS3],
  controllers: [ControladorSprites],
  providers: [ServicoSprites],
})
export class ModuloSprites {}
