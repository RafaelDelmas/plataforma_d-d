import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { fileURLToPath } from 'node:url';
import { criarConexaoBanco } from './banco/cliente.js';
import { ModuloAplicacao } from './aplicacao.module.js';

// Aplica as migrações pendentes do Drizzle e garante o primeiro administrador.
const { banco, poolConexoes } = criarConexaoBanco();
await migrate(banco, {
  migrationsFolder: fileURLToPath(new URL('../drizzle/', import.meta.url)),
});
await poolConexoes.end();

// Garante o primeiro administrador, se as credenciais estiverem definidas.
// Se não houver, apenas avisa e sobe a API normalmente (admin pode ser criado depois).
try {
  await (await import('./autenticacao/inicializar-admin.js'));
} catch (erro) {
  console.warn('Aviso: não foi possível criar o primeiro administrador automaticamente.');
  console.warn('Defina ADMIN_EMAIL e ADMIN_PASSWORD no ambiente para habilitar.');
}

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
