import { normalizarInventario, type ItemInventario } from './dados-itens';

export type ChaveAtributo = 'strength' | 'dexterity' | 'constitution' | 'intelligence' | 'wisdom' | 'charisma';

export type TalentoFicha = {
  name: string;
  description: string;
};

export type ConteudoFicha = {
  characterName: string;
  race: string;
  characterClass: string;
  background: string;
  /** Chave de `tendencias`; string vazia quando não definida. */
  alignment: string;
  level: number;
  attributes: Record<ChaveAtributo, number>;
  hitPoints: { current: number; maximum: number };
  /** Valores manuais das defesas (CA, Fortitude, Reflexos e Vontade), sem cálculo automático. */
  defenseExtras: { ac: number; fortitude: number; reflex: number; will: number };
  initiative: number;
  speed: number;
  savingThrows: ChaveAtributo[];
  skills: { key: string; value: number }[];
  powers: {
    name: string;
    description: string;
    level: number | null;
    /** Texto livre que descreve o limite (ex.: "1/dia"). */
    uses: string;
    /** Usos por descanso; null quando o poder não tem limite controlado. */
    usesMax: number | null;
    /** Usos restantes; o descanso do mestre restaura para `usesMax`. */
    usesLeft: number | null;
  }[];
  /** Ações de vilões/NPCs: ataques, reações, ações lendárias etc. */
  actions: { name: string; description: string }[];
  /** Arquétipos, estilos de luta e vantagens/benefícios anotados pelo jogador (nome + descrição). */
  archetypes: TalentoFicha[];
  fightingStyles: TalentoFicha[];
  advantages: TalentoFicha[];
  languages: string[];
  /** Armas, armaduras, poções e itens quaisquer do personagem. */
  inventory: ItemInventario[];
  /** Moedas do personagem: apenas peças de ouro e prata. */
  coins: Moedas;
  history: string;
  notes: string;
};

export type Moedas = { gold: number; silver: number };

export type ResumoFicha = {
  userId: string;
  name: string;
  email: string;
  role: 'admin' | 'user';
  hasSheet: boolean;
  pending: boolean;
  updatedAt: string | null;
};

export type FichaDeUsuario = {
  user: { id: string; name: string; email: string; role: 'admin' | 'user' };
  content: ConteudoFicha;
  updatedAt: string | null;
  editable: boolean;
  liveSession: { id: string; name: string; adventureId: string | null } | null;
  pendingContent: ConteudoFicha | null;
  pendingAt: string | null;
};

export type Condicao = { id: string; text: string; createdAt: string; createdBy: string };

export type LinhaMesa = {
  userId: string;
  name: string;
  current: number;
  maximum: number;
  conditions: Condicao[];
};

/** Estado do cronômetro da sessão; o total é calculado no cliente. */
export type CronometroSessao = {
  startedAt: string | null;
  runningSince: string | null;
  accumulatedMs: number;
  endedAt: string | null;
};

export type ModoRolagem = 'normal' | 'advantage' | 'disadvantage';

export type Rolagem = {
  id: string;
  userId: string;
  name: string;
  faces: number;
  modifier: number;
  mode: ModoRolagem;
  result: number;
  total: number;
  createdAt: string;
};

export type Mensagem = {
  id: string;
  userId: string;
  name: string;
  text: string;
  createdAt: string;
};

/** Imagem do mural da sessão (mapa, retrato, pista ou handout). */
export type ImagemSessao = {
  id: string;
  name: string;
  caption: string;
  mime: string;
  size: number;
  createdAt: string;
};

/** Imagem que o mestre está exibindo no telão da mesa. */
export type ProjecaoSessao = {
  imageId: string;
  name: string;
  caption: string;
  startedAt: string;
};

export type IconeMapa =
  | 'monstro'
  | 'aliado'
  | 'bau'
  | 'porta'
  | 'armadilha'
  | 'marcador'
  | 'esqueleto'
  | 'zumbi'
  | 'goblin'
  | 'aranha'
  | 'rato'
  | 'morcego'
  | 'lobo'
  | 'serpente'
  | 'dragao'
  | 'golem'
  | 'fantasma'
  | 'vampiro'
  | 'troll'
  | 'npc'
  | 'nobre'
  | 'crianca'
  | 'chave'
  | 'pocao'
  | 'livro'
  | 'pergaminho'
  | 'arma'
  | 'escudo'
  | 'fogueira'
  | 'cama'
  | 'mesa'
  | 'barril'
  | 'arvore'
  | 'pedra'
  | 'agua'
  | 'ponte'
  | 'escada'
  | 'torre'
  | 'tumba'
  | 'cristal'
  | 'altar'
  | 'teia';

export type TipoElementoMapa = 'sprite' | 'titulo';

/** Vínculo do elemento com uma criatura do bestiário ou uma entidade da aventura. */
export type ReferenciaElemento = {
  tipo: 'criatura' | 'entidade' | 'npc';
  /** Id no banco ou `base:<nome>` para as criaturas nativas do bestiário. */
  id: string;
  nome: string;
};

/** Direcionamento do elemento para outro mapa (abre em outra janela). */
export type DestinoElemento = {
  mapaId: string;
  nome: string;
};

/** Direcionamento do elemento para um texto da aventura (abre em outra aba). */
export type TextoElemento = {
  itemId: string;
  nome: string;
};

/** Item de loot preso a um elemento do mapa (baú, criatura, sala...). */
export type ItemLootMapa = {
  /** Id no catálogo da aventura; null em mapas pessoais ou itens manuais. */
  itemId: string | null;
  nome: string;
  quantidade: number;
  descricao: string;
};

export type ElementoMapa = {
  id: string;
  name: string;
  tipo?: TipoElementoMapa;
  icon: IconeMapa | null;
  cor?: string | null;
  titulo?: string | null;
  /** Tamanho da fonte do título em pixels de mundo. */
  fonte?: number | null;
  /** Sprite personalizado (id em /api/sprites). */
  spriteId?: string | null;
  column: number;
  row: number;
  hpCurrent: number | null;
  hpMax: number | null;
  loot: string | null;
  lootItems?: ItemLootMapa[];
  attacks: string | null;
  notes: string | null;
  referencia?: ReferenciaElemento | null;
  destino?: DestinoElemento | null;
  texto?: TextoElemento | null;
};

/** Imagem personalizada enviada pelo usuário para usar como sprite no mapa. */
export type SpritePersonalizado = {
  id: string;
  name: string;
  mime: string;
  size: number;
  createdAt: string;
};

export type TipoTokenCombate = 'jogador' | 'inimigo' | 'aliado';

/** Token do cenário da sessão: jogador, inimigo ou aliado posicionado pelo mestre. */
export type TokenCombate = {
  id: string;
  name: string;
  kind: TipoTokenCombate;
  column: number;
  row: number;
  usuarioId?: string | null;
};

/** Título/texto posicionado no cenário da sessão. */
export type TituloCenario = {
  id: string;
  text: string;
  column: number;
  row: number;
  color?: string | null;
  fonte?: number | null;
};

export type MapaCombate = {
  width: number;
  height: number;
  tokens: TokenCombate[];
  /** Cores de chão por célula (`coluna:linha` → `#rrggbb`). */
  chao?: Record<string, string>;
  /** Títulos/textos posicionados sobre o cenário. */
  titulos?: TituloCenario[];
};

/** Combatente do modo de batalha: criatura/aliado com PV atual e total. */
export type CombatenteBatalha = {
  id: string;
  name: string;
  current: number;
  maximum: number;
};

export type BatalhaSessao = {
  combatants: CombatenteBatalha[];
};

export const atributos: { chave: ChaveAtributo; sigla: string; nome: string }[] = [
  { chave: 'strength', sigla: 'FOR', nome: 'Força' },
  { chave: 'dexterity', sigla: 'DES', nome: 'Destreza' },
  { chave: 'constitution', sigla: 'CON', nome: 'Constituição' },
  { chave: 'intelligence', sigla: 'INT', nome: 'Inteligência' },
  { chave: 'wisdom', sigla: 'SAB', nome: 'Sabedoria' },
  { chave: 'charisma', sigla: 'CAR', nome: 'Carisma' },
];

export type Pericia = { chave: string; nome: string; atributo: ChaveAtributo };

/** Tendências de D&D: a chave fica em inglês no JSON, o rótulo é exibido na ficha. */
export const tendencias = [
  { chave: 'lawful-good', rotulo: 'Leal e Bom' },
  { chave: 'neutral-good', rotulo: 'Neutro e Bom' },
  { chave: 'chaotic-good', rotulo: 'Caótico e Bom' },
  { chave: 'lawful-neutral', rotulo: 'Leal e Neutro' },
  { chave: 'neutral', rotulo: 'Neutro' },
  { chave: 'chaotic-neutral', rotulo: 'Caótico e Neutro' },
  { chave: 'lawful-evil', rotulo: 'Leal e Mau' },
  { chave: 'neutral-evil', rotulo: 'Neutro e Mau' },
  { chave: 'chaotic-evil', rotulo: 'Caótico e Mau' },
] as const;

export function rotuloTendencia(chave: string) {
  return tendencias.find((tendencia) => tendencia.chave === chave)?.rotulo ?? '';
}

export const pericias: Pericia[] = [
  { chave: 'acrobatics', nome: 'Acrobacia', atributo: 'dexterity' },
  { chave: 'animalHandling', nome: 'Cuidado com Animais', atributo: 'wisdom' },
  { chave: 'arcana', nome: 'Arcanismo', atributo: 'intelligence' },
  { chave: 'athletics', nome: 'Atlética', atributo: 'strength' },
  { chave: 'deception', nome: 'Enganação', atributo: 'charisma' },
  { chave: 'stealth', nome: 'Furtividade', atributo: 'dexterity' },
  { chave: 'history', nome: 'História', atributo: 'intelligence' },
  { chave: 'intimidation', nome: 'Intimidação', atributo: 'charisma' },
  { chave: 'investigation', nome: 'Investigação', atributo: 'intelligence' },
  { chave: 'medicine', nome: 'Medicina', atributo: 'wisdom' },
  { chave: 'nature', nome: 'Natureza', atributo: 'intelligence' },
  { chave: 'perception', nome: 'Percepção', atributo: 'wisdom' },
  { chave: 'performance', nome: 'Performance', atributo: 'charisma' },
  { chave: 'persuasion', nome: 'Persuasão', atributo: 'charisma' },
  { chave: 'sleightOfHand', nome: 'Prestidigitação', atributo: 'dexterity' },
  { chave: 'religion', nome: 'Religião', atributo: 'intelligence' },
  { chave: 'survival', nome: 'Sobrevivência', atributo: 'wisdom' },
];

export function siglaAtributo(chave: ChaveAtributo) {
  return atributos.find((atributo) => atributo.chave === chave)?.sigla ?? '';
}

export function modificadorAtributo(valor: number) {
  return Math.floor((valor - 10) / 2);
}

export function bonusProficiencia(nivel: number) {
  const nivelSeguro = Math.min(Math.max(Math.trunc(nivel) || 1, 1), 20);
  return 2 + Math.floor((nivelSeguro - 1) / 4);
}

export function formatarBonus(valor: number) {
  return valor >= 0 ? `+${valor}` : `${valor}`;
}

export function valorPericia(conteudo: ConteudoFicha, chave: string) {
  return conteudo.skills.find((pericia) => pericia.key === chave)?.value ?? 0;
}

export function bonusSalvaguarda(conteudo: ConteudoFicha, chave: ChaveAtributo) {
  const proficiente = conteudo.savingThrows.includes(chave);
  return modificadorAtributo(conteudo.attributes[chave]) + (proficiente ? bonusProficiencia(conteudo.level) : 0);
}

export type ChaveDefesa = 'ac' | 'fortitude' | 'reflex' | 'will';

/** Defesas preenchidas manualmente na ficha; não há cálculo automático. */
export const defesas: {
  chave: ChaveDefesa;
  nome: string;
  sigla: string;
}[] = [
  { chave: 'ac', nome: 'Classe de Armadura', sigla: 'CA' },
  { chave: 'fortitude', nome: 'Fortitude', sigla: 'FORT' },
  { chave: 'reflex', nome: 'Reflexos', sigla: 'REF' },
  { chave: 'will', nome: 'Vontade', sigla: 'VON' },
];

/** Devolve os valores de defesa preenchidos na ficha, sem cálculo. */
export function calcularDefesas(conteudo: ConteudoFicha) {
  return {
    ac: conteudo.defenseExtras?.ac ?? 0,
    fortitude: conteudo.defenseExtras?.fortitude ?? 0,
    reflex: conteudo.defenseExtras?.reflex ?? 0,
    will: conteudo.defenseExtras?.will ?? 0,
  };
}

export function porcentagemVida(conteudo: ConteudoFicha) {
  const { current, maximum } = conteudo.hitPoints;
  if (maximum <= 0) return 0;
  return Math.min(100, Math.max(0, (current / maximum) * 100));
}

export function paraInteiro(valor: string, minimo: number, maximo: number, padrao: number) {
  const convertido = Number.parseInt(valor, 10);
  if (Number.isNaN(convertido)) return padrao;
  return Math.min(Math.max(convertido, minimo), maximo);
}

export function conteudoPadrao(): ConteudoFicha {
  return {
    characterName: '',
    race: '',
    characterClass: '',
    background: '',
    alignment: '',
    level: 1,
    attributes: { strength: 10, dexterity: 10, constitution: 10, intelligence: 10, wisdom: 10, charisma: 10 },
    hitPoints: { current: 0, maximum: 0 },
    defenseExtras: { ac: 0, fortitude: 0, reflex: 0, will: 0 },
    initiative: 0,
    speed: 30,
    savingThrows: [],
    skills: pericias.map((pericia) => ({ key: pericia.chave, value: 0 })),
    powers: [],
    actions: [],
    archetypes: [],
    fightingStyles: [],
    advantages: [],
    languages: [],
    inventory: [],
    coins: { gold: 0, silver: 0 },
    history: '',
    notes: '',
  };
}

/** Normaliza os usos controlados de um poder (máximo e restantes). */
export function normalizarUsosPoder(poder: { usesMax?: unknown; usesLeft?: unknown }) {
  const brutoMax = poder.usesMax === null || poder.usesMax === undefined || poder.usesMax === ''
    ? NaN
    : Number(poder.usesMax);
  const usesMax = Number.isFinite(brutoMax) && brutoMax >= 1 ? Math.min(Math.trunc(brutoMax), 99) : null;
  if (usesMax === null) return { usesMax: null, usesLeft: null };
  const brutoLeft = poder.usesLeft === null || poder.usesLeft === undefined || poder.usesLeft === ''
    ? NaN
    : Number(poder.usesLeft);
  const usesLeft = Number.isFinite(brutoLeft) ? Math.min(Math.max(Math.trunc(brutoLeft), 0), usesMax) : usesMax;
  return { usesMax, usesLeft };
}

function texto(valor: unknown, padrao: string, maximo: number) {
  return typeof valor === 'string' ? valor.slice(0, maximo) : padrao;
}

/** Lista de ações de NPC/vilão (nome + descrição), com limites e sem entradas vazias. */
function normalizarAcoes(bruto: unknown) {
  if (!Array.isArray(bruto)) return [];
  return bruto
    .filter((item) => item && typeof item === 'object')
    .slice(0, 50)
    .map((item) => {
      const acao = item as { name?: unknown; description?: unknown };
      return {
        name: texto(acao.name, '', 120),
        description: texto(acao.description, '', 2000),
      };
    })
    .filter((acao) => acao.name.trim().length > 0 || acao.description.trim().length > 0);
}

/** Arquétipos, estilos de luta e vantagens: nome + descrição opcional, sem repetições. */
function listaTalentos(valor: unknown, maximoItens = 20): TalentoFicha[] {
  if (!Array.isArray(valor)) return [];
  const vistos = new Set<string>();
  const resultado: TalentoFicha[] = [];
  for (const item of valor) {
    let nome = '';
    let descricao = '';
    if (typeof item === 'string') {
      nome = item.trim().slice(0, 120);
    } else if (item && typeof item === 'object') {
      const objeto = item as { name?: unknown; description?: unknown };
      nome = typeof objeto.name === 'string' ? objeto.name.trim().slice(0, 120) : '';
      descricao = typeof objeto.description === 'string' ? objeto.description.trim().slice(0, 2000) : '';
    }
    if (!nome) continue;
    const chave = `${nome}\u0000${descricao}`;
    if (vistos.has(chave)) continue;
    vistos.add(chave);
    resultado.push({ name: nome, description: descricao });
    if (resultado.length >= maximoItens) break;
  }
  return resultado;
}

function numero(valor: unknown, padrao: number, minimo: number, maximo: number) {
  const convertido = Number(valor);
  return Number.isFinite(convertido) ? Math.min(Math.max(convertido, minimo), maximo) : padrao;
}

/** Defesas são valores manuais; fichas antigas com `base` são convertidas uma vez para o total exibido. */
function normalizarDefesas(
  bruto: Partial<Record<string, unknown>> | undefined,
  atributos: Record<ChaveAtributo, number>,
  nivel: number,
): ConteudoFicha['defenseExtras'] {
  const valores = bruto && typeof bruto === 'object' ? bruto : {};
  const legado = Object.prototype.hasOwnProperty.call(valores, 'base');
  const ler = (chave: string) => numero(valores[chave], 0, -99, 999);
  if (!legado) {
    return {
      ac: ler('ac'),
      fortitude: ler('fortitude'),
      reflex: ler('reflex'),
      will: ler('will'),
    };
  }
  const base = numero(valores.base, 0, -99, 999);
  const modificador = (chave: ChaveAtributo) => modificadorAtributo(atributos[chave]);
  const metadeNivel = Math.floor(nivel / 2);
  const total = (par: [ChaveAtributo, ChaveAtributo], extra: string) => Math.min(
    Math.max(base + Math.max(modificador(par[0]), modificador(par[1])) + metadeNivel + ler(extra), -99),
    999,
  );
  return {
    ac: total(['dexterity', 'intelligence'], 'ac'),
    fortitude: total(['strength', 'constitution'], 'fortitude'),
    reflex: total(['dexterity', 'intelligence'], 'reflex'),
    will: total(['wisdom', 'charisma'], 'will'),
  };
}

/** Fichas antigas guardavam o grau de proficiência (0/1/2); converte para o valor numérico da perícia. */
function valorDePericia(
  encontrada: { value?: unknown; rank?: unknown } | undefined,
  pericia: Pericia,
  atributos: Record<ChaveAtributo, number>,
  bonusProficiencia: number,
) {
  if (!encontrada) return 0;
  const valor = Number(encontrada.value);
  if (encontrada.value !== undefined && encontrada.value !== null && Number.isFinite(valor)) {
    return Math.min(Math.max(Math.trunc(valor), -99), 99);
  }
  const grau = Math.min(Math.max(Math.trunc(Number(encontrada.rank)) || 0, 0), 2);
  const modificador = modificadorAtributo(atributos[pericia.atributo]);
  return Math.min(Math.max(modificador + grau * bonusProficiencia, -99), 99);
}

export function normalizarConteudo(bruto: unknown, periciasExtras: Pericia[] = []): ConteudoFicha {
  const base = conteudoPadrao();
  if (!bruto || typeof bruto !== 'object') return base;
  const parcial = bruto as Partial<ConteudoFicha>;
  const atributosBrutos = parcial.attributes;
  const vida = parcial.hitPoints;
  const defesasBrutas = parcial.defenseExtras as Partial<Record<string, unknown>> | undefined;
  const listaPericias = periciasExtras.length > 0 ? [...pericias, ...periciasExtras] : pericias;
  const nivel = numero(parcial.level, base.level, 1, 20);
  const atributosNormalizados: Record<ChaveAtributo, number> = {
    strength: numero(atributosBrutos?.strength, 10, 1, 30),
    dexterity: numero(atributosBrutos?.dexterity, 10, 1, 30),
    constitution: numero(atributosBrutos?.constitution, 10, 1, 30),
    intelligence: numero(atributosBrutos?.intelligence, 10, 1, 30),
    wisdom: numero(atributosBrutos?.wisdom, 10, 1, 30),
    charisma: numero(atributosBrutos?.charisma, 10, 1, 30),
  };
  const proficiencia = bonusProficiencia(nivel);
  const periciasBrutas = Array.isArray(parcial.skills)
    ? (parcial.skills as unknown as { key?: unknown; value?: unknown; rank?: unknown }[])
    : null;
  const poderesBrutos = parcial.powers as unknown;
  const listaPoderes: { name?: unknown; description?: unknown; level?: unknown; uses?: unknown; usesMax?: unknown; usesLeft?: unknown }[] = Array.isArray(poderesBrutos)
    ? poderesBrutos
    : typeof poderesBrutos === 'string' && poderesBrutos.trim()
      ? [{ name: 'Poderes e traços', description: poderesBrutos, level: null }]
      : [];
  const moedasBrutas = parcial.coins;

  return {
    characterName: texto(parcial.characterName, base.characterName, 120),
    race: texto(parcial.race, base.race, 60),
    characterClass: texto(parcial.characterClass, base.characterClass, 60),
    background: texto(parcial.background, base.background, 60),
    alignment: tendencias.some((tendencia) => tendencia.chave === parcial.alignment) ? parcial.alignment! : base.alignment,
    level: nivel,
    attributes: atributosNormalizados,
    hitPoints: {
      current: numero(vida?.current, 0, 0, 999),
      maximum: numero(vida?.maximum, 0, 0, 999),
    },
    defenseExtras: normalizarDefesas(defesasBrutas, atributosNormalizados, nivel),
    initiative: numero(parcial.initiative, 0, -10, 30),
    speed: numero(parcial.speed, 30, 0, 120),
    savingThrows: Array.isArray(parcial.savingThrows)
      ? [...new Set(parcial.savingThrows.filter((chave): chave is ChaveAtributo =>
          atributos.some((atributo) => atributo.chave === chave)))]
      : [],
    skills: periciasBrutas
      ? listaPericias.map((pericia) => {
          const encontrada = periciasBrutas.find((outra) => outra?.key === pericia.chave);
          return {
            key: pericia.chave,
            value: valorDePericia(encontrada, pericia, atributosNormalizados, proficiencia),
          };
        })
      : base.skills,
    powers: listaPoderes
      .filter((poder) => !!poder && typeof poder === 'object')
      .slice(0, 200)
      .map((poder) => {
        const nivelPoder = Number(poder.level);
        return {
          name: texto(poder.name, '', 120),
          description: texto(poder.description, '', 4000),
          level:
            poder.level === null || poder.level === undefined || poder.level === '' || !Number.isFinite(nivelPoder)
              ? null
              : Math.min(Math.max(Math.trunc(nivelPoder), 0), 30),
          uses: texto(poder.uses, '', 120),
          ...normalizarUsosPoder(poder),
        };
      })
      .filter((poder) => poder.name.trim().length > 0 || poder.description.trim().length > 0),
    actions: normalizarAcoes(parcial.actions),
    archetypes: listaTalentos(parcial.archetypes),
    fightingStyles: listaTalentos(parcial.fightingStyles),
    advantages: listaTalentos(parcial.advantages),
    languages: Array.isArray(parcial.languages)
      ? [...new Set(
          parcial.languages
            .filter((idioma): idioma is string => typeof idioma === 'string')
            .map((idioma) => idioma.trim().slice(0, 60))
            .filter((idioma) => idioma.length > 0),
        )].slice(0, 20)
      : [],
    inventory: normalizarInventario(parcial.inventory),
    coins: {
      gold: Math.trunc(numero(moedasBrutas?.gold, 0, 0, 99_999_999)),
      silver: Math.trunc(numero(moedasBrutas?.silver, 0, 0, 99_999_999)),
    },
    history: texto(parcial.history, '', 8000),
    notes: texto(parcial.notes, base.notes, 4000),
  };
}
