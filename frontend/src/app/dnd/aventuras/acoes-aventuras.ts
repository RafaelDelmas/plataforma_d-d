'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requisitarApi } from '../../../infraestrutura/api';
import { obterTokenSessao } from '../../../infraestrutura/sessao';
import { criaturasBestiario } from '../dados-bestiario';
import {
  catalogoLinksVazio,
  juntarCriaturasBase,
  vincularNomesAutomaticamente,
  type CatalogoLinksAventura,
} from './links-aventura';

export type EstadoAventura = { situacao: 'inicial' | 'sucesso' | 'erro'; mensagem: string };

function lerTexto(formulario: FormData, chave: string) {
  const bruto = formulario.get(chave);
  return typeof bruto === 'string' ? bruto : '';
}

function comErro(caminho: string, mensagem: string): never {
  redirect(`${caminho}?erro=${encodeURIComponent(mensagem)}`);
}

async function mensagemDaResposta(resposta: Response | null, padrao: string) {
  if (!resposta) return padrao;
  const corpo = await resposta.json().catch(() => null) as { message?: string | string[] } | null;
  if (!corpo?.message) return padrao;
  return Array.isArray(corpo.message) ? corpo.message.join(' ') : corpo.message;
}

export async function alternarFavoritoAventura(formulario: FormData) {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');

  const aventuraId = lerTexto(formulario, 'aventuraId');
  const atual = lerTexto(formulario, 'favorite') === 'true';
  if (!aventuraId) comErro('/dnd/aventuras', 'Aventura inválida.');

  const resposta = await requisitarApi(`/adventures/${encodeURIComponent(aventuraId)}/favorite`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ favorite: !atual }),
  }, token).catch(() => null);
  if (resposta?.status === 401) redirect('/login');
  if (!resposta?.ok) comErro('/dnd/aventuras', await mensagemDaResposta(resposta, 'Não foi possível atualizar o favorito.'));

  revalidatePath('/dnd/aventuras');
}

export async function criarAventura(formulario: FormData) {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');

  const nome = lerTexto(formulario, 'name').trim();
  if (!nome || nome.length > 120) comErro('/dnd/aventuras', 'Informe um nome de até 120 caracteres.');

  const resposta = await requisitarApi('/adventures', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: nome }),
  }, token).catch(() => null);
  if (resposta?.status === 401) redirect('/login');
  if (!resposta?.ok) comErro('/dnd/aventuras', await mensagemDaResposta(resposta, 'Não foi possível criar a aventura.'));

  const aventura = await resposta.json() as { id: string };
  revalidatePath('/dnd/aventuras');
  redirect(`/dnd/aventuras/${aventura.id}`);
}

export async function renomearAventura(formulario: FormData) {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');

  const aventuraId = lerTexto(formulario, 'aventuraId');
  const nome = lerTexto(formulario, 'name').trim();
  if (!aventuraId) comErro('/dnd/aventuras', 'Aventura inválida.');
  if (!nome || nome.length > 120) comErro(`/dnd/aventuras/${aventuraId}`, 'Informe um nome de até 120 caracteres.');

  const resposta = await requisitarApi(`/adventures/${encodeURIComponent(aventuraId)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: nome }),
  }, token).catch(() => null);
  if (resposta?.status === 401) redirect('/login');
  if (!resposta?.ok) {
    comErro(`/dnd/aventuras/${aventuraId}`, await mensagemDaResposta(resposta, 'Não foi possível renomear a aventura.'));
  }

  revalidatePath('/dnd/aventuras');
  revalidatePath(`/dnd/aventuras/${aventuraId}`);
  redirect(`/dnd/aventuras/${aventuraId}`);
}

export async function duplicarAventura(formulario: FormData) {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');

  const aventuraId = lerTexto(formulario, 'aventuraId');
  const nome = lerTexto(formulario, 'name').trim();
  if (!aventuraId) comErro('/dnd/aventuras', 'Aventura inválida.');
  if (nome.length > 120) {
    comErro(`/dnd/aventuras/${aventuraId}`, 'Informe um nome de até 120 caracteres.');
  }

  const resposta = await requisitarApi(`/adventures/${encodeURIComponent(aventuraId)}/duplicate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(nome ? { name: nome } : {}),
  }, token).catch(() => null);
  if (resposta?.status === 401) redirect('/login');
  if (!resposta?.ok) {
    comErro(`/dnd/aventuras/${aventuraId}`, await mensagemDaResposta(resposta, 'Não foi possível duplicar a aventura.'));
  }

  const copia = await resposta.json() as { id: string };
  revalidatePath('/dnd/aventuras');
  redirect(`/dnd/aventuras/${copia.id}`);
}

export async function excluirAventura(formulario: FormData) {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');

  const aventuraId = lerTexto(formulario, 'aventuraId');
  if (!aventuraId) comErro('/dnd/aventuras', 'Aventura inválida.');

  const resposta = await requisitarApi(`/adventures/${encodeURIComponent(aventuraId)}`, {
    method: 'DELETE',
  }, token).catch(() => null);
  if (resposta?.status === 401) redirect('/login');
  if (!resposta?.ok) {
    comErro(`/dnd/aventuras/${aventuraId}`, await mensagemDaResposta(resposta, 'Não foi possível excluir a aventura.'));
  }

  revalidatePath('/dnd/aventuras');
  redirect('/dnd/aventuras');
}

export async function criarItemTexto(formulario: FormData) {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');

  const aventuraId = lerTexto(formulario, 'aventuraId');
  const titulo = lerTexto(formulario, 'title').trim();
  const folderId = lerTexto(formulario, 'folderId');
  if (!aventuraId) comErro('/dnd/aventuras', 'Aventura inválida.');
  if (!titulo || titulo.length > 120) {
    comErro(`/dnd/aventuras/${aventuraId}`, 'Informe um título de até 120 caracteres.');
  }

  const resposta = await requisitarApi(`/adventures/${encodeURIComponent(aventuraId)}/items`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(folderId ? { title: titulo, folderId } : { title: titulo }),
  }, token).catch(() => null);
  if (resposta?.status === 401) redirect('/login');
  if (!resposta?.ok) {
    comErro(`/dnd/aventuras/${aventuraId}`, await mensagemDaResposta(resposta, 'Não foi possível criar o arquivo.'));
  }

  const item = await resposta.json() as { id: string };
  revalidatePath(`/dnd/aventuras/${aventuraId}`);
  redirect(`/dnd/aventuras/${aventuraId}/itens/${item.id}`);
}

export async function criarPastaTexto(formulario: FormData) {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');

  const aventuraId = lerTexto(formulario, 'aventuraId');
  const nome = lerTexto(formulario, 'name').trim();
  if (!aventuraId) comErro('/dnd/aventuras', 'Aventura inválida.');
  if (!nome || nome.length > 120) {
    comErro(`/dnd/aventuras/${aventuraId}`, 'Informe um nome de pasta de até 120 caracteres.');
  }

  const resposta = await requisitarApi(`/adventures/${encodeURIComponent(aventuraId)}/text-folders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: nome }),
  }, token).catch(() => null);
  if (resposta?.status === 401) redirect('/login');
  if (!resposta?.ok) {
    comErro(`/dnd/aventuras/${aventuraId}`, await mensagemDaResposta(resposta, 'Não foi possível criar a pasta.'));
  }

  revalidatePath(`/dnd/aventuras/${aventuraId}`);
  redirect(`/dnd/aventuras/${aventuraId}`);
}

export async function renomearPastaTexto(formulario: FormData) {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');

  const aventuraId = lerTexto(formulario, 'aventuraId');
  const pastaId = lerTexto(formulario, 'pastaId');
  const nome = lerTexto(formulario, 'name').trim();
  if (!aventuraId || !pastaId) comErro('/dnd/aventuras', 'Pasta inválida.');
  if (!nome || nome.length > 120) {
    comErro(`/dnd/aventuras/${aventuraId}`, 'Informe um nome de pasta de até 120 caracteres.');
  }

  const resposta = await requisitarApi(
    `/adventures/${encodeURIComponent(aventuraId)}/text-folders/${encodeURIComponent(pastaId)}`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: nome }),
    },
    token,
  ).catch(() => null);
  if (resposta?.status === 401) redirect('/login');
  if (!resposta?.ok) {
    comErro(`/dnd/aventuras/${aventuraId}`, await mensagemDaResposta(resposta, 'Não foi possível renomear a pasta.'));
  }

  revalidatePath(`/dnd/aventuras/${aventuraId}`);
  redirect(`/dnd/aventuras/${aventuraId}`);
}

export async function excluirPastaTexto(formulario: FormData) {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');

  const aventuraId = lerTexto(formulario, 'aventuraId');
  const pastaId = lerTexto(formulario, 'pastaId');
  if (!aventuraId || !pastaId) comErro('/dnd/aventuras', 'Pasta inválida.');

  const resposta = await requisitarApi(
    `/adventures/${encodeURIComponent(aventuraId)}/text-folders/${encodeURIComponent(pastaId)}`,
    { method: 'DELETE' },
    token,
  ).catch(() => null);
  if (resposta?.status === 401) redirect('/login');
  if (!resposta?.ok) {
    comErro(`/dnd/aventuras/${aventuraId}`, await mensagemDaResposta(resposta, 'Não foi possível excluir a pasta.'));
  }

  revalidatePath(`/dnd/aventuras/${aventuraId}`);
  redirect(`/dnd/aventuras/${aventuraId}`);
}

export async function moverItemTexto(formulario: FormData) {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');

  const aventuraId = lerTexto(formulario, 'aventuraId');
  const itemId = lerTexto(formulario, 'itemId');
  const folderId = lerTexto(formulario, 'folderId');
  if (!aventuraId || !itemId) comErro('/dnd/aventuras', 'Arquivo inválido.');

  const resposta = await requisitarApi(
    `/adventures/${encodeURIComponent(aventuraId)}/items/${encodeURIComponent(itemId)}`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ folderId: folderId || null }),
    },
    token,
  ).catch(() => null);
  if (resposta?.status === 401) redirect('/login');
  if (!resposta?.ok) {
    comErro(`/dnd/aventuras/${aventuraId}`, await mensagemDaResposta(resposta, 'Não foi possível mover o arquivo.'));
  }

  revalidatePath(`/dnd/aventuras/${aventuraId}`);
  redirect(`/dnd/aventuras/${aventuraId}`);
}

export async function salvarItemTexto(_estado: EstadoAventura, formulario: FormData): Promise<EstadoAventura> {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');

  const aventuraId = lerTexto(formulario, 'aventuraId');
  const itemId = lerTexto(formulario, 'itemId');
  const titulo = lerTexto(formulario, 'title').trim();
  const content = lerTexto(formulario, 'content');
  if (!aventuraId || !itemId) return { situacao: 'erro', mensagem: 'Arquivo inválido.' };
  if (!titulo || titulo.length > 120) return { situacao: 'erro', mensagem: 'Informe um título de até 120 caracteres.' };
  if (content.length > 200000) return { situacao: 'erro', mensagem: 'Texto muito longo.' };

  // Ao salvar, nomes de NPCs, criaturas, mapas e entidades citados no texto
  // viram links dinâmicos automaticamente.
  const respostaLinks = await requisitarApi(
    `/adventures/${encodeURIComponent(aventuraId)}/links`,
    undefined,
    token,
  ).catch(() => null);
  if (respostaLinks?.status === 401) redirect('/login');
  const catalogoApi = respostaLinks?.ok
    ? await respostaLinks.json() as CatalogoLinksAventura
    : catalogoLinksVazio();
  const catalogo = juntarCriaturasBase(catalogoApi, criaturasBestiario);
  const { html: conteudoComLinks, total: linksAutomaticos } = vincularNomesAutomaticamente(
    content,
    aventuraId,
    catalogo,
    itemId,
  );
  if (conteudoComLinks.length > 200000) return { situacao: 'erro', mensagem: 'Texto muito longo.' };

  const resposta = await requisitarApi(
    `/adventures/${encodeURIComponent(aventuraId)}/items/${encodeURIComponent(itemId)}`,
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: titulo, content: conteudoComLinks }),
    },
    token,
  ).catch(() => null);
  if (resposta?.status === 401) redirect('/login');
  if (!resposta?.ok) {
    return { situacao: 'erro', mensagem: await mensagemDaResposta(resposta, 'Não foi possível salvar o arquivo.') };
  }

  revalidatePath(`/dnd/aventuras/${aventuraId}`);
  revalidatePath(`/dnd/aventuras/${aventuraId}/itens/${itemId}`);
  return {
    situacao: 'sucesso',
    mensagem: linksAutomaticos > 0
      ? `Arquivo salvo. ${linksAutomaticos} ${linksAutomaticos === 1 ? 'link automático adicionado' : 'links automáticos adicionados'}.`
      : 'Arquivo salvo.',
  };
}

export async function excluirItem(formulario: FormData) {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');

  const aventuraId = lerTexto(formulario, 'aventuraId');
  const itemId = lerTexto(formulario, 'itemId');
  if (!aventuraId || !itemId) comErro('/dnd/aventuras', 'Arquivo inválido.');

  const resposta = await requisitarApi(
    `/adventures/${encodeURIComponent(aventuraId)}/items/${encodeURIComponent(itemId)}`,
    { method: 'DELETE' },
    token,
  ).catch(() => null);
  if (resposta?.status === 401) redirect('/login');
  if (!resposta?.ok) {
    comErro(`/dnd/aventuras/${aventuraId}`, await mensagemDaResposta(resposta, 'Não foi possível excluir o arquivo.'));
  }

  revalidatePath(`/dnd/aventuras/${aventuraId}`);
  redirect(`/dnd/aventuras/${aventuraId}`);
}
