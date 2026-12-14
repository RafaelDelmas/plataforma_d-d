/**
 * Links dinâmicos dos textos das aventuras.
 *
 * Os links internos são gravados como URLs previsíveis (texto, imagem, mapa,
 * NPC, criatura do bestiário e entidade da aventura). O texto visível do link
 * é sempre o nome atual do destino, resolvido no servidor ao abrir o arquivo
 * ou baixar o documento. Renomear um NPC, criatura, entidade, mapa ou arquivo
 * atualiza todos os links sem reescrever o HTML salvo.
 */

export type TipoLinkInterno = 'texto' | 'imagem' | 'mapa' | 'npc' | 'criatura' | 'entidade';
export type TipoLinkAventura = TipoLinkInterno | 'externo';

export type ItemLinkAventura = {
  id: string;
  title: string;
  type: 'text' | 'image';
};

export type MapaLinkAventura = {
  id: string;
  name: string;
};

export type NpcLinkAventura = {
  id: string;
  name: string;
  kind: string;
};

export type CriaturaLinkAventura = {
  /** UUID das criaturas do administrador ou `base:<nome>` das criaturas padrão. */
  id: string;
  name: string;
  category: string;
};

export type EntidadeLinkAventura = {
  id: string;
  name: string;
  category: string;
};

/** Catálogo usado para montar, identificar e resolver os links dinâmicos. */
export type CatalogoLinksAventura = {
  items: ItemLinkAventura[];
  maps: MapaLinkAventura[];
  npcs: NpcLinkAventura[];
  creatures: CriaturaLinkAventura[];
  entities: EntidadeLinkAventura[];
};

export type AlvoLinkAventura = {
  tipo: TipoLinkInterno;
  id: string;
  nome: string;
};

export const rotulosTipoLink: Record<TipoLinkAventura, string> = {
  texto: 'Texto',
  imagem: 'Imagem',
  mapa: 'Mapa',
  npc: 'NPC',
  criatura: 'Criatura',
  entidade: 'Entidade',
  externo: 'Externo',
};

export function catalogoLinksVazio(): CatalogoLinksAventura {
  return { items: [], maps: [], npcs: [], creatures: [], entities: [] };
}

/** Junta as criaturas padrão do bestiário (dados do frontend) às do banco. */
export function juntarCriaturasBase(
  catalogo: Partial<CatalogoLinksAventura> | null | undefined,
  base: readonly { nome: string; categoria: string }[],
): CatalogoLinksAventura {
  // Respostas de versões antigas da API podem não trazer todos os campos.
  const seguro: CatalogoLinksAventura = {
    items: catalogo?.items ?? [],
    maps: catalogo?.maps ?? [],
    npcs: catalogo?.npcs ?? [],
    creatures: catalogo?.creatures ?? [],
    entities: catalogo?.entities ?? [],
  };
  const ids = new Set(seguro.creatures.map((criatura) => criatura.id));
  const criaturasBase = base
    .map((criatura) => ({
      id: `base:${criatura.nome}`,
      name: criatura.nome,
      category: criatura.categoria,
    }))
    .filter((criatura) => !ids.has(criatura.id));
  return { ...seguro, creatures: [...criaturasBase, ...seguro.creatures] };
}

/** URL interna estável usada nos links dinâmicos. */
export function montarHrefLink(aventuraId: string, tipo: TipoLinkInterno, alvo: { id: string }): string {
  switch (tipo) {
    case 'texto':
      return `/dnd/aventuras/${aventuraId}/itens/${alvo.id}?visualizar=1`;
    case 'imagem':
      return `/api/aventuras/${aventuraId}/itens/${alvo.id}/imagem`;
    case 'mapa':
      return `/dnd/aventuras/${aventuraId}/mapas/${alvo.id}`;
    case 'npc':
      return `/dnd/npcs/${alvo.id}`;
    case 'criatura':
      return `/dnd/bestiario?criatura=${encodeURIComponent(alvo.id)}`;
    case 'entidade':
      return `/dnd/aventuras/${aventuraId}/entidades#entidade-${alvo.id}`;
  }
}

function decodificarAtributo(valor: string) {
  return valor
    .replaceAll('&amp;', '&')
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'")
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>');
}

function extrairHref(atributos: string) {
  const resultado = /\bhref\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(atributos);
  if (!resultado) return null;
  const valor = resultado[2] ?? resultado[3] ?? resultado[4] ?? '';
  return decodificarAtributo(valor);
}

/** Descobre o tipo e o alvo de um link interno a partir da URL gravada. */
export function descreverLink(href: string, catalogo: CatalogoLinksAventura): AlvoLinkAventura | null {
  if (!href || !href.startsWith('/')) return null;

  let url: URL;
  try {
    url = new URL(href, 'http://interno.local');
  } catch {
    return null;
  }

  const partes = url.pathname.split('/').filter(Boolean);

  if (partes[0] === 'dnd' && partes[1] === 'aventuras' && partes[3] === 'itens' && partes[4]) {
    const item = catalogo.items.find((candidato) => candidato.id === partes[4]);
    if (!item) return null;
    return {
      tipo: item.type === 'image' ? 'imagem' : 'texto',
      id: item.id,
      nome: item.title,
    };
  }

  if (partes[0] === 'api' && partes[1] === 'aventuras' && partes[3] === 'itens' && partes[4]) {
    const item = catalogo.items.find((candidato) => candidato.id === partes[4]);
    if (!item || item.type !== 'image') return null;
    return { tipo: 'imagem', id: item.id, nome: item.title };
  }

  if (partes[0] === 'dnd' && partes[1] === 'aventuras' && partes[3] === 'mapas' && partes[4]) {
    const mapa = catalogo.maps.find((candidato) => candidato.id === partes[4]);
    if (!mapa) return null;
    return { tipo: 'mapa', id: mapa.id, nome: mapa.name };
  }

  if (partes[0] === 'dnd' && partes[1] === 'npcs' && partes[2]) {
    const npc = catalogo.npcs.find((candidato) => candidato.id === partes[2]);
    if (!npc) return null;
    return { tipo: 'npc', id: npc.id, nome: npc.name };
  }

  if (partes[0] === 'dnd' && partes[1] === 'bestiario') {
    const id = url.searchParams.get('criatura');
    if (!id) return null;
    const criatura = catalogo.creatures.find((candidato) => candidato.id === id);
    if (!criatura) return null;
    return { tipo: 'criatura', id: criatura.id, nome: criatura.name };
  }

  if (partes[0] === 'dnd' && partes[1] === 'aventuras' && partes[3] === 'entidades') {
    const hash = url.hash.replace(/^#/, '');
    if (!hash.startsWith('entidade-')) return null;
    const id = hash.slice('entidade-'.length);
    const entidade = catalogo.entities.find((candidato) => candidato.id === id);
    if (!entidade) return null;
    return { tipo: 'entidade', id: entidade.id, nome: entidade.name };
  }

  return null;
}

export function escaparHtml(valor: string) {
  return valor
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/**
 * Reescreve o texto visível dos links dinâmicos com o nome atual do destino.
 * Links externos, links quebrados e alvos excluídos mantêm o texto salvo.
 */
export function resolverLinksDinamicos(html: string, catalogo: CatalogoLinksAventura) {
  if (!html) return html;
  return html.replace(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi, (original, atributos: string) => {
    const href = extrairHref(atributos);
    if (!href) return original;
    const alvo = descreverLink(href, catalogo);
    if (!alvo) return original;
    return `<a${atributos}>${escaparHtml(alvo.nome)}</a>`;
  });
}

function escaparRegex(valor: string) {
  return valor.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function encontrarFimDaTag(html: string, inicio: number) {
  let aspas: string | null = null;
  for (let indice = inicio + 1; indice < html.length; indice += 1) {
    const caractere = html[indice];
    if (aspas) {
      if (caractere === aspas) aspas = null;
    } else if (caractere === '"' || caractere === "'") {
      aspas = caractere;
    } else if (caractere === '>') {
      return indice;
    }
  }
  return -1;
}

/**
 * Transforma automaticamente em links os nomes de NPCs, criaturas, mapas e
 * entidades da aventura encontrados no texto (ignorando maiúsculas/minúsculas
 * e respeitando limites de palavra). Trechos já dentro de links ou blocos de
 * código são preservados, assim como os nomes mais longos quando um é prefixo
 * de outro.
 */
export function vincularNomesAutomaticamente(
  html: string,
  aventuraId: string,
  catalogo: CatalogoLinksAventura,
  itemAtualId?: string,
): { html: string; total: number } {
  if (!html) return { html, total: 0 };

  const alvos: AlvoLinkAventura[] = [];
  const vistos = new Set<string>();
  function adicionar(tipo: TipoLinkInterno, id: string, nome: string) {
    const limpo = nome.trim();
    if (!limpo) return;
    const chave = limpo.toLocaleLowerCase('pt-BR');
    if (vistos.has(chave)) return;
    vistos.add(chave);
    alvos.push({ tipo, id, nome: limpo });
  }
  // Prioridade em caso de nome repetido entre catálogos: personagem (NPC),
  // criatura, mapa e entidade da aventura.
  for (const npc of catalogo.npcs) adicionar('npc', npc.id, npc.name);
  for (const criatura of catalogo.creatures) adicionar('criatura', criatura.id, criatura.name);
  for (const mapa of catalogo.maps) adicionar('mapa', mapa.id, mapa.name);
  for (const entidade of catalogo.entities) adicionar('entidade', entidade.id, entidade.name);
  // O próprio arquivo não vira link para si mesmo.
  const uteis = alvos.filter((alvo) => !(alvo.tipo === 'texto' && alvo.id === itemAtualId));
  if (uteis.length === 0) return { html, total: 0 };

  const porNome = new Map(
    uteis.map((alvo) => [alvo.nome.toLocaleLowerCase('pt-BR'), alvo] as const),
  );
  const ordenados = [...uteis].sort((a, b) => b.nome.length - a.nome.length);
  let padrao: RegExp;
  try {
    padrao = new RegExp(
      `(?<![\\p{L}\\p{N}])(${ordenados.map((alvo) => escaparRegex(alvo.nome)).join('|')})(?![\\p{L}\\p{N}])`,
      'giu',
    );
  } catch {
    return { html, total: 0 };
  }

  let total = 0;
  let resultado = '';
  let emLink = 0;
  let emCodigo = 0;
  let posicao = 0;

  function processarTexto(texto: string) {
    if (!texto) return;
    if (emLink > 0 || emCodigo > 0) {
      resultado += texto;
      return;
    }
    padrao.lastIndex = 0;
    resultado += texto.replace(padrao, (trecho: string) => {
      const alvo = porNome.get(trecho.toLocaleLowerCase('pt-BR'));
      if (!alvo) return trecho;
      total += 1;
      const href = montarHrefLink(aventuraId, alvo.tipo, alvo);
      return `<a href="${escaparHtml(href)}">${escaparHtml(alvo.nome)}</a>`;
    });
  }

  while (posicao < html.length) {
    const inicioTag = html.indexOf('<', posicao);
    if (inicioTag === -1) {
      processarTexto(html.slice(posicao));
      break;
    }
    if (inicioTag > posicao) processarTexto(html.slice(posicao, inicioTag));
    const fimTag = encontrarFimDaTag(html, inicioTag);
    if (fimTag === -1) {
      resultado += html.slice(inicioTag);
      break;
    }
    const tag = html.slice(inicioTag, fimTag + 1);
    const estrutura = /^<\s*(\/?)\s*([a-zA-Z][a-zA-Z0-9:-]*)/.exec(tag);
    if (estrutura) {
      const fechamento = estrutura[1] === '/';
      const nomeTag = estrutura[2].toLowerCase();
      const autoFechada = /\/\s*>$/.test(tag);
      if (!autoFechada) {
        const delta = fechamento ? -1 : 1;
        if (nomeTag === 'a') emLink = Math.max(0, emLink + delta);
        else if (nomeTag === 'code' || nomeTag === 'pre') emCodigo = Math.max(0, emCodigo + delta);
      }
    }
    resultado += tag;
    posicao = fimTag + 1;
  }

  return { html: resultado, total };
}
