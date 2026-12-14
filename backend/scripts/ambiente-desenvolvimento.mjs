import { randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import dotenv from 'dotenv';

function lerAmbiente(caminho) {
  try {
    return dotenv.parse(readFileSync(caminho));
  } catch (erro) {
    if (erro.code === 'ENOENT') return null;
    throw erro;
  }
}

const ambienteBackend = lerAmbiente(new URL('../.env', import.meta.url)) ?? {};
const ambienteCompose = lerAmbiente(new URL('../../.env', import.meta.url)) ?? {};
const arquivoCredenciais = new URL('../.env.desenvolvimento.local', import.meta.url);

function valorBackend(nome) {
  return process.env[nome] || ambienteBackend[nome];
}

function valorCompose(nome, padrao) {
  return (process.env[nome] ?? ambienteCompose[nome]) || padrao;
}

function configurarBanco() {
  const urlBanco = valorBackend('DATABASE_URL');
  if (!urlBanco) {
    // O backend roda no host, então usa a porta publicada pelo Compose.
    process.env.PGHOST = '127.0.0.1';
    process.env.PGPORT = valorCompose('POSTGRES_PORT', '5432');
    process.env.PGUSER = valorCompose('POSTGRES_USER', 'boilerplate');
    process.env.PGPASSWORD = valorCompose('POSTGRES_PASSWORD', 'boilerplate_dev');
    process.env.PGDATABASE = valorCompose('POSTGRES_DB', 'boilerplate');
    return;
  }

  let endereco;
  try {
    endereco = new URL(urlBanco);
  } catch {
    throw new Error('DATABASE_URL inválida. Informe uma URL de PostgreSQL local para npm run dev.');
  }

  // O pg também aceita ?host=..., que tem precedência sobre o host da URL.
  const host = endereco.searchParams.getAll('host').at(-1) || endereco.hostname;
  if (!['postgres:', 'postgresql:'].includes(endereco.protocol) ||
      !['localhost', '127.0.0.1', '[::1]', '::1'].includes(host.toLowerCase())) {
    throw new Error('O npm run dev aplica migrações automaticamente e requer um banco local em DATABASE_URL.');
  }

  process.env.DATABASE_URL = endereco.href;
}

function obterCredenciaisLocais() {
  const existentes = lerAmbiente(arquivoCredenciais);
  if (existentes) return existentes;

  const geradas = {
    JWT_SECRET: randomBytes(32).toString('base64url'),
    ADMIN_PASSWORD: randomBytes(24).toString('base64url'),
  };
  const conteudo = Object.entries(geradas).map(([nome, valor]) => `${nome}=${valor}`).join('\n');

  try {
    writeFileSync(arquivoCredenciais, `# Credenciais locais geradas pelo npm run dev.\n${conteudo}\n`, {
      flag: 'wx', mode: 0o600,
    });
    console.info('Credenciais locais salvas em backend/.env.desenvolvimento.local.');
    return geradas;
  } catch (erro) {
    if (erro.code !== 'EEXIST') throw erro;
    return lerAmbiente(arquivoCredenciais) ?? {};
  }
}

configurarBanco();

const segredoConfigurado = valorBackend('JWT_SECRET');
const senhaConfigurada = valorBackend('ADMIN_PASSWORD');
const credenciaisLocais = segredoConfigurado && senhaConfigurada ? {} : obterCredenciaisLocais();
const segredo = segredoConfigurado || credenciaisLocais.JWT_SECRET;
const senha = senhaConfigurada || credenciaisLocais.ADMIN_PASSWORD;

if (!segredo || !senha) {
  throw new Error('Preencha JWT_SECRET e ADMIN_PASSWORD em backend/.env ou no arquivo de credenciais locais.');
}

process.env.JWT_SECRET = segredo;
process.env.ADMIN_EMAIL = valorBackend('ADMIN_EMAIL') || 'admin@example.com';
process.env.ADMIN_PASSWORD = senha;

// O Socket.IO é opcional, mas no desenvolvimento local ele deve herdar a
// configuração do .env da raiz (o mesmo arquivo usado pelo Compose).
const socketHabilitado = valorBackend('SOCKET_IO_HABILITADO') ?? ambienteCompose.SOCKET_IO_HABILITADO;
if (socketHabilitado !== undefined) process.env.SOCKET_IO_HABILITADO = socketHabilitado;

const origensSocket = valorBackend('SOCKET_IO_ORIGENS') || ambienteCompose.SOCKET_IO_ORIGENS;
if (origensSocket) process.env.SOCKET_IO_ORIGENS = origensSocket;

const cookieSeguro = valorBackend('COOKIE_SECURE') ?? ambienteCompose.COOKIE_SECURE;
if (cookieSeguro !== undefined) process.env.COOKIE_SECURE = cookieSeguro;
