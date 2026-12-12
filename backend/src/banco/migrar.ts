import { fileURLToPath } from 'node:url';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { criarConexaoBanco } from './cliente.js';

const { banco, poolConexoes } = criarConexaoBanco();

try {
  await migrate(banco, {
    migrationsFolder: fileURLToPath(new URL('../../drizzle/', import.meta.url)),
  });
  console.log('Migrações do Drizzle aplicadas.');
} finally {
  await poolConexoes.end();
}
