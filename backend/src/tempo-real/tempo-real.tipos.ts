import type { Namespace, Socket } from 'socket.io';

type Eventos = Record<string, (...argumentos: unknown[]) => void>;

export type VinculoSessao = {
  sessaoId: string;
  usuarioId: string;
  expiraEm: number;
};

type DadosConexao = { sessao?: VinculoSessao };

export type ConexaoTempoReal = Socket<Eventos, Eventos, Eventos, DadosConexao>;
export type NamespaceTempoReal = Namespace<Eventos, Eventos, Eventos, DadosConexao>;
