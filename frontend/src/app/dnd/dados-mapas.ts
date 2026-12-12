import type { ElementoMapa } from './dados-ficha';

export type PastaMapa = {
  id: string;
  name: string;
  mapCount: number;
  createdAt: string;
  updatedAt: string;
};

export type ResumoMapaPessoal = {
  id: string;
  name: string;
  folderId: string | null;
  width: number;
  height: number;
  elementCount: number;
  favorite: boolean;
  createdAt: string;
  updatedAt: string;
};

export type MapaPessoal = {
  id: string;
  name: string;
  folderId: string | null;
  width: number;
  height: number;
  arquivo: string;
  tamanho: number;
  versao: number;
  favorite: boolean;
  chao: Record<string, string>;
  elements: ElementoMapa[];
  createdAt: string;
  updatedAt: string;
};

/** Pasta de mapas de uma aventura (mesmo formato da pasta pessoal). */
export type PastaMapaAventura = PastaMapa;

export type ResumoMapaAventura = {
  id: string;
  name: string;
  folderId: string | null;
  width: number;
  height: number;
  elementCount: number;
  createdAt: string;
  updatedAt: string;
};

export type MapaAventura = {
  id: string;
  name: string;
  folderId: string | null;
  width: number;
  height: number;
  versao: number;
  chao: Record<string, string>;
  elements: ElementoMapa[];
  createdAt: string;
  updatedAt: string;
};
