import { requisitarApi } from '../../../../infraestrutura/api';
import { obterTokenSessao } from '../../../../infraestrutura/sessao';

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const token = await obterTokenSessao();
  if (!token) return Response.json({ message: 'Sessão expirada.' }, { status: 401 });

  const resposta = await requisitarApi(
    `/sprites/${encodeURIComponent(id)}`,
    { method: 'DELETE' },
    token,
  ).catch(() => null);

  if (resposta?.status === 401) return Response.json({ message: 'Sessão expirada.' }, { status: 401 });
  if (!resposta?.ok) {
    return Response.json(
      { message: 'Não foi possível excluir o sprite.' },
      { status: resposta?.status === 404 ? 404 : 502 },
    );
  }
  return Response.json(await resposta.json().catch(() => ({ removed: true })));
}
