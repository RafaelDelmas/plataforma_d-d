import { Module } from '@nestjs/common';
import { ModuloS3 } from '../armazenamento/s3.module.js';
import { ModuloBanco } from '../banco/banco.module.js';
import { ControladorAventuras } from './aventuras.controller.js';
import { ServicoAventuras } from './aventuras.service.js';

@Module({
  imports: [ModuloBanco, ModuloS3],
  controllers: [ControladorAventuras],
  providers: [ServicoAventuras],
})
export class ModuloAventuras {}
