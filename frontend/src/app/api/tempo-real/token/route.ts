import { requisitarApi } from '../../../../infraestrutura/api';
import { obterTokenSessao } from '../../../../infraestrutura/sessao';

/**
 * Emite um token curto para o handshake do Socket.IO. O cookie de sessão
 * continua HttpOnly; o navegador recebe apenas um token de 60 segundos,
 * válido para abrir a conexão de tempo real.
 */
export async function POST() {
  const token = await obterTokenSessao();
  if (!token) return Response.json({ message: 'Sessão expirada.' }, { status: 401 });

  const resposta = await requisitarApi('/auth/socket-token', { method: 'POST' }, token).catch(() => null);
  if (!resposta?.ok) {
    return Response.json(
      { message: 'Não foi possível abrir a conexão de tempo real.' },
      { status: resposta?.status === 401 ? 401 : 502 },
    );
  }

  const corpo = await resposta.json().catch(() => null);
  if (!corpo?.token) {
    return Response.json({ message: 'Token de tempo real indisponível.' }, { status: 502 });
  }

  return Response.json(corpo, { headers: { 'Cache-Control': 'no-store' } });
}
