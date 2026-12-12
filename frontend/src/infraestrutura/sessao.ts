import 'server-only';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { requisitarApi } from './api';

export type Usuario = { id: string; name: string; email: string; role: 'admin' | 'user'; isMaster: boolean };

const usarCookieSeguro = process.env.COOKIE_SECURE !== 'false' &&
  (process.env.COOKIE_SECURE === 'true' || process.env.NODE_ENV === 'production');
const nomeCookie = usarCookieSeguro ? '__Host-boilerplate_session' : 'boilerplate_session';
const opcoesCookie = { httpOnly: true, secure: usarCookieSeguro, sameSite: 'lax', path: '/' } as const;

export async function obterTokenSessao() {
  return (await cookies()).get(nomeCookie)?.value;
}

export async function gravarSessao(token: string, validadeSegundos: number) {
  (await cookies()).set(nomeCookie, token, { ...opcoesCookie, maxAge: validadeSegundos });
}

export async function limparSessao() {
  (await cookies()).set(nomeCookie, '', { ...opcoesCookie, maxAge: 0 });
}

export async function obterUsuarioAtual(): Promise<Usuario | null> {
  const token = await obterTokenSessao();
  if (!token) return null;
  const resposta = await requisitarApi('/auth/me', undefined, token);
  if (resposta.status === 401) return null;
  if (!resposta.ok) throw new Error('Não foi possível verificar a sessão.');
  return resposta.json();
}

export async function exigirUsuario() {
  const usuario = await obterUsuarioAtual();
  if (!usuario) redirect('/login');
  return usuario;
}
