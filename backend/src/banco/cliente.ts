import 'dotenv/config';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as esquema from './esquema.js';

function montarDatabaseUrl(): string | undefined {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;

  const host = process.env.PGHOST ?? process.env.POSTGRES_HOST ?? 'localhost';
  const port = process.env.PGPORT ?? process.env.POSTGRES_PORT ?? '5432';
  const user = process.env.PGUSER ?? process.env.POSTGRES_USER ?? 'postgres';
  const password = process.env.PGPASSWORD ?? process.env.POSTGRES_PASSWORD ?? '';
  const database = process.env.PGDATABASE ?? process.env.POSTGRES_DB ?? 'postgres';

  if (!user || !database) return undefined;
  const senha = password ? `:${encodeURIComponent(password)}` : '';
  return `postgresql://${user}${senha}@${host}:${port}/${database}`;
}

export function criarConexaoBanco() {
  const url = montarDatabaseUrl();
  if (!url) {
    throw new Error('DATABASE_URL (ou PGHOST/PGPORT/PGUSER/PGPASSWORD/PGDATABASE) não configurada.');
  }

  const poolConexoes = new Pool({
    connectionString: url,
    connectionTimeoutMillis: 3000,
  });

  return { poolConexoes, banco: drizzle(poolConexoes, { schema: esquema }) };
}
