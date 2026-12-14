'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requisitarApi } from '../../../infraestrutura/api';
import { obterTokenSessao } from '../../../infraestrutura/sessao';

export type EstadoMapaAventura = { situacao: 'inicial' | 'sucesso' | 'erro'; mensagem: string };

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

function raiz(aventuraId: string) {
  return `/dnd/aventuras/${encodeURIComponent(aventuraId)}/mapas`;
}

export async function criarPastaMapaAventura(formulario: FormData) {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');

  const aventuraId = lerTexto(formulario, 'aventuraId');
  const nome = lerTexto(formulario, 'name').trim();
  if (!aventuraId) comErro('/dnd/aventuras', 'Aventura inválida.');
  if (!nome || nome.length > 120) comErro(raiz(aventuraId), 'Informe um nome de até 120 caracteres.');

  const resposta = await requisitarApi(`/adventures/${encodeURIComponent(aventuraId)}/map-folders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: nome }),
  }, token).catch(() => null);
  if (resposta?.status === 401) redirect('/login');
  if (!resposta?.ok) {
    comErro(raiz(aventuraId), await mensagemDaResposta(resposta, 'Não foi possível criar a pasta.'));
  }

  const pasta = await resposta.json().catch(() => null) as { id?: string } | null;
  revalidatePath(raiz(aventuraId));
  redirect(pasta?.id ? `${raiz(aventuraId)}?pasta=${pasta.id}` : raiz(aventuraId));
}

export async function renomearPastaMapaAventura(formulario: FormData) {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');

  const aventuraId = lerTexto(formulario, 'aventuraId');
  const pastaId = lerTexto(formulario, 'folderId');
  const nome = lerTexto(formulario, 'name').trim();
  if (!aventuraId) comErro('/dnd/aventuras', 'Aventura inválida.');
  if (!pastaId) comErro(raiz(aventuraId), 'Pasta inválida.');
  if (!nome || nome.length > 120) comErro(raiz(aventuraId), 'Informe um nome de até 120 caracteres.');

  const resposta = await requisitarApi(
    `/adventures/${encodeURIComponent(aventuraId)}/map-folders/${encodeURIComponent(pastaId)}`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: nome }),
    },
    token,
  ).catch(() => null);
  if (resposta?.status === 401) redirect('/login');
  if (!resposta?.ok) {
    comErro(raiz(aventuraId), await mensagemDaResposta(resposta, 'Não foi possível renomear a pasta.'));
  }

  const retorno = lerTexto(formulario, 'retorno');
  revalidatePath(raiz(aventuraId));
  redirect(retorno.startsWith('/dnd/aventuras/') ? retorno : raiz(aventuraId));
}

export async function excluirPastaMapaAventura(formulario: FormData) {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');

  const aventuraId = lerTexto(formulario, 'aventuraId');
  const pastaId = lerTexto(formulario, 'folderId');
  if (!aventuraId) comErro('/dnd/aventuras', 'Aventura inválida.');
  if (!pastaId) comErro(raiz(aventuraId), 'Pasta inválida.');

  const resposta = await requisitarApi(
    `/adventures/${encodeURIComponent(aventuraId)}/map-folders/${encodeURIComponent(pastaId)}`,
    { method: 'DELETE' },
    token,
  ).catch(() => null);
  if (resposta?.status === 401) redirect('/login');
  if (!resposta?.ok) {
    comErro(raiz(aventuraId), await mensagemDaResposta(resposta, 'Não foi possível excluir a pasta.'));
  }

  revalidatePath(raiz(aventuraId));
  redirect(raiz(aventuraId));
}

export async function criarMapaAventura(formulario: FormData) {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');

  const aventuraId = lerTexto(formulario, 'aventuraId');
  const nome = lerTexto(formulario, 'name').trim();
  const folderId = lerTexto(formulario, 'folderId');
  if (!aventuraId) comErro('/dnd/aventuras', 'Aventura inválida.');
  if (!nome || nome.length > 120) comErro(raiz(aventuraId), 'Informe um nome de até 120 caracteres.');

  const resposta = await requisitarApi(`/adventures/${encodeURIComponent(aventuraId)}/maps`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: nome, folderId: folderId || undefined }),
  }, token).catch(() => null);
  if (resposta?.status === 401) redirect('/login');
  if (!resposta?.ok) {
    comErro(raiz(aventuraId), await mensagemDaResposta(resposta, 'Não foi possível criar o mapa.'));
  }

  const mapa = await resposta.json() as { id: string };
  revalidatePath(raiz(aventuraId));
  redirect(`${raiz(aventuraId)}/${mapa.id}`);
}

export async function atualizarMapaAventura(formulario: FormData) {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');

  const aventuraId = lerTexto(formulario, 'aventuraId');
  const mapaId = lerTexto(formulario, 'mapaId');
  const nome = lerTexto(formulario, 'name').trim();
  const folderId = lerTexto(formulario, 'folderId');
  if (!aventuraId) comErro('/dnd/aventuras', 'Aventura inválida.');
  if (!mapaId) comErro(raiz(aventuraId), 'Mapa inválido.');
  const caminho = `${raiz(aventuraId)}/${mapaId}`;
  if (!nome || nome.length > 120) comErro(caminho, 'Informe um nome de até 120 caracteres.');

  const resposta = await requisitarApi(
    `/adventures/${encodeURIComponent(aventuraId)}/maps/${encodeURIComponent(mapaId)}`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: nome, folderId: folderId || null }),
    },
    token,
  ).catch(() => null);
  if (resposta?.status === 401) redirect('/login');
  if (!resposta?.ok) {
    comErro(caminho, await mensagemDaResposta(resposta, 'Não foi possível atualizar o mapa.'));
  }

  revalidatePath(raiz(aventuraId));
  revalidatePath(caminho);
  redirect(caminho);
}

export async function salvarMapaAventura(
  _estado: EstadoMapaAventura,
  formulario: FormData,
): Promise<EstadoMapaAventura> {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');

  const aventuraId = lerTexto(formulario, 'aventuraId');
  const mapaId = lerTexto(formulario, 'mapaId');
  const nome = lerTexto(formulario, 'name').trim();
  const bruto = lerTexto(formulario, 'elements');
  if (!aventuraId) return { situacao: 'erro', mensagem: 'Aventura inválida.' };
  if (!mapaId) return { situacao: 'erro', mensagem: 'Mapa inválido.' };
  if (!nome || nome.length > 120) return { situacao: 'erro', mensagem: 'Informe um nome de até 120 caracteres.' };

  let elements: unknown;
  try {
    elements = JSON.parse(bruto);
  } catch {
    return { situacao: 'erro', mensagem: 'Não foi possível ler os elementos do mapa.' };
  }
  if (!Array.isArray(elements)) return { situacao: 'erro', mensagem: 'Elementos do mapa inválidos.' };

  let chao: Record<string, string> = {};
  const brutoChao = lerTexto(formulario, 'chao');
  if (brutoChao) {
    try {
      chao = JSON.parse(brutoChao);
      if (!chao || typeof chao !== 'object' || Array.isArray(chao)) {
        return { situacao: 'erro', mensagem: 'Camada de chão inválida.' };
      }
    } catch {
      return { situacao: 'erro', mensagem: 'Não foi possível ler a camada de chão.' };
    }
  }

  const resposta = await requisitarApi(
    `/adventures/${encodeURIComponent(aventuraId)}/maps/${encodeURIComponent(mapaId)}`,
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: nome, elements, chao }),
    },
    token,
  ).catch(() => null);
  if (resposta?.status === 401) redirect('/login');
  if (!resposta?.ok) {
    return { situacao: 'erro', mensagem: await mensagemDaResposta(resposta, 'Não foi possível salvar o mapa.') };
  }

  revalidatePath(raiz(aventuraId));
  revalidatePath(`${raiz(aventuraId)}/${mapaId}`);
  return { situacao: 'sucesso', mensagem: 'Mapa salvo.' };
}

export async function excluirMapaAventura(formulario: FormData) {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');

  const aventuraId = lerTexto(formulario, 'aventuraId');
  const mapaId = lerTexto(formulario, 'mapaId');
  if (!aventuraId) comErro('/dnd/aventuras', 'Aventura inválida.');
  if (!mapaId) comErro(raiz(aventuraId), 'Mapa inválido.');

  const resposta = await requisitarApi(
    `/adventures/${encodeURIComponent(aventuraId)}/maps/${encodeURIComponent(mapaId)}`,
    { method: 'DELETE' },
    token,
  ).catch(() => null);
  if (resposta?.status === 401) redirect('/login');
  if (!resposta?.ok) {
    comErro(
      `${raiz(aventuraId)}/${mapaId}`,
      await mensagemDaResposta(resposta, 'Não foi possível excluir o mapa.'),
    );
  }

  revalidatePath(raiz(aventuraId));
  redirect(raiz(aventuraId));
}
