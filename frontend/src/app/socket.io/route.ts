import { obterTokenSessao } from '../../infraestrutura/sessao';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * Encaminha o transporte HTTP do Socket.IO para o backend na rede interna.
 * O navegador fala com o mesmo domínio do Next, o que mantém o cookie de
 * sessão e dispensa um domínio público separado para a API.
 *
 * O upgrade para WebSocket não passa por um Route Handler do Next; o cliente
 * começa pelo polling (long-polling) e continua funcionando por esse caminho.
 */
function urlBackend() {
  const api = (process.env.API_URL ?? 'http://127.0.0.1:3001/api').replace(/\/+$/, '');
  return api.endsWith('/api') ? api.slice(0, -4) : api;
}

async function encaminhar(request: Request) {
  const token = await obterTokenSessao();
  if (!token) return new Response('Sessão expirada.', { status: 401 });

  const entrada = new URL(request.url);
  const destino = new URL('/socket.io', urlBackend());
  destino.search = entrada.search;

  const cabecalhos = new Headers();
  for (const nome of ['content-type', 'accept', 'origin', 'user-agent']) {
    const valor = request.headers.get(nome);
    if (valor) cabecalhos.set(nome, valor);
  }
  cabecalhos.set('authorization', `Bearer ${token}`);

  const corpo = request.method === 'GET' || request.method === 'HEAD'
    ? undefined
    : await request.arrayBuffer();

  const resposta = await fetch(destino, {
    method: request.method,
    headers: cabecalhos,
    body: corpo,
    cache: 'no-store',
    redirect: 'manual',
  }).catch(() => null);

  if (!resposta) return new Response('Tempo real indisponível.', { status: 502 });

  const respostaCabecalhos = new Headers({
    'Content-Type': resposta.headers.get('content-type') ?? 'text/plain; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });

  return new Response(resposta.body, {
    status: resposta.status,
    headers: respostaCabecalhos,
  });
}

export const GET = encaminhar;
export const POST = encaminhar;

export function OPTIONS() {
  return new Response(null, {
    status: 204,
    headers: { Allow: 'GET, POST, OPTIONS', 'Cache-Control': 'no-store' },
  });
}
