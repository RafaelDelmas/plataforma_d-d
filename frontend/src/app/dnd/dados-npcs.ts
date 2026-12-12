import { calcularDefesas, type ConteudoFicha } from './dados-ficha';

export type TipoNpc = 'npc' | 'aliado' | 'vilao';

export type TipoRelacaoNpc = 'aliado' | 'inimigo';

/** Relação entre a ficha aberta e outra ficha da biblioteca. */
export type RelacaoNpc = {
  id: string;
  kind: TipoRelacaoNpc;
  /** `outgoing`: esta ficha declarou a relação; `incoming`: a outra ficha declarou. */
  direction: 'outgoing' | 'incoming';
  npc: { id: string; name: string; kind: TipoNpc };
};

export type Npc = {
  id: string;
  name: string;
  kind: TipoNpc;
  content: ConteudoFicha;
  adventureCount: number;
  createdAt: string;
  updatedAt: string;
  /** Preenchido no detalhe: aventuras em que a ficha está vinculada. */
  adventures?: { id: string; name: string }[];
  /** Preenchido no detalhe: relações com outras fichas da biblioteca. */
  relations?: RelacaoNpc[];
  /** Preenchido na listagem de uma aventura. */
  linkedAt?: string;
};

export const tiposNpc: { chave: TipoNpc; rotulo: string }[] = [
  { chave: 'npc', rotulo: 'NPC' },
  { chave: 'aliado', rotulo: 'Aliado' },
  { chave: 'vilao', rotulo: 'Vilão' },
];

export const tiposRelacaoNpc: { chave: TipoRelacaoNpc; rotulo: string }[] = [
  { chave: 'aliado', rotulo: 'Aliado de' },
  { chave: 'inimigo', rotulo: 'Inimigo de' },
];

export function rotuloTipoNpc(tipo: TipoNpc) {
  return tiposNpc.find((item) => item.chave === tipo)?.rotulo ?? 'NPC';
}

export function rotuloRelacaoNpc(tipo: TipoRelacaoNpc) {
  return tiposRelacaoNpc.find((item) => item.chave === tipo)?.rotulo ?? 'Relação';
}

/** Dados resumidos usados nos cartões da biblioteca e das aventuras. */
export function resumoNpc(npc: Npc) {
  const conteudo = npc.content;
  const defesas = calcularDefesas(conteudo);
  const identidade = [conteudo.race, conteudo.characterClass, conteudo.background]
    .map((parte) => (parte ?? '').trim())
    .filter(Boolean)
    .join(' · ');

  return {
    identidade,
    nivel: conteudo.level,
    ca: defesas.ac,
    vida: `${conteudo.hitPoints.current}/${conteudo.hitPoints.maximum}`,
  };
}
