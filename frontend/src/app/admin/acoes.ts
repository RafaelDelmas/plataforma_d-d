'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requisitarApi } from '../../infraestrutura/api';
import { obterTokenSessao } from '../../infraestrutura/sessao';

export type EstadoFormularioUsuario = { situacao: 'inicial' | 'sucesso' | 'erro'; mensagem: string };

export async function criarUsuario(_estado: EstadoFormularioUsuario, formulario: FormData): Promise<EstadoFormularioUsuario> {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');

  const nome = formulario.get('nome');
  const email = formulario.get('email');
  const senha = formulario.get('senha');
  if (typeof nome !== 'string' || typeof email !== 'string' || typeof senha !== 'string' ||
      !nome.trim() || [...nome.trim()].length > 100 || !email.trim() || email.length > 254 ||
      [...senha].length < 6 || [...senha].length > 128) {
    return { situacao: 'erro', mensagem: 'Preencha os campos e use uma senha de 6 a 128 caracteres.' };
  }

  const resposta = await requisitarApi('/admin/users', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: nome, email, password: senha }),
  }, token).catch(() => null);

  if (resposta?.status === 401) redirect('/login');
  if (resposta?.status === 403) redirect('/');
  if (resposta?.status === 400) return { situacao: 'erro', mensagem: 'Confira o nome, o e-mail e a senha.' };
  if (resposta?.status === 409) return { situacao: 'erro', mensagem: 'Já existe uma conta com este e-mail.' };
  if (!resposta?.ok) return { situacao: 'erro', mensagem: 'Não foi possível criar o usuário.' };

  revalidatePath('/admin');
  return { situacao: 'sucesso', mensagem: 'Usuário criado. Agora ele pode entrar com a senha definida.' };
}

export async function alternarMestre(usuarioId: string, isMaster: boolean): Promise<void> {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');

  const resposta = await requisitarApi(`/admin/users/${encodeURIComponent(usuarioId)}/master`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ isMaster }),
  }, token).catch(() => null);

  if (resposta?.status === 401) redirect('/login');
  if (resposta?.status === 403) redirect('/');
  if (resposta?.ok) revalidatePath('/admin');
}

export async function alterarSenhaUsuario(
  usuarioId: string,
  _estado: EstadoFormularioUsuario,
  formulario: FormData,
): Promise<EstadoFormularioUsuario> {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');

  const senha = formulario.get('senha');
  if (typeof senha !== 'string' || [...senha].length < 6 || [...senha].length > 128) {
    return { situacao: 'erro', mensagem: 'Use uma senha de 6 a 128 caracteres.' };
  }

  const resposta = await requisitarApi(`/admin/users/${encodeURIComponent(usuarioId)}/password`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password: senha }),
  }, token).catch(() => null);

  if (resposta?.status === 401) redirect('/login');
  if (resposta?.status === 403) redirect('/');
  if (resposta?.status === 404) return { situacao: 'erro', mensagem: 'Conta não encontrada.' };
  if (resposta?.status === 400) return { situacao: 'erro', mensagem: 'Use uma senha de 6 a 128 caracteres.' };
  if (!resposta?.ok) return { situacao: 'erro', mensagem: 'Não foi possível alterar a senha.' };

  revalidatePath('/admin');
  return { situacao: 'sucesso', mensagem: 'Senha atualizada.' };
}
