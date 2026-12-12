import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { ModuloAplicacao } from './aplicacao.module.js';

const aplicacao = await NestFactory.create<NestExpressApplication>(ModuloAplicacao);
aplicacao.setGlobalPrefix('api');
// Os documentos das aventuras são HTML; o padrão de 100 kB do Express é pouco.
aplicacao.useBodyParser('json', { limit: '2mb' });
aplicacao.useGlobalPipes(new ValidationPipe({
  transform: true,
  whitelist: true,
  forbidNonWhitelisted: true,
}));
aplicacao.enableShutdownHooks();

await aplicacao.listen(Number(process.env.PORT ?? 3001), '0.0.0.0');
