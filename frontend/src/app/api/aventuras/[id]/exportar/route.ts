import { requisitarApi } from '../../../../../infraestrutura/api';
import { obterTokenSessao } from '../../../../../infraestrutura/sessao';

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const token = await obterTokenSessao();
  if (!token) return new Response('Sessão expirada.', { status: 401 });

  const resposta = await requisitarApi(
    `/adventures/${encodeURIComponent(id)}/export`,
    { signal: AbortSignal.timeout(120000) },
    token,
  ).catch(() => null);

  if (!resposta?.ok || !resposta.body) {
    return new Response('Não foi possível exportar a aventura.', {
      status: resposta?.status === 404 ? 404 : 502,
    });
  }

  const cabecalhos = new Headers({
    'Content-Type': 'application/zip',
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  const disposicao = resposta.headers.get('content-disposition');
  if (disposicao) cabecalhos.set('Content-Disposition', disposicao);

  return new Response(resposta.body, { status: 200, headers: cabecalhos });
}
