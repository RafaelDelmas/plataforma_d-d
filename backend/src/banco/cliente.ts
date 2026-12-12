import 'dotenv/config';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as esquema from './esquema.js';

export function criarConexaoBanco() {
  const poolConexoes = new Pool({
    connectionString: process.env.DATABASE_URL,
    connectionTimeoutMillis: 3000,
  });

  return { poolConexoes, banco: drizzle(poolConexoes, { schema: esquema }) };
}
