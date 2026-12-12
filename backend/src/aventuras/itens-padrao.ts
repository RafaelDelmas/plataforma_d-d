/**
 * Itens que toda aventura recebe ao ser criada. O mestre pode editar, excluir e
 * criar novos itens; esta lista é só o ponto de partida para o catálogo e para
 * o loot dos mapas. As categorias seguem as sugestões da interface.
 */
export type ItemPadraoCatalogo = {
  nome: string;
  categoria: string;
  descricao: string;
  dano: string;
  defesa: number;
  valor: string;
  icone: string;
};

export const ITENS_CATALOGO_PADRAO: ItemPadraoCatalogo[] = [
  // Armas
  {
    nome: 'Espada longa',
    categoria: 'arma',
    descricao: 'Lâmina versátil de uma mão; pode ser empunhada com as duas mãos.',
    dano: '1d8 cortante',
    defesa: 0,
    valor: '15 po',
    icone: '⚔️',
  },
  {
    nome: 'Adaga',
    categoria: 'arma',
    descricao: 'Arma leve e discreta, fácil de esconder.',
    dano: '1d4 perfurante',
    defesa: 0,
    valor: '2 po',
    icone: '🗡️',
  },
  {
    nome: 'Arco curto',
    categoria: 'arma',
    descricao: 'Arco simples para caça e combate à distância.',
    dano: '1d6 perfurante',
    defesa: 0,
    valor: '25 po',
    icone: '🏹',
  },
  {
    nome: 'Machado de batalha',
    categoria: 'arma',
    descricao: 'Machado pesado de duas mãos.',
    dano: '1d10 cortante',
    defesa: 0,
    valor: '10 po',
    icone: '🪓',
  },
  {
    nome: 'Cajado',
    categoria: 'arma',
    descricao: 'Cajado de madeira usado por conjuradores e viajantes.',
    dano: '1d6 contundente',
    defesa: 0,
    valor: '1 po',
    icone: '🪄',
  },

  // Armaduras e escudos
  {
    nome: 'Armadura de couro',
    categoria: 'armadura',
    descricao: 'Proteção leve e flexível.',
    dano: '',
    defesa: 2,
    valor: '10 po',
    icone: '🧥',
  },
  {
    nome: 'Cota de malha',
    categoria: 'armadura',
    descricao: 'Malha de anéis que cobre o tronco e os braços.',
    dano: '',
    defesa: 4,
    valor: '75 po',
    icone: '🥋',
  },
  {
    nome: 'Armadura de placas',
    categoria: 'armadura',
    descricao: 'Placas de metal completas, pesadas e muito protetoras.',
    dano: '',
    defesa: 6,
    valor: '750 po',
    icone: '🛡️',
  },
  {
    nome: 'Escudo',
    categoria: 'escudo',
    descricao: 'Escudo redondo de madeira reforçada com metal.',
    dano: '',
    defesa: 2,
    valor: '10 po',
    icone: '🛡️',
  },

  // Poções e consumíveis
  {
    nome: 'Poção de cura',
    categoria: 'pocao',
    descricao: 'Recupera 2d4+2 pontos de vida ao ser bebida.',
    dano: '',
    defesa: 0,
    valor: '50 po',
    icone: '🧪',
  },
  {
    nome: 'Antídoto',
    categoria: 'pocao',
    descricao: 'Concede vantagem contra veneno por uma hora.',
    dano: '',
    defesa: 0,
    valor: '50 po',
    icone: '💚',
  },
  {
    nome: 'Poção de força',
    categoria: 'pocao',
    descricao: 'Aumenta temporariamente a força de quem bebe.',
    dano: '',
    defesa: 0,
    valor: '75 po',
    icone: '💪',
  },

  // Equipamento de aventura
  {
    nome: 'Corda de cânhamo (15 m)',
    categoria: 'equipamento',
    descricao: 'Corda resistente para escaladas e amarras.',
    dano: '',
    defesa: 0,
    valor: '1 po',
    icone: '🪢',
  },
  {
    nome: 'Tocha',
    categoria: 'equipamento',
    descricao: 'Ilumina uma área próxima por cerca de uma hora.',
    dano: '',
    defesa: 0,
    valor: '1 pa',
    icone: '🔥',
  },
  {
    nome: 'Lanterna coberta',
    categoria: 'equipamento',
    descricao: 'Luz controlável que pode ser coberta sem apagar.',
    dano: '',
    defesa: 0,
    valor: '5 po',
    icone: '🏮',
  },
  {
    nome: 'Kit de aventureiro',
    categoria: 'equipamento',
    descricao: 'Mochila, saco de dormir, rações, cantil e utensílios básicos.',
    dano: '',
    defesa: 0,
    valor: '10 po',
    icone: '🎒',
  },
  {
    nome: 'Rações (5 dias)',
    categoria: 'equipamento',
    descricao: 'Comida seca para longas viagens.',
    dano: '',
    defesa: 0,
    valor: '5 pa',
    icone: '🍖',
  },

  // Tesouro e moedas
  {
    nome: 'Peças de ouro',
    categoria: 'moeda',
    descricao: 'Moeda corrente usada em compras e recompensas.',
    dano: '',
    defesa: 0,
    valor: '1 po cada',
    icone: '🪙',
  },
  {
    nome: 'Gema preciosa',
    categoria: 'tesouro',
    descricao: 'Pedra lapidada de valor variável.',
    dano: '',
    defesa: 0,
    valor: '100 po',
    icone: '💎',
  },
  {
    nome: 'Anel de prata',
    categoria: 'tesouro',
    descricao: 'Joia elegante, fácil de negociar.',
    dano: '',
    defesa: 0,
    valor: '25 po',
    icone: '💍',
  },
  {
    nome: 'Pergaminho em branco',
    categoria: 'outro',
    descricao: 'Papel preparado para mapas, notas ou magias.',
    dano: '',
    defesa: 0,
    valor: '1 po',
    icone: '📜',
  },
];
