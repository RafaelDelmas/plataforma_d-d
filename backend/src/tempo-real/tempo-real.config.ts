import 'dotenv/config';

export const tempoRealHabilitado = process.env.SOCKET_IO_HABILITADO !== 'false';
export const canalTempoReal = '/tempo-real';

const origensPadrao = '*';
export const origensTempoReal = (process.env.SOCKET_IO_ORIGENS ?? origensPadrao)
  .split(',').map((origem) => origem.trim()).filter(Boolean);
export const todasOrigensTempoReal = origensTempoReal.includes('*');

/**
 * Aceita qualquer origem quando a configuração é `*` (padrão atual), as
 * origens listadas e também uma requisição same-origin. Requisições sem
 * Origin continuam permitidas porque a autenticação também exige o
 * cookie/JWT da sessão.
 */
export function origemPermitida(origem: string | undefined, host: string | undefined) {
  if (todasOrigensTempoReal) return true;
  if (!origem) return true;
  if (origensTempoReal.includes(origem)) return true;
  if (!host) return false;
  try {
    return new URL(origem).host === host;
  } catch {
    return false;
  }
}

const usarCookieSeguro = process.env.COOKIE_SECURE !== 'false' &&
  (process.env.COOKIE_SECURE === 'true' || process.env.NODE_ENV === 'production');
export const nomeCookieSessao = usarCookieSeguro ? '__Host-boilerplate_session' : 'boilerplate_session';
