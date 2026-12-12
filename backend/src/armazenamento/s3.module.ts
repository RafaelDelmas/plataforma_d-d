import { Module } from '@nestjs/common';
import { ServicoS3 } from './s3.service.js';

@Module({
  providers: [ServicoS3],
  exports: [ServicoS3],
})
export class ModuloS3 {}
