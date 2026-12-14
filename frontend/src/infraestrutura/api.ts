import 'server-only';

export function requisitarApi(caminho: string, opcoes?: RequestInit, token?: string) {
  const enderecoApi = process.env.API_URL ?? 'http://127.0.0.1:3001/api';
  const cabecalhos = new Headers(opcoes?.headers);
  if (token) cabecalhos.set('Authorization', `Bearer ${token}`);

  return fetch(`${enderecoApi.replace(/\/$/, '')}${caminho}`, {
    ...opcoes,
    headers: cabecalhos,
    cache: 'no-store',
    signal: opcoes?.signal ?? AbortSignal.timeout(8000),
  });
}
