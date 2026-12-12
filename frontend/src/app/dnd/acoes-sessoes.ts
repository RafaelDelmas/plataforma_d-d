'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requisitarApi } from '../../infraestrutura/api';
import { obterTokenSessao } from '../../infraestrutura/sessao';

export type EstadoConvite = { situacao: 'inicial' | 'sucesso' | 'erro'; mensagem: string };

export async function criarSessao(_estado: EstadoConvite, formulario: FormData): Promise<EstadoConvite> {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');

  const nome = formulario.get('nome');
  if (typeof nome !== 'string' || !nome.trim() || [...nome.trim()].length > 120) {
    return { situacao: 'erro', mensagem: 'Informe um nome de até 120 caracteres.' };
  }

  const adventureId = typeof formulario.get('adventureId') === 'string' ? String(formulario.get('adventureId')).trim() : '';
  if (!adventureId) {
    return { situacao: 'erro', mensagem: 'Escolha a aventura vinculada à sessão.' };
  }

  const inicio = typeof formulario.get('inicio') === 'string' ? String(formulario.get('inicio')).trim() : '';
  let startsAt: string | undefined;
  if (inicio) {
    const dataInicio = new Date(inicio);
    if (Number.isNaN(dataInicio.getTime())) return { situacao: 'erro', mensagem: 'Data de início inválida.' };
    startsAt = dataInicio.toISOString();
  }

  const resposta = await requisitarApi('/sessions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: nome.trim(), adventureId, ...(startsAt ? { startsAt } : {}) }),
  }, token).catch(() => null);

  if (resposta?.status === 401) redirect('/login');
  if (resposta?.status === 403) return { situacao: 'erro', mensagem: 'Apenas mestres podem criar sessões.' };
  if (resposta?.status === 404) return { situacao: 'erro', mensagem: 'Aventura não encontrada para essa conta.' };
  if (!resposta?.ok) return { situacao: 'erro', mensagem: 'Não foi possível criar a sessão.' };

  revalidatePath('/dnd/sessoes');
  return { situacao: 'sucesso', mensagem: 'Sessão criada.' };
}

export async function vincularAventura(formulario: FormData) {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');

  const sessaoId = typeof formulario.get('sessaoId') === 'string' ? String(formulario.get('sessaoId')) : '';
  const adventureId = typeof formulario.get('adventureId') === 'string' ? String(formulario.get('adventureId')).trim() : '';
  if (!sessaoId || !adventureId) return;

  const caminho = `/sessions/${encodeURIComponent(sessaoId)}/adventure`;
  const resposta = await requisitarApi(caminho, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ adventureId }),
  }, token).catch(() => null);
  if (resposta?.status === 401) redirect('/login');
  if (!resposta?.ok) return;

  revalidatePath('/dnd/sessoes');
  revalidatePath(`/dnd/sessoes/${sessaoId}`);
}

export async function convidarUsuario(_estado: EstadoConvite, formulario: FormData): Promise<EstadoConvite> {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');

  const sessaoId = typeof formulario.get('sessaoId') === 'string' ? String(formulario.get('sessaoId')) : '';
  const usuarioId = typeof formulario.get('usuarioId') === 'string' ? String(formulario.get('usuarioId')) : '';
  if (!sessaoId || !usuarioId) {
    return { situacao: 'erro', mensagem: 'Escolha um usuário para convidar.' };
  }

  const resposta = await requisitarApi(`/sessions/${encodeURIComponent(sessaoId)}/invites`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId: usuarioId }),
  }, token).catch(() => null);

  if (resposta?.status === 401) redirect('/login');
  if (resposta?.status === 403) return { situacao: 'erro', mensagem: 'Apenas o mestre da sessão pode convidar.' };
  if (resposta?.status === 404) return { situacao: 'erro', mensagem: 'Sessão ou usuário não encontrado.' };
  if (resposta?.status === 409) return { situacao: 'erro', mensagem: 'Este convite já existe ou o usuário já participa.' };
  if (!resposta?.ok) return { situacao: 'erro', mensagem: 'Não foi possível enviar o convite.' };

  revalidatePath(`/dnd/sessoes/${sessaoId}`);
  return { situacao: 'sucesso', mensagem: 'Convite enviado.' };
}

async function responderConvite(formulario: FormData, aceito: boolean) {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');

  const conviteId = typeof formulario.get('conviteId') === 'string' ? String(formulario.get('conviteId')) : '';
  if (!conviteId) return;

  const caminho = `/invites/${encodeURIComponent(conviteId)}/${aceito ? 'accept' : 'decline'}`;
  const resposta = await requisitarApi(caminho, { method: 'POST' }, token).catch(() => null);
  if (resposta?.status === 401) redirect('/login');
  if (!resposta?.ok) return;

  revalidatePath('/dnd/convites');
  revalidatePath('/dnd/sessoes');
}

export async function aceitarConvite(formulario: FormData) {
  await responderConvite(formulario, true);
}

export async function recusarConvite(formulario: FormData) {
  await responderConvite(formulario, false);
}

async function transicionarSessao(formulario: FormData, acao: 'start' | 'finish') {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');

  const sessaoId = typeof formulario.get('sessaoId') === 'string' ? String(formulario.get('sessaoId')) : '';
  if (!sessaoId) return;

  const caminho = `/sessions/${encodeURIComponent(sessaoId)}/${acao}`;
  const resposta = await requisitarApi(caminho, { method: 'POST' }, token).catch(() => null);
  if (resposta?.status === 401) redirect('/login');
  if (!resposta?.ok) return;

  revalidatePath('/dnd/sessoes');
  revalidatePath(`/dnd/sessoes/${sessaoId}`);
}

export async function iniciarSessao(formulario: FormData) {
  await transicionarSessao(formulario, 'start');
}

export async function encerrarSessao(formulario: FormData) {
  await transicionarSessao(formulario, 'finish');
}

export type EstadoExclusao = { situacao: 'inicial' | 'sucesso' | 'erro'; mensagem: string };

export async function excluirSessao(_estado: EstadoExclusao, formulario: FormData): Promise<EstadoExclusao> {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');

  const sessaoId = typeof formulario.get('sessaoId') === 'string' ? String(formulario.get('sessaoId')) : '';
  if (!sessaoId) return { situacao: 'erro', mensagem: 'Sessão inválida.' };

  const resposta = await requisitarApi(`/sessions/${encodeURIComponent(sessaoId)}`, { method: 'DELETE' }, token)
    .catch(() => null);
  if (resposta?.status === 401) redirect('/login');
  if (resposta?.status === 403) return { situacao: 'erro', mensagem: 'Apenas o mestre da sessão pode excluí-la.' };
  if (resposta?.status === 404) return { situacao: 'erro', mensagem: 'Sessão não encontrada.' };
  if (!resposta?.ok) return { situacao: 'erro', mensagem: 'Não foi possível excluir a sessão.' };

  revalidatePath('/dnd/sessoes');
  redirect('/dnd/sessoes');
}
