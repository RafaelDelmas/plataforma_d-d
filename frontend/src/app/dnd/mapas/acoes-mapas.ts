'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requisitarApi } from '../../../infraestrutura/api';
import { obterTokenSessao } from '../../../infraestrutura/sessao';

export type EstadoMapaPessoal = { situacao: 'inicial' | 'sucesso' | 'erro'; mensagem: string };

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

export async function criarPastaMapa(formulario: FormData) {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');

  const nome = lerTexto(formulario, 'name').trim();
  if (!nome || nome.length > 120) comErro('/dnd/mapas', 'Informe um nome de até 120 caracteres.');

  const resposta = await requisitarApi('/maps/folders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: nome }),
  }, token).catch(() => null);
  if (resposta?.status === 401) redirect('/login');
  if (!resposta?.ok) comErro('/dnd/mapas', await mensagemDaResposta(resposta, 'Não foi possível criar a pasta.'));

  const pasta = await resposta.json().catch(() => null) as { id?: string } | null;
  revalidatePath('/dnd/mapas');
  redirect(pasta?.id ? `/dnd/mapas?pasta=${pasta.id}` : '/dnd/mapas');
}

export async function renomearPastaMapa(formulario: FormData) {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');

  const pastaId = lerTexto(formulario, 'folderId');
  const nome = lerTexto(formulario, 'name').trim();
  if (!pastaId) comErro('/dnd/mapas', 'Pasta inválida.');
  if (!nome || nome.length > 120) comErro('/dnd/mapas', 'Informe um nome de até 120 caracteres.');

  const resposta = await requisitarApi(`/maps/folders/${encodeURIComponent(pastaId)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: nome }),
  }, token).catch(() => null);
  if (resposta?.status === 401) redirect('/login');
  if (!resposta?.ok) comErro('/dnd/mapas', await mensagemDaResposta(resposta, 'Não foi possível renomear a pasta.'));

  const retorno = lerTexto(formulario, 'retorno');
  revalidatePath('/dnd/mapas');
  redirect(retorno.startsWith('/dnd/mapas') ? retorno : '/dnd/mapas');
}

export async function excluirPastaMapa(formulario: FormData) {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');

  const pastaId = lerTexto(formulario, 'folderId');
  if (!pastaId) comErro('/dnd/mapas', 'Pasta inválida.');

  const resposta = await requisitarApi(`/maps/folders/${encodeURIComponent(pastaId)}`, {
    method: 'DELETE',
  }, token).catch(() => null);
  if (resposta?.status === 401) redirect('/login');
  if (!resposta?.ok) comErro('/dnd/mapas', await mensagemDaResposta(resposta, 'Não foi possível excluir a pasta.'));

  revalidatePath('/dnd/mapas');
  redirect('/dnd/mapas');
}

export async function criarMapaPessoal(formulario: FormData) {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');

  const nome = lerTexto(formulario, 'name').trim();
  const folderId = lerTexto(formulario, 'folderId');
  if (!nome || nome.length > 120) comErro('/dnd/mapas', 'Informe um nome de até 120 caracteres.');

  const resposta = await requisitarApi('/maps', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: nome, folderId: folderId || undefined }),
  }, token).catch(() => null);
  if (resposta?.status === 401) redirect('/login');
  if (!resposta?.ok) comErro('/dnd/mapas', await mensagemDaResposta(resposta, 'Não foi possível criar o mapa.'));

  const mapa = await resposta.json() as { id: string };
  revalidatePath('/dnd/mapas');
  redirect(`/dnd/mapas/${mapa.id}`);
}

export async function atualizarMapaPessoal(formulario: FormData) {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');

  const mapaId = lerTexto(formulario, 'mapaId');
  const nome = lerTexto(formulario, 'name').trim();
  const folderId = lerTexto(formulario, 'folderId');
  if (!mapaId) comErro('/dnd/mapas', 'Mapa inválido.');
  if (!nome || nome.length > 120) comErro(`/dnd/mapas/${mapaId}`, 'Informe um nome de até 120 caracteres.');

  const resposta = await requisitarApi(`/maps/${encodeURIComponent(mapaId)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: nome, folderId: folderId || null }),
  }, token).catch(() => null);
  if (resposta?.status === 401) redirect('/login');
  if (!resposta?.ok) {
    comErro(`/dnd/mapas/${mapaId}`, await mensagemDaResposta(resposta, 'Não foi possível atualizar o mapa.'));
  }

  revalidatePath('/dnd/mapas');
  revalidatePath(`/dnd/mapas/${mapaId}`);
  redirect(`/dnd/mapas/${mapaId}`);
}

export async function salvarMapaPessoal(
  _estado: EstadoMapaPessoal,
  formulario: FormData,
): Promise<EstadoMapaPessoal> {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');

  const mapaId = lerTexto(formulario, 'mapaId');
  const nome = lerTexto(formulario, 'name').trim();
  const bruto = lerTexto(formulario, 'elements');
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

  const resposta = await requisitarApi(`/maps/${encodeURIComponent(mapaId)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: nome, elements, chao }),
  }, token).catch(() => null);
  if (resposta?.status === 401) redirect('/login');
  if (!resposta?.ok) {
    return { situacao: 'erro', mensagem: await mensagemDaResposta(resposta, 'Não foi possível salvar o mapa.') };
  }

  revalidatePath('/dnd/mapas');
  revalidatePath(`/dnd/mapas/${mapaId}`);
  return { situacao: 'sucesso', mensagem: 'Mapa salvo.' };
}

export async function alternarFavoritoMapa(formulario: FormData) {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');

  const mapaId = lerTexto(formulario, 'mapaId');
  const atual = lerTexto(formulario, 'favorite') === 'true';
  if (!mapaId) comErro('/dnd/mapas', 'Mapa inválido.');

  const resposta = await requisitarApi(`/maps/${encodeURIComponent(mapaId)}/favorite`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ favorite: !atual }),
  }, token).catch(() => null);
  if (resposta?.status === 401) redirect('/login');
  if (!resposta?.ok) comErro('/dnd/mapas', await mensagemDaResposta(resposta, 'Não foi possível atualizar o favorito.'));

  revalidatePath('/dnd/mapas');
}

export async function excluirMapaPessoal(formulario: FormData) {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');

  const mapaId = lerTexto(formulario, 'mapaId');
  if (!mapaId) comErro('/dnd/mapas', 'Mapa inválido.');

  const resposta = await requisitarApi(`/maps/${encodeURIComponent(mapaId)}`, {
    method: 'DELETE',
  }, token).catch(() => null);
  if (resposta?.status === 401) redirect('/login');
  if (!resposta?.ok) comErro(`/dnd/mapas/${mapaId}`, await mensagemDaResposta(resposta, 'Não foi possível excluir o mapa.'));

  revalidatePath('/dnd/mapas');
  redirect('/dnd/mapas');
}
