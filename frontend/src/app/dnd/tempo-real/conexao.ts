'use client';

import { useEffect, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import type { CronometroSessao, ImagemSessao, IniciativaMesa, MapaCombate, MapaXp, Mensagem, ProjecaoSessao, Rolagem } from '../dados-ficha';
import type { ItemInventario } from '../dados-itens';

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

/**
 * Conecta ao namespace /tempo-real do NestJS usando o cookie de sessão.
 * A URL usa o mesmo hostname da página e a porta padrão do backend (3001);
 * defina NEXT_PUBLIC_SOCKET_URL para sobrescrever.
 */
export function useSocketMesa() {
  const [socket, setSocket] = useState<Socket | null>(null);

  useEffect(() => {
    const protocolo = window.location.protocol === 'https:' ? 'https:' : 'http:';
    const base = process.env.NEXT_PUBLIC_SOCKET_URL ?? `${protocolo}//${window.location.hostname}:3001`;
    const conexao = io(`${base}/tempo-real`, { withCredentials: true });
    setSocket(conexao);
    return () => {
      conexao.disconnect();
    };
  }, []);

  return socket;
}
