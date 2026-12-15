import ExcelJS from 'exceljs';
import JSZip from 'jszip';
import type { ConteudoFicha } from '../banco/esquema.js';

/** Criaturas padrão do bestiário (as mesmas do frontend), incluídas no Excel. */
const CRIATURAS_BASE = [
  { nome: 'Goblin', categoria: 'Humanoides', cr: 0.25, ca: 15, hp: '7 (2d6)', ataque: 'Cimitarra +4 (1d6+2)', nota: 'Ataca em bando e foge quando a coisa aperta.' },
  { nome: 'Kóbold', categoria: 'Humanoides', cr: 0.25, ca: 12, hp: '5 (2d6−2)', ataque: 'Dardo +4 (1d4+2)', nota: 'Mestre em armadilhas e matilhas de cães.' },
  { nome: 'Bandido', categoria: 'Humanoides', cr: 0.25, ca: 12, hp: '11 (2d8+2)', ataque: 'Cimitarra +3 (1d6+1)', nota: 'Cobra pedágio e prefere alvos sozinhos.' },
  { nome: 'Cultista', categoria: 'Humanoides', cr: 0.25, ca: 12, hp: '9 (2d8)', ataque: 'Adaga +3 (1d4+1)', nota: 'Invoca seu deus quando tudo dá errado.' },
  { nome: 'Zumbi', categoria: 'Mortos-vivos', cr: 0.25, ca: 8, hp: '22 (3d8+9)', ataque: 'Soco +3 (1d6+1)', nota: 'Só cai quando chega a 0 de vida.' },
  { nome: 'Esqueleto', categoria: 'Mortos-vivos', cr: 0.25, ca: 13, hp: '13 (2d8+4)', ataque: 'Cimitarra +4 (1d6+2)', nota: 'Vulnerável a dano contundente.' },
  { nome: 'Lobo', categoria: 'Bestias', cr: 0.25, ca: 13, hp: '11 (2d8+2)', ataque: 'Mordida +4 (2d4+2)', nota: 'Ganha vantagem com um aliado por perto.' },
  { nome: 'Morcego Gigante', categoria: 'Bestias', cr: 0.25, ca: 13, hp: '22 (4d8+4)', ataque: 'Mordida +4 (1d6+2)', nota: 'Enxerga no escuro e localiza presas por som.' },
  { nome: 'Homen-Lagarto', categoria: 'Humanoides', cr: 0.5, ca: 15, hp: '27 (5d8+5)', ataque: 'Machadinha +5 (1d6+3)', nota: 'Se ferido, escapa para a fenda e se cura.' },
  { nome: 'Aranha Gigante', categoria: 'Bestias', cr: 1, ca: 14, hp: '26 (4d10+4)', ataque: 'Picada +5 (1d8+3)', nota: 'Teia derruba quem falhar no teste de Força.' },
  { nome: 'Bugbear', categoria: 'Humanoides', cr: 1, ca: 16, hp: '27 (5d8+5)', ataque: 'Clava grande +4 (2d8+2)', nota: 'Emboscada dá dano extra no primeiro golpe.' },
  { nome: 'Espectro', categoria: 'Mortos-vivos', cr: 1, ca: 13, hp: '45 (10d8)', ataque: 'Toque +5 (3d6+3)', nota: 'Atravessa paredes e causa dano necrótico.' },
  { nome: 'Ogro', categoria: 'Monstros', cr: 2, ca: 11, hp: '59 (7d10+21)', ataque: 'Machado gigante +6 (2d12+4)', nota: 'Força bruta; pouco uso de tática.' },
  { nome: 'Grifo', categoria: 'Bestias', cr: 2, ca: 12, hp: '59 (9d10+9)', ataque: 'Pico +7 (2d6+4)', nota: 'Voador: prefere atacar do alto.' },
  { nome: 'Centauro', categoria: 'Bestias', cr: 2, ca: 12, hp: '45 (6d10+12)', ataque: 'Lança +5 (1d8+3)', nota: 'Golpe de carga com o couro.' },
  { nome: 'Basilisco', categoria: 'Monstros', cr: 3, ca: 15, hp: '52 (7d10+14)', ataque: 'Mordida +5 (2d8+3)', nota: 'Olhar petrifica; tapa na cara ajuda a desviar.' },
  { nome: 'Dragão Jovem Vermelho', categoria: 'Dragões', cr: 4, ca: 18, hp: '178 (17d12+68)', ataque: 'Garra +7 (2d6+4)', nota: 'Jovem e cobiçoso: tesouro antes de tudo.' },
  { nome: 'Fantasma', categoria: 'Mortos-vivos', cr: 4, ca: 15, hp: '110 (20d8+20)', ataque: 'Toque +7 (4d6+4)', nota: 'Envelhece quem falhar no teste de Resistência.' },
  { nome: 'Troll', categoria: 'Monstros', cr: 5, ca: 15, hp: '95 (10d10+40)', ataque: 'Mão agarra +7 (2d6+4)', nota: 'Regenera a cada turno; fogo segura a cura.' },
  { nome: 'Elementar do Fogo', categoria: 'Elementais', cr: 5, ca: 13, hp: '102 (12d8+48)', ataque: 'Golpe +6 (2d8+4)', nota: 'Deixa o chão pegando fogo ao redor.' },
  { nome: 'Elementar da Água', categoria: 'Elementais', cr: 5, ca: 15, hp: '114 (12d8+48)', ataque: 'Golpe +6 (2d8+4)', nota: 'Agarra e arrasta quem está na correnteza.' },
  { nome: 'Golem de Pedra', categoria: 'Monstros', cr: 9, ca: 17, hp: '178 (19d12+76)', ataque: 'Pancada +8 (3d8+5)', nota: 'Imune a magias; obedece ao criador.' },
  { nome: 'Hidra', categoria: 'Monstros', cr: 8, ca: 17, hp: '172 (15d12+75)', ataque: 'Mordidas +11 (5d10+5)', nota: 'Cabeças cortadas voltam; fogo segura.' },
  { nome: 'Vampiro', categoria: 'Mortos-vivos', cr: 13, ca: 16, hp: '144 (17d8+68)', ataque: 'Mordida +9 (1d6+5)', nota: 'Muito perigoso à noite; recua da luz do sol.' },
  { nome: 'Dragão Verde Adulto', categoria: 'Dragões', cr: 15, ca: 19, hp: '207 (18d12+90)', ataque: 'Garra +11 (2d6+5)', nota: 'Veneno em leque e preferência por emboscadas.' },
];

export type TextoExportacao = {
  id: string;
  title: string;
  folderId: string | null;
  content: string | null;
  updatedAt: Date | string | null;
  /** Preenchido durante a montagem do ZIP. */
  arquivoZip?: string | null;
};

export type MapaExportacao = {
  id: string;
  name: string;
  folderId: string | null;
  width: number;
  height: number;
  elementCount: number;
  updatedAt: Date | string | null;
  json: string;
  /** Preenchido durante a montagem do ZIP. */
  arquivoZip?: string | null;
};

export type NpcExportacao = {
  id: string;
  name: string;
  kind: string;
  content: ConteudoFicha;
};

export type CriaturaExportacao = {
  name: string;
  category: string;
  cr: number;
  ca: number;
  hp: string;
  attack: string;
  note: string;
};

export type EntidadeExportacao = {
  id?: string;
  name: string;
  category: string;
  cr: number | null;
  ca: number | null;
  hp: string | null;
  attacks: string[];
  note: string;
};

export type ItemCatalogoExportacao = {
  id?: string;
  name: string;
  category: string;
  description: string;
  damage: string;
  defense: number;
  value: string;
  icon: string;
};

export type ImagemExportacao = {
  id: string;
  title: string;
  mime: string;
  data: Buffer;
};

export type DadosExportacaoAventura = {
  aventura: { id: string; name: string; createdAt: Date | string; updatedAt: Date | string };
  pastasTexto: { id: string; name: string }[];
  textos: TextoExportacao[];
  pastasMapa: { id: string; name: string }[];
  mapas: MapaExportacao[];
  npcs: NpcExportacao[];
  criaturas: CriaturaExportacao[];
  entidades: EntidadeExportacao[];
  catalogo: ItemCatalogoExportacao[];
  imagens: ImagemExportacao[];
};

const LIMITE_CELULA = 32000;

function texto(valor: unknown, padrao = '') {
  if (valor === null || valor === undefined) return padrao;
  return String(valor);
}

function limitar(valor: unknown, limite = LIMITE_CELULA) {
  const bruto = texto(valor);
  return bruto.length > limite ? `${bruto.slice(0, limite - 1)}…` : bruto;
}

function slug(valor: string, padrao: string) {
  const base = valor
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 70);
  return base || padrao;
}

function nomeUnico(base: string, extensao: string, usados: Set<string>) {
  let nome = `${base}.${extensao}`;
  let indice = 2;
  while (usados.has(nome.toLowerCase())) {
    nome = `${base}-${indice}.${extensao}`;
    indice += 1;
  }
  usados.add(nome.toLowerCase());
  return nome;
}

function formatarData(valor: Date | string | null | undefined) {
  if (!valor) return '';
  const data = valor instanceof Date ? valor : new Date(valor);
  if (Number.isNaN(data.getTime())) return '';
  return data.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}

function escaparHtml(valor: string) {
  return valor
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function documentoHtml(titulo: string, conteudo: string) {
  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escaparHtml(titulo)}</title>
<style>
  :root { color-scheme: light; }
  body {
    max-width: 46rem;
    margin: 2.5rem auto;
    padding: 0 1.25rem;
    font-family: ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', sans-serif;
    color: #24202e;
    line-height: 1.7;
  }
  h1 {
    margin: 0 0 1.5rem;
    padding-bottom: .6rem;
    border-bottom: 2px solid #e8b955;
    font-family: Georgia, 'Times New Roman', serif;
    font-size: 1.9rem;
    line-height: 1.25;
  }
  h2, h3, h4 { margin: 1.6rem 0 .6rem; font-family: Georgia, 'Times New Roman', serif; line-height: 1.3; }
  p { margin: .75rem 0; }
  a { color: #7a4bd6; }
  img, video { max-width: 100%; height: auto; border-radius: 8px; }
  blockquote { margin: 1rem 0; padding: .4rem 1rem; border-left: 3px solid #e8b955; color: #5a5266; }
  pre { padding: .85rem 1rem; border-radius: 8px; background: #f4f1f8; overflow-x: auto; }
  table { border-collapse: collapse; width: 100%; }
  th, td { border: 1px solid #ddd6e6; padding: .45rem .6rem; text-align: left; }
  hr { border: 0; border-top: 1px solid #e3dfea; margin: 1.6rem 0; }
  @media print { body { margin: 0; } }
</style>
</head>
<body>
<h1>${escaparHtml(titulo)}</h1>
${conteudo}
</body>
</html>
`;
}

function modificador(valor: number) {
  return Math.floor((valor - 10) / 2);
}

function numero(valor: unknown, padrao: number) {
  const convertido = typeof valor === 'number' ? valor : Number(valor);
  return Number.isFinite(convertido) ? convertido : padrao;
}

function defensasDoNpc(conteudo: ConteudoFicha) {
  const atributos = conteudo.attributes ?? {} as Partial<Record<string, number>>;
  const forca = numero(atributos.strength, 10);
  const destreza = numero(atributos.dexterity, 10);
  const constituicao = numero(atributos.constitution, 10);
  const inteligencia = numero(atributos.intelligence, 10);
  const sabedoria = numero(atributos.wisdom, 10);
  const carisma = numero(atributos.charisma, 10);
  const nivel = numero(conteudo.level, 1);
  const extras = conteudo.defenseExtras ?? {} as Partial<Record<string, number>>;
  const base = numero(extras.base, 10);
  const metadeNivel = Math.floor(nivel / 2);
  return {
    forca, destreza, constituicao, inteligencia, sabedoria, carisma,
    ac: base + Math.max(modificador(destreza), modificador(inteligencia)) + metadeNivel + numero(extras.ac, 0),
    fortitude: base + Math.max(modificador(forca), modificador(constituicao)) + metadeNivel + numero(extras.fortitude, 0),
    reflex: base + Math.max(modificador(destreza), modificador(inteligencia)) + metadeNivel + numero(extras.reflex, 0),
    will: base + Math.max(modificador(sabedoria), modificador(carisma)) + metadeNivel + numero(extras.will, 0),
  };
}

function resumirPoderes(conteudo: ConteudoFicha) {
  return (conteudo.powers ?? []).map((poder) => {
    const partes = [poder.name];
    const detalhes: string[] = [];
    if (poder.level !== null && poder.level !== undefined) detalhes.push(`Nv ${poder.level}`);
    if (poder.uses) detalhes.push(poder.uses);
    if (poder.usesMax !== null && poder.usesMax !== undefined) {
      detalhes.push(`${poder.usesLeft ?? poder.usesMax}/${poder.usesMax} usos`);
    }
    if (detalhes.length > 0) partes.push(`(${detalhes.join(', ')})`);
    const descricao = poder.description?.trim();
    return `${partes.join(' ')}${descricao ? `: ${descricao}` : ''}`;
  }).join('\n');
}

function resumirAcoes(conteudo: ConteudoFicha) {
  return (conteudo.actions ?? []).map((acao) =>
    `${acao.name}${acao.description?.trim() ? `: ${acao.description.trim()}` : ''}`,
  ).join('\n');
}

function resumirEquipamentos(conteudo: ConteudoFicha, apenasEquipados: boolean) {
  const equipamentos = (conteudo.inventory ?? []).filter((item) =>
    item.category === 'arma' || item.category === 'armadura' || item.category === 'escudo',
  );
  const lista = apenasEquipados ? equipamentos : equipamentos.filter((item) => !item.equipped);
  return lista.map((item) => {
    const extras: string[] = [];
    if (item.equipped) extras.push('equipado');
    if (item.damage) extras.push(`dano ${item.damage}`);
    if (item.defense) extras.push(`defesa ${item.defense}`);
    if (item.quantity > 1) extras.push(`x${item.quantity}`);
    return `${item.name}${extras.length ? ` (${extras.join(', ')})` : ''}`;
  }).join('\n');
}

function resumirInventario(conteudo: ConteudoFicha) {
  return (conteudo.inventory ?? [])
    .filter((item) => item.category !== 'arma' && item.category !== 'armadura' && item.category !== 'escudo')
    .map((item) => {
      const extras: string[] = [];
      if (item.category) extras.push(item.category);
      if (item.quantity > 1) extras.push(`x${item.quantity}`);
      if (item.value) extras.push(item.value);
      return `${item.name}${extras.length ? ` (${extras.join(', ')})` : ''}`;
    })
    .join('\n');
}

type Linha = Record<string, string | number>;

async function adicionarPlanilha(
  workbook: ExcelJS.Workbook,
  nome: string,
  colunas: { header: string; key: string; width?: number }[],
  linhas: Linha[],
) {
  const planilha = workbook.addWorksheet(nome);
  planilha.columns = colunas.map((coluna) => ({
    header: coluna.header,
    key: coluna.key,
    width: coluna.width ?? 24,
  }));
  for (const linha of linhas) {
    planilha.addRow(Object.fromEntries(
      Object.entries(linha).map(([chave, valor]) => [
        chave,
        typeof valor === 'string' ? limitar(valor) : valor,
      ]),
    ));
  }
  const cabecalho = planilha.getRow(1);
  cabecalho.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  cabecalho.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF3B2F5E' } };
  cabecalho.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };
  planilha.views = [{ state: 'frozen', ySplit: 1 }];
  if (colunas.length > 0) {
    const ultimaColuna = planilha.getColumn(colunas.length).letter;
    planilha.autoFilter = { from: 'A1', to: `${ultimaColuna}1` };
  }
  planilha.eachRow((linha, indice) => {
    if (indice === 1) return;
    linha.alignment = { vertical: 'top', wrapText: true };
  });
  return planilha;
}

async function montarExcel(dados: DadosExportacaoAventura, arquivosImagens: string[]) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'PLATAFORMA JOGOS';
  workbook.created = new Date();
  workbook.title = `Aventura - ${dados.aventura.name}`;

  const rotulosTipoNpc: Record<string, string> = { npc: 'NPC', aliado: 'Aliado', vilao: 'Vilão' };
  const idsPastasTexto = new Map(dados.pastasTexto.map((pasta) => [pasta.id, pasta.name]));
  const idsPastasMapa = new Map(dados.pastasMapa.map((pasta) => [pasta.id, pasta.name]));

  await adicionarPlanilha(workbook, 'Resumo', [
    { header: 'Campo', key: 'campo', width: 32 },
    { header: 'Valor', key: 'valor', width: 70 },
  ], [
    { campo: 'Aventura', valor: dados.aventura.name },
    { campo: 'Exportada em', valor: formatarData(new Date()) },
    { campo: 'Criada em', valor: formatarData(dados.aventura.createdAt) },
    { campo: 'Atualizada em', valor: formatarData(dados.aventura.updatedAt) },
    { campo: 'Textos (HTML)', valor: dados.textos.length },
    { campo: 'Mapas (JSON)', valor: dados.mapas.length },
    { campo: 'Imagens', valor: dados.imagens.length },
    { campo: 'NPCs, aliados e vilões vinculados', valor: dados.npcs.length },
    { campo: 'Criaturas do bestiário (padrão + personalizadas)', valor: dados.criaturas.length },
    { campo: 'Entidades da aventura', valor: dados.entidades.length },
    { campo: 'Itens do catálogo', valor: dados.catalogo.length },
    { campo: 'Arquivos deste ZIP', valor: `${dados.textos.length} HTML(s), ${dados.mapas.length} JSON(s) de mapa, ${dados.imagens.length} imagem(ns) e este Excel.` },
  ]);

  await adicionarPlanilha(workbook, 'Textos', [
    { header: 'Título', key: 'titulo', width: 38 },
    { header: 'Pasta', key: 'pasta', width: 26 },
    { header: 'Atualizado em', key: 'atualizado', width: 20 },
    { header: 'Caracteres (HTML)', key: 'caracteres', width: 18 },
    { header: 'Arquivo no ZIP', key: 'arquivo', width: 50 },
  ], dados.textos.map((item) => ({
    titulo: item.title,
    pasta: item.folderId ? idsPastasTexto.get(item.folderId) ?? 'Sem pasta' : 'Sem pasta',
    atualizado: formatarData(item.updatedAt),
    caracteres: (item.content ?? '').length,
    arquivo: item.arquivoZip ?? '',
  })));

  await adicionarPlanilha(workbook, 'Mapas', [
    { header: 'Nome', key: 'nome', width: 38 },
    { header: 'Pasta', key: 'pasta', width: 26 },
    { header: 'Largura', key: 'largura', width: 10 },
    { header: 'Altura', key: 'altura', width: 10 },
    { header: 'Elementos', key: 'elementos', width: 12 },
    { header: 'Atualizado em', key: 'atualizado', width: 20 },
    { header: 'Arquivo JSON no ZIP', key: 'arquivo', width: 50 },
  ], dados.mapas.map((mapa) => ({
    nome: mapa.name,
    pasta: mapa.folderId ? idsPastasMapa.get(mapa.folderId) ?? 'Sem pasta' : 'Sem pasta',
    largura: mapa.width,
    altura: mapa.height,
    elementos: mapa.elementCount,
    atualizado: formatarData(mapa.updatedAt),
    arquivo: mapa.arquivoZip ?? '',
  })));

  const linhasNpc = dados.npcs.map((npc) => {
    const conteudo = npc.content ?? {} as ConteudoFicha;
    const defesas = defensasDoNpc(conteudo);
    return {
      nome: npc.name,
      tipo: rotulosTipoNpc[npc.kind] ?? npc.kind ?? 'NPC',
      raca: texto(conteudo.race),
      classe: texto(conteudo.characterClass),
      antecedente: texto(conteudo.background),
      tendencia: texto(conteudo.alignment),
      nivel: numero(conteudo.level, 1),
      pvAtual: numero(conteudo.hitPoints?.current, 0),
      pvMaximo: numero(conteudo.hitPoints?.maximum, 0),
      ca: defesas.ac,
      fortitude: defesas.fortitude,
      reflexos: defesas.reflex,
      vontade: defesas.will,
      iniciativa: numero(conteudo.initiative, 0),
      deslocamento: numero(conteudo.speed, 0),
      forca: defesas.forca,
      destreza: defesas.destreza,
      constituicao: defesas.constituicao,
      inteligencia: defesas.inteligencia,
      sabedoria: defesas.sabedoria,
      carisma: defesas.carisma,
      acoes: resumirAcoes(conteudo),
      poderes: resumirPoderes(conteudo),
      arquetipos: (conteudo.archetypes ?? []).join(', '),
      estilos: (conteudo.fightingStyles ?? []).join(', '),
      vantagens: (conteudo.advantages ?? []).join(', '),
      idiomas: (conteudo.languages ?? []).join(', '),
      equipamentos: resumirEquipamentos(conteudo, true),
      equipamentosReserva: resumirEquipamentos(conteudo, false),
      inventario: resumirInventario(conteudo),
      ouro: numero(conteudo.coins?.gold, 0),
      prata: numero(conteudo.coins?.silver, 0),
      historia: texto(conteudo.history),
      anotacoes: texto(conteudo.notes),
    };
  });

  await adicionarPlanilha(workbook, 'NPCs e aliados', [
    { header: 'Nome', key: 'nome', width: 28 },
    { header: 'Tipo', key: 'tipo', width: 12 },
    { header: 'Raça', key: 'raca', width: 18 },
    { header: 'Classe', key: 'classe', width: 18 },
    { header: 'Antecedente', key: 'antecedente', width: 18 },
    { header: 'Tendência', key: 'tendencia', width: 14 },
    { header: 'Nível', key: 'nivel', width: 8 },
    { header: 'PV atual', key: 'pvAtual', width: 10 },
    { header: 'PV máx.', key: 'pvMaximo', width: 10 },
    { header: 'CA', key: 'ca', width: 8 },
    { header: 'Fortitude', key: 'fortitude', width: 10 },
    { header: 'Reflexos', key: 'reflexos', width: 10 },
    { header: 'Vontade', key: 'vontade', width: 10 },
    { header: 'Iniciativa', key: 'iniciativa', width: 10 },
    { header: 'Deslocamento', key: 'deslocamento', width: 12 },
    { header: 'Força', key: 'forca', width: 8 },
    { header: 'Destreza', key: 'destreza', width: 8 },
    { header: 'Constituição', key: 'constituicao', width: 10 },
    { header: 'Inteligência', key: 'inteligencia', width: 10 },
    { header: 'Sabedoria', key: 'sabedoria', width: 10 },
    { header: 'Carisma', key: 'carisma', width: 8 },
    { header: 'Ações', key: 'acoes', width: 40 },
    { header: 'Poderes e magias', key: 'poderes', width: 50 },
    { header: 'Arquétipos', key: 'arquetipos', width: 24 },
    { header: 'Estilos de luta', key: 'estilos', width: 22 },
    { header: 'Vantagens', key: 'vantagens', width: 24 },
    { header: 'Idiomas', key: 'idiomas', width: 20 },
    { header: 'Equipamentos em uso', key: 'equipamentos', width: 32 },
    { header: 'Equipamentos na reserva', key: 'equipamentosReserva', width: 32 },
    { header: 'Inventário', key: 'inventario', width: 36 },
    { header: 'Ouro (PO)', key: 'ouro', width: 10 },
    { header: 'Prata (PP)', key: 'prata', width: 10 },
    { header: 'História', key: 'historia', width: 50 },
    { header: 'Anotações', key: 'anotacoes', width: 40 },
  ], linhasNpc);

  const linhasPoderes: Linha[] = [];
  const linhasItens: Linha[] = [];
  for (const npc of dados.npcs) {
    const conteudo = npc.content ?? {} as ConteudoFicha;
    for (const poder of conteudo.powers ?? []) {
      linhasPoderes.push({
        npc: npc.name,
        tipo: 'Poder/Magia',
        nome: texto(poder.name),
        nivel: poder.level ?? '',
        usos: texto(poder.uses),
        limite: poder.usesMax !== null && poder.usesMax !== undefined
          ? `${poder.usesLeft ?? poder.usesMax}/${poder.usesMax}`
          : '',
        descricao: texto(poder.description),
      });
    }
    for (const acao of conteudo.actions ?? []) {
      linhasPoderes.push({
        npc: npc.name,
        tipo: 'Ação',
        nome: texto(acao.name),
        nivel: '',
        usos: '',
        limite: '',
        descricao: texto(acao.description),
      });
    }
    for (const item of conteudo.inventory ?? []) {
      linhasItens.push({
        npc: npc.name,
        nome: texto(item.name),
        categoria: texto(item.category),
        quantidade: numero(item.quantity, 1),
        equipado: item.equipped ? 'Sim' : 'Não',
        dano: texto(item.damage),
        defesa: numero(item.defense, 0),
        valor: texto(item.value),
        descricao: texto(item.description),
      });
    }
  }
  await adicionarPlanilha(workbook, 'Poderes e ações', [
    { header: 'NPC', key: 'npc', width: 26 },
    { header: 'Tipo', key: 'tipo', width: 14 },
    { header: 'Nome', key: 'nome', width: 30 },
    { header: 'Nível', key: 'nivel', width: 8 },
    { header: 'Limite de uso (texto)', key: 'usos', width: 22 },
    { header: 'Usos restantes', key: 'limite', width: 14 },
    { header: 'Descrição', key: 'descricao', width: 70 },
  ], linhasPoderes);

  await adicionarPlanilha(workbook, 'Equipamentos e inventário', [
    { header: 'NPC', key: 'npc', width: 26 },
    { header: 'Item', key: 'nome', width: 30 },
    { header: 'Categoria', key: 'categoria', width: 14 },
    { header: 'Quantidade', key: 'quantidade', width: 10 },
    { header: 'Equipado', key: 'equipado', width: 10 },
    { header: 'Dano', key: 'dano', width: 16 },
    { header: 'Defesa', key: 'defesa', width: 10 },
    { header: 'Valor', key: 'valor', width: 14 },
    { header: 'Descrição', key: 'descricao', width: 60 },
  ], linhasItens);

  const linhasCriaturas: Linha[] = [
    ...CRIATURAS_BASE.map((criatura) => ({
      nome: criatura.nome,
      categoria: criatura.categoria,
      cr: criatura.cr,
      ca: criatura.ca,
      hp: criatura.hp,
      ataque: criatura.ataque,
      nota: criatura.nota,
      origem: 'Bestiário padrão',
    })),
    ...dados.criaturas.map((criatura) => ({
      nome: criatura.name,
      categoria: criatura.category,
      cr: criatura.cr,
      ca: criatura.ca,
      hp: criatura.hp,
      ataque: criatura.attack,
      nota: criatura.note,
      origem: 'Bestiário personalizado',
    })),
  ];
  await adicionarPlanilha(workbook, 'Criaturas', [
    { header: 'Nome', key: 'nome', width: 30 },
    { header: 'Categoria', key: 'categoria', width: 16 },
    { header: 'CR', key: 'cr', width: 8 },
    { header: 'CA', key: 'ca', width: 8 },
    { header: 'PV', key: 'hp', width: 18 },
    { header: 'Ataque', key: 'ataque', width: 30 },
    { header: 'Nota', key: 'nota', width: 55 },
    { header: 'Origem', key: 'origem', width: 24 },
  ], linhasCriaturas);

  await adicionarPlanilha(workbook, 'Entidades', [
    { header: 'Nome', key: 'nome', width: 30 },
    { header: 'Categoria', key: 'categoria', width: 18 },
    { header: 'CR', key: 'cr', width: 8 },
    { header: 'CA', key: 'ca', width: 8 },
    { header: 'PV', key: 'hp', width: 18 },
    { header: 'Ataques', key: 'ataques', width: 40 },
    { header: 'Nota', key: 'nota', width: 60 },
  ], dados.entidades.map((entidade) => ({
    nome: entidade.name,
    categoria: entidade.category,
    cr: entidade.cr ?? '',
    ca: entidade.ca ?? '',
    hp: texto(entidade.hp),
    ataques: (entidade.attacks ?? []).join('\n'),
    nota: entidade.note,
  })));

  await adicionarPlanilha(workbook, 'Itens', [
    { header: 'Nome', key: 'nome', width: 30 },
    { header: 'Categoria', key: 'categoria', width: 16 },
    { header: 'Descrição', key: 'descricao', width: 60 },
    { header: 'Dano', key: 'dano', width: 18 },
    { header: 'Defesa', key: 'defesa', width: 10 },
    { header: 'Valor', key: 'valor', width: 14 },
    { header: 'Ícone', key: 'icone', width: 8 },
  ], dados.catalogo.map((item) => ({
    nome: item.name,
    categoria: item.category,
    descricao: item.description,
    dano: item.damage,
    defesa: item.defense,
    valor: item.value,
    icone: item.icon,
  })));

  await adicionarPlanilha(workbook, 'Imagens', [
    { header: 'Título', key: 'titulo', width: 40 },
    { header: 'Tipo', key: 'tipo', width: 18 },
    { header: 'Tamanho (bytes)', key: 'tamanho', width: 16 },
    { header: 'Arquivo no ZIP', key: 'arquivo', width: 50 },
  ], dados.imagens.map((imagem, indice) => ({
    titulo: imagem.title,
    tipo: imagem.mime,
    tamanho: imagem.data.length,
    arquivo: arquivosImagens[indice] ?? '',
  })));

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer as ArrayBuffer);
}

/** Monta o ZIP com textos HTML, mapas JSON, imagens e o Excel de fichas/criaturas. */
export async function montarZipAventura(dados: DadosExportacaoAventura) {
  const zip = new JSZip();
  const raiz = `aventura-${slug(dados.aventura.name, 'sem-nome')}`;
  const pastaRaiz = zip.folder(raiz)!;

  const idsPastasTexto = new Map(dados.pastasTexto.map((pasta) => [pasta.id, slug(pasta.name, 'pasta')]));
  const usadosTextos = new Set<string>();
  for (const item of dados.textos) {
    const subpasta = item.folderId ? idsPastasTexto.get(item.folderId) ?? 'sem-pasta' : null;
    const nomeArquivo = nomeUnico(slug(item.title, 'texto'), 'html', usadosTextos);
    const caminho = subpasta ? `textos/${subpasta}/${nomeArquivo}` : `textos/${nomeArquivo}`;
    item.arquivoZip = `${raiz}/${caminho}`;
    pastaRaiz.file(caminho, documentoHtml(item.title, item.content ?? ''));
  }

  const idsPastasMapa = new Map(dados.pastasMapa.map((pasta) => [pasta.id, slug(pasta.name, 'pasta')]));
  const usadosMapas = new Set<string>();
  for (const mapa of dados.mapas) {
    const subpasta = mapa.folderId ? idsPastasMapa.get(mapa.folderId) ?? 'sem-pasta' : null;
    const nomeArquivo = nomeUnico(slug(mapa.name, 'mapa'), 'json', usadosMapas);
    const caminho = subpasta ? `mapas/${subpasta}/${nomeArquivo}` : `mapas/${nomeArquivo}`;
    mapa.arquivoZip = `${raiz}/${caminho}`;
    pastaRaiz.file(caminho, mapa.json);
  }

  const usadosImagens = new Set<string>();
  const arquivosImagens: string[] = [];
  for (const imagem of dados.imagens) {
    const extensao = imagem.mime === 'image/png'
      ? 'png'
      : imagem.mime === 'image/jpeg'
        ? 'jpg'
        : imagem.mime === 'image/webp'
          ? 'webp'
          : imagem.mime === 'image/gif'
            ? 'gif'
            : 'bin';
    const nomeArquivo = nomeUnico(slug(imagem.title, 'imagem'), extensao, usadosImagens);
    const caminho = `imagens/${nomeArquivo}`;
    arquivosImagens.push(`${raiz}/${caminho}`);
    pastaRaiz.file(caminho, imagem.data);
  }

  const excel = await montarExcel(dados, arquivosImagens);
  pastaRaiz.file('fichas-criaturas-e-itens.xlsx', excel);

  const idsPastasTextoPorId = new Map(dados.pastasTexto.map((pasta) => [pasta.id, pasta.name]));
  const idsPastasMapaPorId = new Map(dados.pastasMapa.map((pasta) => [pasta.id, pasta.name]));
  pastaRaiz.file('aventura.json', JSON.stringify({
    versao: 2,
    id: dados.aventura.id,
    nome: dados.aventura.name,
    exportadoEm: new Date().toISOString(),
    criadaEm: dados.aventura.createdAt,
    atualizadaEm: dados.aventura.updatedAt,
    pastasTexto: dados.pastasTexto,
    pastasMapa: dados.pastasMapa,
    textos: dados.textos.map((item) => ({
      id: item.id,
      titulo: item.title,
      pasta: item.folderId ? idsPastasTextoPorId.get(item.folderId) ?? null : null,
      arquivo: item.arquivoZip ?? null,
    })),
    mapas: dados.mapas.map((mapa) => ({
      id: mapa.id,
      nome: mapa.name,
      pasta: mapa.folderId ? idsPastasMapaPorId.get(mapa.folderId) ?? null : null,
      largura: mapa.width,
      altura: mapa.height,
      elementos: mapa.elementCount,
      arquivo: mapa.arquivoZip ?? null,
    })),
    imagens: dados.imagens.map((imagem, indice) => ({
      id: imagem.id,
      titulo: imagem.title,
      mime: imagem.mime,
      arquivo: arquivosImagens[indice] ?? null,
    })),
    npcs: dados.npcs.map((npc) => ({
      id: npc.id,
      nome: npc.name,
      tipo: npc.kind,
      // Conteúdo completo da ficha para a aventura poder ser reimportada do ZIP.
      conteudo: npc.content,
    })),
    criaturasPersonalizadas: dados.criaturas,
    entidades: dados.entidades.map((entidade) => ({
      id: entidade.id ?? null,
      name: entidade.name,
      category: entidade.category,
      cr: entidade.cr,
      ca: entidade.ca,
      hp: entidade.hp,
      attacks: entidade.attacks,
      note: entidade.note,
    })),
    catalogo: dados.catalogo.map((item) => ({
      id: item.id ?? null,
      name: item.name,
      category: item.category,
      description: item.description,
      damage: item.damage,
      defense: item.defense,
      value: item.value,
      icon: item.icon,
    })),
  }, null, 2));

  const conteudo = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
  const nomeArquivo = `${raiz}.zip`;
  return { nomeArquivo, conteudo };
}
