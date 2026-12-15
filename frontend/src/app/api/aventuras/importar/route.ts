import { revalidatePath } from 'next/cache';
import { requisitarApi } from '../../../../infraestrutura/api';
import { obterTokenSessao } from '../../../../infraestrutura/sessao';

const TAMANHO_MAXIMO = 100 * 1024 * 1024;

function voltarParaLista(request: Request, erro?: string) {
  const url = new URL('/dnd/aventuras', request.url);
  if (erro) url.searchParams.set('erro', erro);
  return Response.redirect(url, 303);
}

function mensagemErro(corpo: unknown, padrao: string) {
  if (!corpo || typeof corpo !== 'object') return padrao;
  const mensagem = (corpo as { message?: string | string[] }).message;
  if (!mensagem) return padrao;
  return Array.isArray(mensagem) ? mensagem.join(' ') : mensagem;
}

export async function POST(request: Request) {
  const token = await obterTokenSessao();
  if (!token) return Response.redirect(new URL('/login', request.url), 303);

  const formulario = await request.formData().catch(() => null);
  const arquivo = formulario?.get('file');
  if (!(arquivo instanceof File) || arquivo.size === 0) {
    return voltarParaLista(request, 'Selecione um arquivo .zip para importar.');
  }
  if (!arquivo.name.toLowerCase().endsWith('.zip')) {
    return voltarParaLista(request, 'Envie o arquivo .zip gerado por “Baixar aventura (.zip)”.');
  }
  if (arquivo.size > TAMANHO_MAXIMO) {
    return voltarParaLista(request, 'O ZIP deve ter no máximo 100 MB.');
  }

  const envio = new FormData();
  envio.append('file', arquivo, arquivo.name || 'aventura.zip');

  const resposta = await requisitarApi('/adventures/import', {
    method: 'POST',
    body: envio,
    signal: AbortSignal.timeout(180000),
  }, token).catch(() => null);

  if (resposta?.status === 401) {
    return Response.redirect(new URL('/login', request.url), 303);
  }
  if (!resposta?.ok) {
    const corpo = await resposta?.json().catch(() => null);
    return voltarParaLista(request, mensagemErro(corpo, 'Não foi possível importar a aventura.'));
  }

  const criada = await resposta.json().catch(() => null) as { id?: string } | null;
  if (!criada?.id) {
    return voltarParaLista(request, 'A importação terminou sem devolver a aventura criada.');
  }

  revalidatePath('/dnd/aventuras');
  const destino = new URL(`/dnd/aventuras/${encodeURIComponent(criada.id)}`, request.url);
  destino.searchParams.set('importada', '1');
  return Response.redirect(destino, 303);
}
