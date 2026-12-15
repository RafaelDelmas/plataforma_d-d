import type {
  DestinoElemento,
  ElementoMapa,
  IconeMapa,
  ItemLootMapa,
  ReferenciaElemento,
  TextoElemento,
  TipoElementoMapa,
} from '../../dados-ficha';
import { iconesMapa } from '../../icones-mapa';
import { LIMITE_COORDENADA } from './geradores-mapa';
import { juntarValorChao, separarValorChao } from './texturas-chao';

const ICONES = new Set<string>(iconesMapa.map((item) => item.chave));
const COR_VALIDA = /^#[0-9a-fA-F]{6}$/;
const CHAVE_CELULA = /^-?\d+:-?\d+$/;
const UUID_VALIDO = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const LIMITE_ELEMENTOS = 200;
const LIMITE_CELULAS_CHAO = 50_000;

export type MapaParaExportar = {
  nome: string;
  chao: Record<string, string>;
  elementos: ElementoMapa[];
};

export type ConteudoMapaImportado = {
  chao: Record<string, string>;
  elementos: ElementoMapa[];
};

function objeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

function texto(valor: unknown, maximo: number) {
  return typeof valor === 'string' ? valor.trim().slice(0, maximo) : '';
}

function inteiro(valor: unknown): number | null {
  return typeof valor === 'number' && Number.isInteger(valor) ? valor : null;
}

function limitar(valor: number, minimo: number, maximo: number) {
  return Math.min(maximo, Math.max(minimo, valor));
}

function corValida(valor: unknown): valor is string {
  return typeof valor === 'string' && COR_VALIDA.test(valor);
}

function uuidValido(valor: unknown): valor is string {
  return typeof valor === 'string' && UUID_VALIDO.test(valor);
}

/** Nome de arquivo amigável para o download do JSON. */
export function nomeArquivoMapa(nome: string) {
  const base = nome
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9-_ ]/g, ' ')
    .trim()
    .replace(/\s+/g, '-')
    .toLowerCase();
  return `${base || 'mapa'}.json`;
}

/** Serializa o estado atual do editor no mesmo formato gravado pelo backend. */
export function exportarMapaJson(mapa: MapaParaExportar) {
  return JSON.stringify(
    {
      versao: 2,
      nome: mapa.nome,
      exportadoEm: new Date().toISOString(),
      chao: mapa.chao,
      elements: mapa.elementos,
    },
    null,
    2,
  );
}

function normalizarChao(bruto: unknown): Record<string, string> {
  if (bruto === undefined || bruto === null) return {};
  if (!objeto(bruto)) {
    throw new Error('O campo "chao" precisa ser um objeto de células para cores.');
  }
  const chao: Record<string, string> = {};
  let total = 0;
  for (const [chave, valor] of Object.entries(bruto)) {
    if (!CHAVE_CELULA.test(chave)) {
      throw new Error(`Célula de chão inválida: "${chave}". Use o formato "coluna:linha".`);
    }
    const [coluna, linha] = chave.split(':').map(Number);
    if (
      !Number.isInteger(coluna) ||
      !Number.isInteger(linha) ||
      Math.abs(coluna) > LIMITE_COORDENADA ||
      Math.abs(linha) > LIMITE_COORDENADA
    ) {
      throw new Error(
        `Célula de chão fora do limite -${LIMITE_COORDENADA}..${LIMITE_COORDENADA}: "${chave}".`,
      );
    }
    if (typeof valor !== 'string') {
      throw new Error(`Cor inválida na célula "${chave}": use o formato "#rrggbb".`);
    }
    const { cor, textura } = separarValorChao(valor);
    if (!corValida(cor)) {
      throw new Error(`Cor inválida na célula "${chave}": use o formato "#rrggbb".`);
    }
    chao[chave] = juntarValorChao(cor.toLowerCase(), textura);
    total += 1;
    if (total > LIMITE_CELULAS_CHAO) {
      throw new Error(`O mapa tem células de chão demais (limite de ${LIMITE_CELULAS_CHAO}).`);
    }
  }
  return chao;
}

function normalizarReferencia(bruto: unknown): ReferenciaElemento | null {
  if (!objeto(bruto)) return null;
  const tipo = bruto.tipo === 'criatura' || bruto.tipo === 'entidade' || bruto.tipo === 'npc'
    ? bruto.tipo
    : null;
  const id = texto(bruto.id, 140);
  const nome = texto(bruto.nome, 120);
  if (!tipo || !id || !nome) return null;
  return { tipo, id, nome };
}

function normalizarDestino(bruto: unknown): DestinoElemento | null {
  if (!objeto(bruto) || !uuidValido(bruto.mapaId)) return null;
  const nome = texto(bruto.nome, 120);
  if (!nome) return null;
  return { mapaId: bruto.mapaId, nome };
}

function normalizarTexto(bruto: unknown): TextoElemento | null {
  if (!objeto(bruto) || !uuidValido(bruto.itemId)) return null;
  const nome = texto(bruto.nome, 120);
  if (!nome) return null;
  return { itemId: bruto.itemId, nome };
}

function normalizarLoot(bruto: unknown): ItemLootMapa[] {
  if (!Array.isArray(bruto)) return [];
  return bruto
    .filter(objeto)
    .slice(0, 50)
    .map((item) => ({
      itemId: uuidValido(item.itemId) ? item.itemId : null,
      nome: texto(item.nome, 120),
      quantidade: limitar(inteiro(item.quantidade) ?? 1, 1, 999),
      descricao: texto(item.descricao, 300),
    }))
    .filter((item) => item.nome.length > 0);
}

function normalizarElemento(
  bruto: unknown,
  indice: number,
  ids: Set<string>,
  celulas: Set<string>,
): ElementoMapa {
  if (!objeto(bruto)) {
    throw new Error(`Elemento ${indice + 1} inválido.`);
  }
  const column = inteiro(bruto.column);
  const row = inteiro(bruto.row);
  if (
    column === null ||
    row === null ||
    Math.abs(column) > LIMITE_COORDENADA ||
    Math.abs(row) > LIMITE_COORDENADA
  ) {
    throw new Error(
      `Elemento ${indice + 1}: coluna/linha precisam ser inteiros de -${LIMITE_COORDENADA} a ${LIMITE_COORDENADA}.`,
    );
  }
  const celula = `${column}:${row}`;
  if (celulas.has(celula)) {
    throw new Error(`Elemento ${indice + 1}: já existe outro elemento na célula ${column},${row}.`);
  }
  celulas.add(celula);

  const tipo: TipoElementoMapa =
    bruto.tipo === 'titulo' || bruto.tipo === 'sprite'
      ? bruto.tipo
      : texto(bruto.titulo, 80)
        ? 'titulo'
        : 'sprite';
  const nome =
    texto(bruto.name, 80) || texto(bruto.titulo, 80) || (tipo === 'titulo' ? 'Título' : 'Elemento');

  const idBruto = typeof bruto.id === 'string' ? bruto.id : '';
  const id = uuidValido(idBruto) && !ids.has(idBruto) ? idBruto : crypto.randomUUID();
  ids.add(id);

  const spriteId = tipo === 'sprite' && uuidValido(bruto.spriteId) ? bruto.spriteId : null;
  const iconeBruto =
    typeof bruto.icon === 'string' && ICONES.has(bruto.icon) ? (bruto.icon as IconeMapa) : null;
  const icon = tipo === 'sprite' ? (iconeBruto ?? (spriteId ? null : 'marcador')) : null;

  const hpMaxBruto = tipo === 'sprite' ? inteiro(bruto.hpMax) : null;
  const hpCurrentBruto = tipo === 'sprite' ? inteiro(bruto.hpCurrent) : null;
  const hpMax = hpMaxBruto === null ? null : limitar(hpMaxBruto, 0, 9999);
  let hpCurrent = hpCurrentBruto === null ? null : limitar(hpCurrentBruto, 0, 9999);
  if (hpCurrent !== null && hpMax !== null && hpCurrent > hpMax) hpCurrent = hpMax;

  const titulo = tipo === 'titulo' ? texto(bruto.titulo, 80) || nome : null;
  const fonte = tipo === 'titulo' ? limitar(inteiro(bruto.fonte) ?? 18, 6, 128) : null;
  const cor = tipo === 'titulo' ? (corValida(bruto.cor) ? bruto.cor.toLowerCase() : '#e8b955') : null;

  return {
    id,
    name: nome,
    tipo,
    icon,
    spriteId,
    cor,
    titulo,
    fonte,
    column,
    row,
    hpCurrent,
    hpMax,
    loot: tipo === 'sprite' ? texto(bruto.loot, 2000) || null : null,
    lootItems: tipo === 'sprite' ? normalizarLoot(bruto.lootItems) : [],
    attacks: tipo === 'sprite' ? texto(bruto.attacks, 2000) || null : null,
    notes: texto(bruto.notes, 2000) || null,
    referencia: normalizarReferencia(bruto.referencia),
    destino: normalizarDestino(bruto.destino),
    texto: normalizarTexto(bruto.texto),
  };
}

/** Lê e valida um JSON exportado pelo editor, devolvendo o conteúdo pronto para carregar. */
export function lerMapaJson(textoJson: string): ConteudoMapaImportado {
  let bruto: unknown;
  try {
    bruto = JSON.parse(textoJson);
  } catch {
    throw new Error('O arquivo não é um JSON válido.');
  }
  if (!objeto(bruto)) {
    throw new Error('O JSON do mapa precisa ser um objeto.');
  }
  if (bruto.chao === undefined && bruto.elements === undefined && bruto.elementos === undefined) {
    throw new Error(
      'O JSON não contém "chao" nem "elements". Exporte o mapa por este editor para obter o formato certo.',
    );
  }

  const chao = normalizarChao(bruto.chao);
  const elementosBruto = bruto.elements ?? bruto.elementos ?? [];
  if (!Array.isArray(elementosBruto)) {
    throw new Error('O campo "elements" precisa ser uma lista de elementos.');
  }
  if (elementosBruto.length > LIMITE_ELEMENTOS) {
    throw new Error(
      `O arquivo tem ${elementosBruto.length} elementos; o limite do mapa é ${LIMITE_ELEMENTOS}.`,
    );
  }

  const ids = new Set<string>();
  const celulas = new Set<string>();
  const elementos = elementosBruto.map((item, indice) =>
    normalizarElemento(item, indice, ids, celulas),
  );
  return { chao, elementos };
}
