import { revalidatePath } from 'next/cache';
import { requisitarApi } from '../../../../../infraestrutura/api';
import { obterTokenSessao } from '../../../../../infraestrutura/sessao';

const TAMANHO_MAXIMO = 4 * 1024 * 1024;

function voltarParaAventura(request: Request, id: string, erro?: string) {
  const url = new URL(`/dnd/aventuras/${encodeURIComponent(id)}`, request.url);
  if (erro) url.searchParams.set('erro', erro);
  return Response.redirect(url, 303);
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const token = await obterTokenSessao();
  if (!token) return Response.redirect(new URL('/login', request.url), 303);

  const formulario = await request.formData().catch(() => null);
  const arquivo = formulario?.get('file');
  if (!(arquivo instanceof File) || arquivo.size === 0) {
    return voltarParaAventura(request, id, 'Selecione uma imagem para enviar.');
  }
  if (arquivo.size > TAMANHO_MAXIMO) {
    return voltarParaAventura(request, id, 'A imagem deve ter no máximo 4 MB.');
  }

  const envio = new FormData();
  envio.append('file', arquivo, arquivo.name || 'imagem');

  const resposta = await requisitarApi(`/adventures/${encodeURIComponent(id)}/images`, {
    method: 'POST',
    body: envio,
  }, token).catch(() => null);

  if (resposta?.status === 401) {
    return Response.redirect(new URL('/login', request.url), 303);
  }
  if (!resposta?.ok) {
    let mensagem = 'Não foi possível enviar a imagem.';
    const corpo = await resposta?.json().catch(() => null) as { message?: string | string[] } | null | undefined;
    if (corpo?.message) {
      mensagem = Array.isArray(corpo.message) ? corpo.message.join(' ') : corpo.message;
    }
    return voltarParaAventura(request, id, mensagem);
  }

  revalidatePath(`/dnd/aventuras/${id}`);
  return voltarParaAventura(request, id);
}
