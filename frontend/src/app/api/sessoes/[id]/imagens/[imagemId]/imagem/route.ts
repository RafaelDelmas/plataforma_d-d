import { requisitarApi } from '../../../../../../../infraestrutura/api';
import { obterTokenSessao } from '../../../../../../../infraestrutura/sessao';

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string; imagemId: string }> },
) {
  const { id, imagemId } = await params;
  const token = await obterTokenSessao();
  if (!token) return new Response('Sessão expirada.', { status: 401 });

  const resposta = await requisitarApi(
    `/sessions/${encodeURIComponent(id)}/images/${encodeURIComponent(imagemId)}/image`,
    undefined,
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
      'Cache-Control': 'private, max-age=3600',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
