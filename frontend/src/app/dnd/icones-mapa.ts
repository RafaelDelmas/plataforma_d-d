import type { IconeMapa } from './dados-ficha';

/** Grupos usados para organizar a paleta do editor de mapas. */
export type GrupoIcone = 'Criaturas' | 'Personagens' | 'Objetos' | 'Cenário' | 'Marcadores';

export const gruposIcones: GrupoIcone[] = ['Criaturas', 'Personagens', 'Objetos', 'Cenário', 'Marcadores'];

export type ItemIconeMapa = {
  chave: IconeMapa;
  rotulo: string;
  glifo: string;
  grupo: GrupoIcone;
};

export const iconesMapa: ItemIconeMapa[] = [
  // Criaturas
  { chave: 'monstro', rotulo: 'Monstro', glifo: '👹', grupo: 'Criaturas' },
  { chave: 'esqueleto', rotulo: 'Esqueleto', glifo: '💀', grupo: 'Criaturas' },
  { chave: 'zumbi', rotulo: 'Zumbi', glifo: '🧟', grupo: 'Criaturas' },
  { chave: 'goblin', rotulo: 'Goblin', glifo: '👺', grupo: 'Criaturas' },
  { chave: 'aranha', rotulo: 'Aranha', glifo: '🕷️', grupo: 'Criaturas' },
  { chave: 'rato', rotulo: 'Rato', glifo: '🐀', grupo: 'Criaturas' },
  { chave: 'morcego', rotulo: 'Morcego', glifo: '🦇', grupo: 'Criaturas' },
  { chave: 'lobo', rotulo: 'Lobo', glifo: '🐺', grupo: 'Criaturas' },
  { chave: 'serpente', rotulo: 'Serpente', glifo: '🐍', grupo: 'Criaturas' },
  { chave: 'dragao', rotulo: 'Dragão', glifo: '🐉', grupo: 'Criaturas' },
  { chave: 'golem', rotulo: 'Golem', glifo: '🗿', grupo: 'Criaturas' },
  { chave: 'fantasma', rotulo: 'Fantasma', glifo: '👻', grupo: 'Criaturas' },
  { chave: 'vampiro', rotulo: 'Vampiro', glifo: '🧛', grupo: 'Criaturas' },
  { chave: 'troll', rotulo: 'Troll', glifo: '🧌', grupo: 'Criaturas' },

  // Personagens
  { chave: 'aliado', rotulo: 'Aliado', glifo: '🧙', grupo: 'Personagens' },
  { chave: 'npc', rotulo: 'NPC', glifo: '🧑', grupo: 'Personagens' },
  { chave: 'nobre', rotulo: 'Nobre', glifo: '🤴', grupo: 'Personagens' },
  { chave: 'crianca', rotulo: 'Criança', glifo: '🧒', grupo: 'Personagens' },

  // Objetos
  { chave: 'bau', rotulo: 'Baú', glifo: '📦', grupo: 'Objetos' },
  { chave: 'chave', rotulo: 'Chave', glifo: '🗝️', grupo: 'Objetos' },
  { chave: 'pocao', rotulo: 'Poção', glifo: '🧪', grupo: 'Objetos' },
  { chave: 'livro', rotulo: 'Livro', glifo: '📖', grupo: 'Objetos' },
  { chave: 'pergaminho', rotulo: 'Pergaminho', glifo: '📜', grupo: 'Objetos' },
  { chave: 'arma', rotulo: 'Arma', glifo: '⚔️', grupo: 'Objetos' },
  { chave: 'escudo', rotulo: 'Escudo', glifo: '🛡️', grupo: 'Objetos' },
  { chave: 'armadilha', rotulo: 'Armadilha', glifo: '⚠️', grupo: 'Objetos' },
  { chave: 'fogueira', rotulo: 'Fogueira', glifo: '🔥', grupo: 'Objetos' },
  { chave: 'cama', rotulo: 'Cama', glifo: '🛏️', grupo: 'Objetos' },
  { chave: 'mesa', rotulo: 'Mesa', glifo: '🍽️', grupo: 'Objetos' },
  { chave: 'barril', rotulo: 'Barril', glifo: '🛢️', grupo: 'Objetos' },

  // Cenário
  { chave: 'porta', rotulo: 'Porta', glifo: '🚪', grupo: 'Cenário' },
  { chave: 'arvore', rotulo: 'Árvore', glifo: '🌲', grupo: 'Cenário' },
  { chave: 'pedra', rotulo: 'Pedra', glifo: '🪨', grupo: 'Cenário' },
  { chave: 'agua', rotulo: 'Água', glifo: '🌊', grupo: 'Cenário' },
  { chave: 'ponte', rotulo: 'Ponte', glifo: '🌉', grupo: 'Cenário' },
  { chave: 'escada', rotulo: 'Escada', glifo: '🪜', grupo: 'Cenário' },
  { chave: 'torre', rotulo: 'Torre', glifo: '🗼', grupo: 'Cenário' },
  { chave: 'tumba', rotulo: 'Tumba', glifo: '⚰️', grupo: 'Cenário' },
  { chave: 'cristal', rotulo: 'Cristal', glifo: '💎', grupo: 'Cenário' },
  { chave: 'altar', rotulo: 'Altar', glifo: '🕯️', grupo: 'Cenário' },
  { chave: 'teia', rotulo: 'Teia', glifo: '🕸️', grupo: 'Cenário' },

  // Marcadores
  { chave: 'marcador', rotulo: 'Marcador', glifo: '📍', grupo: 'Marcadores' },
];

export function glifoDe(icone: IconeMapa | null) {
  if (!icone) return '📍';
  return iconesMapa.find((item) => item.chave === icone)?.glifo ?? '📍';
}

export function rotuloDe(icone: IconeMapa) {
  return iconesMapa.find((item) => item.chave === icone)?.rotulo ?? 'Marcador';
}

export function iconesPorGrupo(grupo: GrupoIcone) {
  return iconesMapa.filter((item) => item.grupo === grupo);
}
