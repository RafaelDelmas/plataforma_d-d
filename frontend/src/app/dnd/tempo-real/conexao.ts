'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { io, type Socket } from 'socket.io-client';
import type { CronometroSessao, ImagemSessao, IniciativaMesa, MapaCombate, MapaXp, Mensagem, ProjecaoSessao, Rolagem } from '../dados-ficha';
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

export type EventoIniciativa = {
  sessaoId: string;
  initiative: IniciativaMesa;
};

export type EventoRolagem = {
  sessaoId: string;
  roll: Rolagem;
};

export type EventoNotas = {
  sessaoId: string;
  notes: string;
};

export type EventoXp = {
  sessaoId: string;
  xp: MapaXp | null;
};

export type EventoMensagem = {
  sessaoId: string;
  message: Mensagem;
};

export type EventoCombate = {
  sessaoId: string;
  map: MapaCombate;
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

export type EventoInventario = {
  sessaoId: string;
  usuarioId: string;
  nome: string;
  inventory: ItemInventario[];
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

function obterSocket(url: string) {
  if (conexaoCompartilhada) return conexaoCompartilhada;

  const conexao = io(url, {
    path: '/socket.io',
    withCredentials: true,
    autoConnect: false,
    transports: ['websocket', 'polling'],
  });

  conexao.on('connect', () => atualizarStatus({ estado: 'conectado' }));
  conexao.on('disconnect', (motivo) => atualizarStatus({ estado: 'desconectado', detalhe: motivo }));
  conexao.on('connect_error', (erro) => atualizarStatus({ estado: 'erro', detalhe: erro.message }));

  conexaoCompartilhada = conexao;
  notificarConexao();
  return conexao;
}

/**
 * Conecta ao namespace /tempo-real do NestJS usando o cookie de sessão.
 * Uma única conexão é compartilhada por todos os painéis da página.
 * A URL vem do provedor (SOCKET_URL no servidor), de NEXT_PUBLIC_SOCKET_URL
 * ou, por padrão, do mesmo host do backend de desenvolvimento (porta 3001).
 */
export function useSocketMesa() {
  const urlConfigurada = useUrlTempoReal();
  const socket = useSyncExternalStore(assinarConexao, () => conexaoCompartilhada, () => null);

  useEffect(() => {
    const conexao = obterSocket(calcularUrl(urlConfigurada));
    assinantes += 1;
    if (!conexao.connected) {
      atualizarStatus({ estado: 'conectando' });
      conexao.connect();
    }

    return () => {
      assinantes -= 1;
      if (assinantes <= 0) {
        assinantes = 0;
        conexao.disconnect();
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
