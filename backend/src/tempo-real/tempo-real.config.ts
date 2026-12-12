import 'dotenv/config';

export const tempoRealHabilitado = process.env.SOCKET_IO_HABILITADO === 'true';
export const canalTempoReal = '/tempo-real';

const origensPadrao = 'http://localhost:3000,http://127.0.0.1:3000';
export const origensTempoReal = (process.env.SOCKET_IO_ORIGENS ?? origensPadrao)
  .split(',').map((origem) => origem.trim()).filter(Boolean);

const usarCookieSeguro = process.env.COOKIE_SECURE !== 'false' &&
  (process.env.COOKIE_SECURE === 'true' || process.env.NODE_ENV === 'production');
export const nomeCookieSessao = usarCookieSeguro ? '__Host-boilerplate_session' : 'boilerplate_session';
