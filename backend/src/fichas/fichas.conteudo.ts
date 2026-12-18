import { randomUUID } from 'node:crypto';
import type { ChaveAtributo, ConteudoFicha, ItemInventario } from '../banco/esquema.js';

export const chavesAtributos: ChaveAtributo[] = [
  'strength', 'dexterity', 'constitution', 'intelligence', 'wisdom', 'charisma',
];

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

const tendenciasValidas = new Set<string>(tendencias.map((tendencia) => tendencia.chave));

export const chavesPericias = [
  'acrobatics', 'animalHandling', 'arcana', 'athletics', 'deception', 'stealth',
  'history', 'intimidation', 'investigation', 'medicine', 'nature', 'perception',
  'performance', 'persuasion', 'sleightOfHand', 'religion', 'survival',
] as const;

const periciasValidas = new Set<string>(chavesPericias);
const atributosValidos = new Set<string>(chavesAtributos);

/** Atributo de cada perícia padrão, usado só para converter fichas antigas com grau 0/1/2. */
const atributosPorPericia: Record<string, ChaveAtributo> = {
  acrobatics: 'dexterity',
  animalHandling: 'wisdom',
  arcana: 'intelligence',
  athletics: 'strength',
  deception: 'charisma',
  stealth: 'dexterity',
  history: 'intelligence',
  intimidation: 'charisma',
  investigation: 'intelligence',
  medicine: 'wisdom',
  nature: 'intelligence',
  perception: 'wisdom',
  performance: 'charisma',
  persuasion: 'charisma',
  sleightOfHand: 'dexterity',
  religion: 'intelligence',
  survival: 'wisdom',
};

/** Gera a chave interna de uma perícia criada pelo administrador (ex.: "Pilotagem Mecânica" → "pilotagemmecanica"). */
export function chaveDePericia(nome: string) {
  return nome
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 60);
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
    skills: chavesPericias.map((key) => ({ key, value: 0 })),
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
function listaTalentos(valor: unknown, maximoItens = 20) {
  if (!Array.isArray(valor)) return [];
  const vistos = new Set<string>();
  const resultado: { name: string; description: string }[] = [];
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

/** Normaliza itens do inventário, garantindo ids únicos e limites de texto. */
export function normalizarInventario(bruto: unknown): ItemInventario[] {
  if (!Array.isArray(bruto)) return [];
  const ids = new Set<string>();
  return bruto
    .filter((item) => item && typeof item === 'object')
    .slice(0, 200)
    .map((item) => {
      const parcial = item as Partial<ItemInventario>;
      const nome = texto(parcial.name, '', 120).trim();
      let id = typeof parcial.id === 'string' ? parcial.id.trim() : '';
      if (!id || ids.has(id)) id = randomUUID();
      ids.add(id);
      return {
        id,
        name: nome,
        category: texto(parcial.category, 'outro', 40).trim() || 'outro',
        quantity: Math.min(9999, Math.max(0, Math.trunc(numero(parcial.quantity, 1, 0, 9999)))),
        description: texto(parcial.description, '', 2000),
        damage: texto(parcial.damage, '', 120),
        defense: Math.trunc(numero(parcial.defense, 0, -99, 99)),
        value: texto(parcial.value, '', 80),
        equipped: parcial.equipped === true,
        icon: texto(parcial.icon, '', 12),
      };
    })
    .filter((item) => item.name.length > 0);
}

/** Defesas são valores manuais; fichas antigas com `base` são convertidas uma vez para o total exibido. */
function normalizarDefesas(
  bruto: Partial<Record<string, unknown>> | undefined,
  atributos: Record<ChaveAtributo, number>,
  nivel: number,
) {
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
  const modificador = (chave: ChaveAtributo) => Math.floor((atributos[chave] - 10) / 2);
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
  pericia: { value?: unknown; rank?: unknown },
  chave: string,
  atributos: Record<ChaveAtributo, number>,
  bonusProficiencia: number,
) {
  const valor = Number(pericia.value);
  if (pericia.value !== undefined && pericia.value !== null && Number.isFinite(valor)) {
    return Math.min(Math.max(Math.trunc(valor), -99), 99);
  }
  const grau = Math.min(Math.max(Math.trunc(Number(pericia.rank)) || 0, 0), 2);
  const atributo = atributosPorPericia[chave];
  const modificador = atributo ? Math.floor((atributos[atributo] - 10) / 2) : 0;
  return Math.min(Math.max(modificador + grau * bonusProficiencia, -99), 99);
}

export function normalizarConteudo(bruto: unknown, chavesExtras: string[] = []): ConteudoFicha {
  const base = conteudoPadrao();
  if (!bruto || typeof bruto !== 'object') return base;
  const parcial = bruto as Partial<ConteudoFicha>;
  const atributosBrutos = parcial.attributes;
  const vida = parcial.hitPoints;
  const defesasBrutas = parcial.defenseExtras;
  const validas = chavesExtras.length > 0
    ? new Set<string>([...periciasValidas, ...chavesExtras])
    : periciasValidas;
  const nivel = numero(parcial.level, base.level, 1, 20);
  const atributosNormalizados: Record<ChaveAtributo, number> = {
    strength: numero(atributosBrutos?.strength, 10, 1, 30),
    dexterity: numero(atributosBrutos?.dexterity, 10, 1, 30),
    constitution: numero(atributosBrutos?.constitution, 10, 1, 30),
    intelligence: numero(atributosBrutos?.intelligence, 10, 1, 30),
    wisdom: numero(atributosBrutos?.wisdom, 10, 1, 30),
    charisma: numero(atributosBrutos?.charisma, 10, 1, 30),
  };
  const bonusProficiencia = 2 + Math.floor((nivel - 1) / 4);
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
    alignment: typeof parcial.alignment === 'string' && tendenciasValidas.has(parcial.alignment)
      ? parcial.alignment
      : base.alignment,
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
      ? [...new Set(parcial.savingThrows.filter((chave): chave is ChaveAtributo => atributosValidos.has(String(chave))))]
      : [],
    skills: periciasBrutas
      ? periciasBrutas
          .filter((pericia) => !!pericia && typeof pericia.key === 'string' && validas.has(pericia.key))
          .map((pericia) => ({
            key: pericia.key as string,
            value: valorDePericia(pericia, pericia.key as string, atributosNormalizados, bonusProficiencia),
          }))
          .filter((pericia, indice, lista) => lista.findIndex((outra) => outra.key === pericia.key) === indice)
      : [],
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
