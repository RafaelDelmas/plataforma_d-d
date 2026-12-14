import { requisitarApi } from '../../../../../../../infraestrutura/api';
import { obterTokenSessao } from '../../../../../../../infraestrutura/sessao';

export async function GET(_request: Request, { params }: { params: Promise<{ id: string; itemId: string }> }) {
  const { id, itemId } = await params;
  const token = await obterTokenSessao();
  if (!token) return new Response('Sessão expirada.', { status: 401 });

  const resposta = await requisitarApi(
    `/adventures/${encodeURIComponent(id)}/items/${encodeURIComponent(itemId)}/image`,
    { signal: AbortSignal.timeout(60000) },
    token,
  ).catch(() => null);

  if (!resposta?.ok || !resposta.body) {
    return new Response('Imagem não encontrada.', {
      status: resposta?.status === 404 ? 404 : 502,
    });
  }

  return new Response(resposta.body, {
    status: 200,
    headers: {
      'Content-Type': resposta.headers.get('content-type') ?? 'application/octet-stream',
      'Cache-Control': 'private, max-age=300',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
