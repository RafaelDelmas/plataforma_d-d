import { calcularDefesas, type ConteudoFicha } from './dados-ficha';

export type TipoNpc = 'npc' | 'aliado';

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
  /** Preenchido na listagem de uma aventura. */
  linkedAt?: string;
};

export const tiposNpc: { chave: TipoNpc; rotulo: string }[] = [
  { chave: 'npc', rotulo: 'NPC' },
  { chave: 'aliado', rotulo: 'Aliado' },
];

export function rotuloTipoNpc(tipo: TipoNpc) {
  return tiposNpc.find((item) => item.chave === tipo)?.rotulo ?? 'NPC';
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
