'use server';

import { redirect } from 'next/navigation';
import { requisitarApi } from '../infraestrutura/api';
import { gravarSessao, limparSessao, obterTokenSessao } from '../infraestrutura/sessao';

export type EstadoFormularioAutenticacao = { mensagem: string };

export async function entrar(_estado: EstadoFormularioAutenticacao, formulario: FormData): Promise<EstadoFormularioAutenticacao> {
  const email = formulario.get('email');
  const senha = formulario.get('senha');
  if (typeof email !== 'string' || typeof senha !== 'string' ||
      !email.trim() || !senha || email.length > 254 || [...senha].length > 128) {
    return { mensagem: 'Informe um e-mail e uma senha válidos.' };
  }

  const resposta = await requisitarApi('/auth/login', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: senha }),
  }).catch(() => null);

  if (resposta?.status === 429) return { mensagem: 'Muitas tentativas. Aguarde alguns minutos e tente novamente.' };
  if (resposta?.status === 400 || resposta?.status === 401) return { mensagem: 'E-mail ou senha inválidos.' };
  if (!resposta?.ok) return { mensagem: 'Não foi possível entrar. Tente novamente.' };

  const { accessToken: tokenAcesso, expiresIn: validadeSegundos } = await resposta.json();
  await gravarSessao(tokenAcesso, validadeSegundos);

  // Conta recém-criada (sem ficha salva) entra direto no guia de criação da primeira ficha.
  const [respostaUsuario, respostaFicha] = await Promise.all([
    requisitarApi('/auth/me', undefined, tokenAcesso).catch(() => null),
    requisitarApi('/sheets/me', undefined, tokenAcesso).catch(() => null),
  ]);
  const usuario = respostaUsuario?.ok ? await respostaUsuario.json() as { role?: string } : null;
  const ficha = respostaFicha?.ok ? await respostaFicha.json() as { hasSheet?: boolean } : null;
  if (usuario?.role !== 'admin' && ficha?.hasSheet === false) {
    redirect('/dnd/minha-ficha/editar?primeira=1');
  }
  redirect('/');
}

export async function sair(): Promise<EstadoFormularioAutenticacao> {
  const token = await obterTokenSessao();
  if (token) {
    const resposta = await requisitarApi('/auth/logout', { method: 'POST' }, token).catch(() => null);
    if (!resposta || (!resposta.ok && resposta.status !== 401)) {
      return { mensagem: 'Não foi possível encerrar a sessão. Tente novamente.' };
    }
  }

  await limparSessao();
  redirect('/login');
}
