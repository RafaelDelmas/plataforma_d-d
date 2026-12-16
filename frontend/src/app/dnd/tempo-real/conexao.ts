'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { io, type Socket } from 'socket.io-client';
import type { BatalhaSessao, CronometroSessao, ImagemSessao, MapaCombate, ProjecaoSessao, Rolagem } from '../dados-ficha';
import type { ItemInventario } from '../dados-itens';
import { useUrlTempoReal } from './provedor-tempo-real';

export type EventoVida = {
  sessaoId: string;
  usuarioId: string;
  nome: string;
  current: number;
  maximum: number;
  por: string;
};

export type EventoCondicaoAdicionada = {
  sessaoId: string;
  condicao: { id: string; usuarioId: string; text: string; createdAt: string; createdBy: string };
};

export type EventoCondicaoRemovida = {
  sessaoId: string;
  condicaoId: string;
  usuarioId: string;
};

export type EventoRolagem = {
  sessaoId: string;
  roll: Rolagem;
};

export type EventoNotas = {
  sessaoId: string;
  notes: string;
};

export type EventoCombate = {
  sessaoId: string;
  map: MapaCombate;
};

export type EventoBatalha = {
  sessaoId: string;
  battle: BatalhaSessao;
};

export type EventoCronometro = {
  sessaoId: string;
  timer: CronometroSessao | null;
};

export type EventoGaleria = {
  sessaoId: string;
  images: ImagemSessao[];
};

export type EventoProjecao = {
  sessaoId: string;
  projection: ProjecaoSessao | null;
};

export type EventoDescanso = {
  sessaoId: string;
  por: string;
  restaurados?: number;
};

export type EventoInventario = {
  sessaoId: string;
  usuarioId: string;
  nome: string;
  inventory: ItemInventario[];
  por: string;
};

export type CategoriaEdicaoFicha =
  | 'vida'
  | 'inventario'
  | 'moedas'
  | 'poder'
  | 'anotacoes'
  | 'ficha';

export type EventoFichaEditada = {
  sessaoId: string;
  usuarioId: string;
  nome: string;
  categoria: CategoriaEdicaoFicha;
  titulo: string;
  alteracoes: string[];
  pendente: boolean;
  criadoEm: string;
  por: string;
};

export type EstadoConexaoTempoReal = 'conectando' | 'conectado' | 'desconectado' | 'erro';

export type StatusTempoReal = {
  estado: EstadoConexaoTempoReal;
  detalhe?: string;
};

let conexaoCompartilhada: Socket | null = null;
let assinantes = 0;
let statusAtual: StatusTempoReal = { estado: 'desconectado' };
const ouvintesStatus = new Set<(status: StatusTempoReal) => void>();
const ouvintesConexao = new Set<() => void>();

function atualizarStatus(status: StatusTempoReal) {
  statusAtual = status;
  ouvintesStatus.forEach((ouvinte) => ouvinte(status));
}

function notificarConexao() {
  ouvintesConexao.forEach((ouvinte) => ouvinte());
}

function assinarStatus(ouvinte: () => void) {
  ouvintesStatus.add(ouvinte);
  return () => { ouvintesStatus.delete(ouvinte); };
}

function assinarConexao(ouvinte: () => void) {
  ouvintesConexao.add(ouvinte);
  return () => { ouvintesConexao.delete(ouvinte); };
}

function calcularUrl(urlConfigurada?: string) {
  const configurada = urlConfigurada?.trim();
  if (configurada) return configurada.replace(/\/$/, '');

  const protocolo = window.location.protocol === 'https:' ? 'https:' : 'http:';
  const { hostname, origin } = window.location;
  const hostLocal = ['localhost', '127.0.0.1', '::1', '[::1]'].includes(hostname);
  return hostLocal ? `${protocolo}//${hostname}:3001` : origin;
}

let tokenCache: { token: string; expiraEm: number } | null = null;
let buscaToken: Promise<string> | null = null;

async function obterTokenSocket() {
  if (tokenCache && tokenCache.expiraEm > Date.now() + 5000) return tokenCache.token;
  if (buscaToken) return buscaToken;

  buscaToken = (async () => {
    const resposta = await fetch('/api/tempo-real/token', { method: 'POST', cache: 'no-store' });
    if (!resposta.ok) throw new Error(`Token de tempo real indisponível (${resposta.status}).`);
    const dados = await resposta.json() as { token?: string; expiresIn?: number };
    if (!dados.token) throw new Error('Token de tempo real ausente.');
    tokenCache = {
      token: dados.token,
      expiraEm: Date.now() + (dados.expiresIn ?? 60) * 1000,
    };
    return dados.token;
  })();

  try {
    return await buscaToken;
  } finally {
    buscaToken = null;
  }
}

function conexaoDireta(urlConfigurada?: string) {
  if (urlConfigurada?.trim()) return true;
  return ['localhost', '127.0.0.1', '::1', '[::1]'].includes(window.location.hostname);
}

function obterSocket(url: string, usarWebSocket: boolean) {
  if (conexaoCompartilhada) return conexaoCompartilhada;

  const conexao = io(url, {
    path: '/socket.io',
    withCredentials: true,
    autoConnect: false,
    // No proxy interno do Next só o polling funciona; numa conexão direta
    // com o backend o cliente também tenta subir para WebSocket.
    transports: usarWebSocket ? ['polling', 'websocket'] : ['polling'],
    // O token é obtido a cada tentativa de conexão/reconexão. Sem ele,
    // o cookie da sessão ainda funciona em same-origin.
    auth: (concluir) => {
      void obterTokenSocket().then(
        (token) => concluir({ token }),
        () => concluir({}),
      );
    },
  });

  conexao.on('connect', () => atualizarStatus({ estado: 'conectado' }));
  conexao.on('disconnect', (motivo) => atualizarStatus({ estado: 'desconectado', detalhe: motivo }));
  conexao.on('connect_error', (erro) => atualizarStatus({ estado: 'erro', detalhe: erro.message }));

  conexaoCompartilhada = conexao;
  notificarConexao();
  return conexao;
}

/**
 * Conecta ao namespace /tempo-real do backend. O navegador pede um token curto
 * ao servidor da aplicação (que tem o cookie HttpOnly) e o envia no handshake, então
 * a conexão funciona mesmo quando a API está em outro domínio.
 * Uma única conexão é compartilhada por todos os painéis da página.
 */
export function useSocketMesa() {
  const urlConfigurada = useUrlTempoReal();
  const socket = useSyncExternalStore(assinarConexao, () => conexaoCompartilhada, () => null);

  useEffect(() => {
    assinantes += 1;
    atualizarStatus({ estado: 'conectando' });
    const conexao = obterSocket(calcularUrl(urlConfigurada), conexaoDireta(urlConfigurada));
    if (!conexao.connected) conexao.connect();

    return () => {
      assinantes -= 1;
      if (assinantes <= 0) {
        assinantes = 0;
        conexaoCompartilhada?.disconnect();
        conexaoCompartilhada = null;
        atualizarStatus({ estado: 'desconectado' });
        notificarConexao();
      }
    };
  }, [urlConfigurada]);

  return socket;
}

export function useStatusTempoReal() {
  return useSyncExternalStore(assinarStatus, () => statusAtual, () => statusAtual);
}
