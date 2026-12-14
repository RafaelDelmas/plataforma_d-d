import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { fileURLToPath } from 'node:url';
import { criarConexaoBanco } from './banco/cliente.js';
import { ModuloAplicacao } from './aplicacao.module.js';
import { origensTempoReal, tempoRealHabilitado } from './tempo-real/tempo-real.config.js';

// Aplica as migrações pendentes do Drizzle e garante o primeiro administrador.
// Com o Postgres recém-criado, a primeira conexão pode falhar; tenta algumas vezes.
async function aplicarMigracoes(tentativas = 10) {
  for (let tentativa = 1; ; tentativa += 1) {
    const { banco, poolConexoes } = criarConexaoBanco();
    try {
      await migrate(banco, {
        migrationsFolder: fileURLToPath(new URL('../drizzle/', import.meta.url)),
      });
      console.log('[BOOT] Migrações do Drizzle aplicadas.');
      return;
    } catch (erro) {
      if (tentativa >= tentativas) throw erro;
      console.warn(`[BOOT] Banco indisponível para migrar (tentativa ${tentativa}/${tentativas}), repetindo...`);
      await new Promise((resolver) => setTimeout(resolver, 3000));
    } finally {
      await poolConexoes.end();
    }
  }
}

await aplicarMigracoes();

// Garante o primeiro administrador, se as credenciais estiverem definidas.
// Se não houver, apenas avisa e sobe a API normalmente (admin pode ser criado depois).
console.log('[BOOT] ADMIN_EMAIL definido:', !!process.env.ADMIN_EMAIL);
console.log('[BOOT] ADMIN_PASSWORD definido:', !!process.env.ADMIN_PASSWORD);
console.log('[BOOT] JWT_SECRET definido:', !!process.env.JWT_SECRET);
console.log('[BOOT] Socket.IO habilitado:', tempoRealHabilitado);
if (tempoRealHabilitado) console.log('[BOOT] Socket.IO origens permitidas:', origensTempoReal.join(', '));
try {
  await (await import('./autenticacao/inicializar-admin.js'));
  console.log('[BOOT] Verificação de administrador concluída.');
} catch (erro) {
  console.warn('[BOOT] Aviso: não foi possível criar o primeiro administrador automaticamente.');
  console.warn('[BOOT] Erro:', erro instanceof Error ? erro.message : String(erro));
  console.warn('[BOOT] Defina ADMIN_EMAIL e ADMIN_PASSWORD no ambiente para habilitar.');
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
