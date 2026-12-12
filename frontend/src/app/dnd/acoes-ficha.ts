'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requisitarApi } from '../../infraestrutura/api';
import { obterTokenSessao } from '../../infraestrutura/sessao';
import { normalizarConteudo, type ConteudoFicha } from './dados-ficha';
import { normalizarInventario, type ItemInventario } from './dados-itens';
import { carregarPericiasCustom } from './carregar-pericias';

export type EstadoFicha = { situacao: 'inicial' | 'sucesso' | 'erro'; mensagem: string };

async function lerConteudo(formulario: FormData): Promise<ConteudoFicha | null> {
  const bruto = formulario.get('conteudo');
  if (typeof bruto !== 'string') return null;
  try {
    return normalizarConteudo(JSON.parse(bruto), await carregarPericiasCustom());
  } catch {
    return null;
  }
}

export async function salvarFicha(_estado: EstadoFicha, formulario: FormData): Promise<EstadoFicha> {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');

  const conteudo = await lerConteudo(formulario);
  if (!conteudo) return { situacao: 'erro', mensagem: 'Não foi possível ler os dados da ficha.' };

  const usuarioId = typeof formulario.get('usuarioId') === 'string' ? String(formulario.get('usuarioId')) : '';
  const caminho = usuarioId ? `/admin/sheets/${encodeURIComponent(usuarioId)}` : '/sheets/me';

  const resposta = await requisitarApi(caminho, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ content: conteudo }),
  }, token).catch(() => null);

  if (resposta?.status === 401) redirect('/login');
  if (resposta?.status === 403) {
    const corpo = await resposta.json().catch(() => null) as { message?: string } | null;
    return { situacao: 'erro', mensagem: corpo?.message ?? 'Você não tem permissão para editar esta ficha.' };
  }
  if (resposta?.status === 404) return { situacao: 'erro', mensagem: 'Usuário não encontrado.' };
  if (resposta?.status === 400) return { situacao: 'erro', mensagem: 'Confira os valores informados na ficha.' };
  if (!resposta?.ok) return { situacao: 'erro', mensagem: 'Não foi possível salvar a ficha. Tente novamente.' };

  revalidatePath(usuarioId ? `/dnd/fichas/${usuarioId}` : '/dnd/minha-ficha');
  revalidatePath('/dnd/minha-ficha');
  revalidatePath('/dnd/fichas');
  return {
    situacao: 'sucesso',
    mensagem: usuarioId ? 'Ficha salva com sucesso.' : 'Edição enviada para aprovação do mestre.',
  };
}

/** Inventário: grava direto (sem aprovação) durante a sessão, pelo jogador ou pelo mestre. */
export async function salvarInventario(_estado: EstadoFicha, formulario: FormData): Promise<EstadoFicha> {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');

  const bruto = formulario.get('inventario');
  let itens: ItemInventario[] = [];
  try {
    itens = normalizarInventario(typeof bruto === 'string' ? JSON.parse(bruto) : []);
  } catch {
    return { situacao: 'erro', mensagem: 'Não foi possível ler os itens do inventário.' };
  }

  const usuarioId = typeof formulario.get('usuarioId') === 'string' ? String(formulario.get('usuarioId')) : '';
  const caminho = usuarioId
    ? `/admin/sheets/${encodeURIComponent(usuarioId)}/inventory`
    : '/sheets/me/inventory';

  const resposta = await requisitarApi(caminho, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ inventory: itens }),
  }, token).catch(() => null);

  if (resposta?.status === 401) redirect('/login');
  if (resposta?.status === 403) {
    const corpo = await resposta.json().catch(() => null) as { message?: string } | null;
    return { situacao: 'erro', mensagem: corpo?.message ?? 'A edição do inventário só é liberada durante a sessão.' };
  }
  if (!resposta?.ok) return { situacao: 'erro', mensagem: 'Não foi possível salvar o inventário. Tente novamente.' };

  revalidatePath(usuarioId ? `/dnd/fichas/${usuarioId}` : '/dnd/minha-ficha');
  revalidatePath('/dnd/minha-ficha');
  return { situacao: 'sucesso', mensagem: 'Inventário atualizado.' };
}

export async function salvarAnotacoes(_estado: EstadoFicha, formulario: FormData): Promise<EstadoFicha> {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');

  const notas = typeof formulario.get('notes') === 'string' ? String(formulario.get('notes')) : '';
  if ([...notas].length > 4000) {
    return { situacao: 'erro', mensagem: 'Anotação muito longa: use no máximo 4000 caracteres.' };
  }

  const resposta = await requisitarApi('/sheets/me/notes', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ notes: notas }),
  }, token).catch(() => null);

  if (resposta?.status === 401) redirect('/login');
  if (resposta?.status === 400) return { situacao: 'erro', mensagem: 'Confira o texto das anotações.' };
  if (!resposta?.ok) return { situacao: 'erro', mensagem: 'Não foi possível salvar as anotações. Tente novamente.' };

  revalidatePath('/dnd/minha-ficha');
  return { situacao: 'sucesso', mensagem: 'Anotações salvas.' };
}

async function responderAprovacao(formulario: FormData, acao: 'approve' | 'reject') {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');

  const usuarioId = typeof formulario.get('usuarioId') === 'string' ? String(formulario.get('usuarioId')) : '';
  if (!usuarioId) return;

  const caminho = `/admin/sheets/${encodeURIComponent(usuarioId)}/${acao}`;
  const resposta = await requisitarApi(caminho, { method: 'POST' }, token).catch(() => null);
  if (resposta?.status === 401) redirect('/login');
  if (!resposta?.ok) return;

  revalidatePath('/dnd/fichas');
  revalidatePath(`/dnd/fichas/${usuarioId}`);
  revalidatePath('/dnd/minha-ficha');
}

export async function aprovarFicha(formulario: FormData) {
  await responderAprovacao(formulario, 'approve');
}

export async function rejeitarFicha(formulario: FormData) {
  await responderAprovacao(formulario, 'reject');
}
