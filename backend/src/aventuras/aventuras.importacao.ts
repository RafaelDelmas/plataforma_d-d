import ExcelJS from 'exceljs';
import JSZip from 'jszip';

/** Limite do ZIP enviado para importação (os arquivos internos têm limites próprios). */
export const LIMITE_ZIP_BYTES = 100 * 1024 * 1024;
export const LIMITE_ARQUIVOS_ZIP = 5000;
export const LIMITE_TEXTO_ZIP_BYTES = 4 * 1024 * 1024;
export const LIMITE_MAPA_ZIP_BYTES = 32 * 1024 * 1024;

export type RegistroZip = Record<string, unknown>;

export type IndiceZip = {
  arquivos: Map<string, JSZip.JSZipObject>;
  porMinusculas: Map<string, string>;
};

export type ImagemZipMeta = {
  antigoId: string | null;
  titulo: string;
  mime: string;
  arquivo: string;
};

export const EXTENSAO_POR_MIME: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

const MIME_POR_EXTENSAO: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
};

export function objetoRegistro(valor: unknown): RegistroZip | null {
  if (!valor || typeof valor !== 'object' || Array.isArray(valor)) return null;
  return valor as RegistroZip;
}

export function listaRegistros(valor: unknown): RegistroZip[] {
  if (!Array.isArray(valor)) return [];
  const lista: RegistroZip[] = [];
  for (const item of valor) {
    const registro = objetoRegistro(item);
    if (registro) lista.push(registro);
  }
  return lista;
}

export function textoCampo(registro: RegistroZip, ...chaves: string[]) {
  for (const chave of chaves) {
    const valor = registro[chave];
    if (typeof valor === 'string') return valor;
    if (typeof valor === 'number' && Number.isFinite(valor)) return String(valor);
  }
  return '';
}

export function valorCampo(registro: RegistroZip, ...chaves: string[]) {
  for (const chave of chaves) {
    if (registro[chave] !== undefined && registro[chave] !== null) return registro[chave];
  }
  return undefined;
}

export function chaveId(valor: unknown) {
  return typeof valor === 'string' ? valor.trim().toLowerCase() : '';
}

export function normalizarCaminhoZip(caminho: string) {
  return caminho
    .replaceAll('\\', '/')
    .replace(/^\.?\//, '')
    .replace(/^\/+/, '')
    .replace(/\/+/g, '/')
    .trim();
}

function ignorarEntrada(nome: string) {
  const normalizado = normalizarCaminhoZip(nome);
  if (!normalizado || normalizado.startsWith('__MACOSX/')) return true;
  return normalizado.split('/').some((parte) => parte.startsWith('._'));
}

export function montarIndiceZip(zip: JSZip): IndiceZip {
  const arquivos = new Map<string, JSZip.JSZipObject>();
  const porMinusculas = new Map<string, string>();
  for (const [nome, entrada] of Object.entries(zip.files)) {
    if (entrada.dir || ignorarEntrada(nome)) continue;
    const normalizado = normalizarCaminhoZip(nome);
    arquivos.set(normalizado, entrada);
    if (!porMinusculas.has(normalizado.toLowerCase())) {
      porMinusculas.set(normalizado.toLowerCase(), normalizado);
    }
  }
  return { arquivos, porMinusculas };
}

/** Procura um arquivo dentro do ZIP aceitando caminho completo, relativo ou só o final. */
export function encontrarEntradaZip(indice: IndiceZip, caminho: string, raiz: string) {
  const alvo = normalizarCaminhoZip(caminho);
  if (!alvo) return null;

  const candidatos = [
    alvo,
    `${raiz}${alvo}`,
    alvo.startsWith(raiz) ? alvo.slice(raiz.length) : '',
    `${raiz}${alvo.replace(new RegExp(`^${escaparRegex(raiz)}`), '')}`,
  ].filter(Boolean);

  for (const candidato of candidatos) {
    const normalizado = normalizarCaminhoZip(candidato);
    const exato = indice.arquivos.get(normalizado);
    if (exato) return exato;
    const chave = indice.porMinusculas.get(normalizado.toLowerCase());
    if (chave) return indice.arquivos.get(chave) ?? null;
  }

  const sufixo = `/${alvo.toLowerCase()}`;
  for (const [nome, entrada] of indice.arquivos) {
    if (nome.toLowerCase().endsWith(sufixo)) return entrada;
  }
  return null;
}

function escaparRegex(valor: string) {
  return valor.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Encontra o `aventura.json` (o mais raso) e devolve também a pasta raiz do ZIP. */
export function localizarMetadadosZip(indice: IndiceZip) {
  let escolhido: { caminho: string; entrada: JSZip.JSZipObject } | null = null;
  for (const [caminho, entrada] of indice.arquivos) {
    const partes = caminho.split('/');
    if (partes[partes.length - 1].toLowerCase() !== 'aventura.json') continue;
    if (!escolhido || partes.length < escolhido.caminho.split('/').length) {
      escolhido = { caminho, entrada };
    }
  }
  if (!escolhido) return null;
  const raiz = escolhido.caminho.slice(0, escolhido.caminho.length - 'aventura.json'.length);
  return { caminho: escolhido.caminho, raiz, entrada: escolhido.entrada };
}

/** Remove o documento HTML autônomo gerado na exportação e devolve o conteúdo do editor. */
export function extrairConteudoHtml(html: string) {
  const corpo = html.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
  let conteudo = corpo ? corpo[1] : html;
  conteudo = conteudo.replace(/^\s*<h1>[\s\S]*?<\/h1>\s*/i, '');
  return conteudo.trim();
}

/** Descobre o id da aventura de origem a partir dos links internos presentes nos textos. */
export function detectarAventuraIdAntiga(htmls: string[]) {
  const padrao = /\/(?:dnd|api)\/aventuras\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\//i;
  for (const html of htmls) {
    const resultado = html.match(padrao);
    if (resultado?.[1]) return resultado[1];
  }
  return '';
}

export function mimePorArquivo(arquivo: string) {
  const nome = normalizarCaminhoZip(arquivo).toLowerCase();
  const extensao = nome.includes('.') ? nome.slice(nome.lastIndexOf('.') + 1) : '';
  return MIME_POR_EXTENSAO[extensao] ?? '';
}

function tituloDaImagem(arquivo: string) {
  const nome = normalizarCaminhoZip(arquivo).split('/').pop() ?? 'Imagem';
  const semExtensao = nome.includes('.') ? nome.slice(0, nome.lastIndexOf('.')) : nome;
  const base = semExtensao.replace(/[-_]+/g, ' ').trim();
  if (!base) return 'Imagem';
  return `${base.charAt(0).toUpperCase()}${base.slice(1)}`.slice(0, 120);
}

function valorCelula(valor: unknown) {
  if (typeof valor === 'string') return valor;
  if (typeof valor === 'number' || typeof valor === 'boolean') return String(valor);
  if (valor && typeof valor === 'object') {
    const objeto = valor as { text?: unknown; result?: unknown; richText?: { text?: unknown }[] };
    if (typeof objeto.text === 'string') return objeto.text;
    if (typeof objeto.result === 'string' || typeof objeto.result === 'number') return String(objeto.result);
    if (Array.isArray(objeto.richText)) {
      return objeto.richText.map((parte) => (typeof parte.text === 'string' ? parte.text : '')).join('');
    }
  }
  return '';
}

async function lerImagensDoExcel(indice: IndiceZip, raiz: string): Promise<ImagemZipMeta[]> {
  const planilhas = [...indice.arquivos.entries()].filter(([caminho, entrada]) => {
    if (!caminho.toLowerCase().endsWith('.xlsx')) return false;
    // Evita planilhas dentro de subpastas muito profundas (ex.: __MACOSX já é ignorado).
    const relativo = raiz && caminho.startsWith(raiz) ? caminho.slice(raiz.length) : caminho;
    return !relativo.includes('/');
  });
  for (const [, entrada] of planilhas) {
    try {
      const dados = await entrada.async('nodebuffer');
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(dados as unknown as ExcelJS.Buffer);
      const planilha = workbook.getWorksheet('Imagens');
      if (!planilha) continue;

      const cabecalho = planilha.getRow(1);
      const colunas = new Map<string, number>();
      cabecalho.eachCell((celula, numeroColuna) => {
        const titulo = valorCelula(celula.value).trim().toLowerCase();
        if (titulo) colunas.set(titulo, numeroColuna);
      });
      const colTitulo = colunas.get('título') ?? colunas.get('titulo');
      const colTipo = colunas.get('tipo');
      const colArquivo = colunas.get('arquivo no zip') ?? colunas.get('arquivo');
      if (!colArquivo) continue;

      const imagens: ImagemZipMeta[] = [];
      planilha.eachRow((linha, numeroLinha) => {
        if (numeroLinha === 1) return;
        const arquivo = valorCelula(linha.getCell(colArquivo).value).trim();
        if (!arquivo) return;
        const titulo = colTitulo ? valorCelula(linha.getCell(colTitulo).value).trim() : '';
        const mime = colTipo ? valorCelula(linha.getCell(colTipo).value).trim().toLowerCase() : '';
        imagens.push({
          antigoId: null,
          titulo: (titulo || tituloDaImagem(arquivo)).slice(0, 120),
          mime: mime || mimePorArquivo(arquivo),
          arquivo,
        });
      });
      if (imagens.length > 0) return imagens;
    } catch {
      // Planilha inválida ou ausente: tenta a próxima estratégia.
    }
  }
  return [];
}

/**
 * Descobre as imagens do ZIP: usa a lista do `aventura.json` (exports novos),
 * depois a aba "Imagens" do Excel (exports intermediários) e, por fim, varre a
 * pasta `imagens/` (exports antigos).
 */
export async function lerImagensDoZip(
  indice: IndiceZip,
  raiz: string,
  meta: RegistroZip,
): Promise<ImagemZipMeta[]> {
  if (Array.isArray(meta.imagens)) {
    const lista: ImagemZipMeta[] = [];
    for (const registro of listaRegistros(meta.imagens)) {
      const arquivo = textoCampo(registro, 'arquivo', 'file', 'path');
      if (!arquivo) continue;
      const titulo = textoCampo(registro, 'titulo', 'title', 'nome') || tituloDaImagem(arquivo);
      const mime = textoCampo(registro, 'mime', 'tipo') || mimePorArquivo(arquivo);
      lista.push({
        antigoId: chaveId(textoCampo(registro, 'id')) || null,
        titulo: titulo.slice(0, 120),
        mime: mime.toLowerCase(),
        arquivo,
      });
    }
    return lista;
  }

  const doExcel = await lerImagensDoExcel(indice, raiz);
  if (doExcel.length > 0) return doExcel;

  const prefixo = `${raiz}imagens/`;
  const prefixoRelativo = 'imagens/';
  const lista: ImagemZipMeta[] = [];
  for (const caminho of indice.arquivos.keys()) {
    const relativo = caminho.startsWith(prefixo)
      ? caminho.slice(prefixo.length)
      : caminho.startsWith(prefixoRelativo)
        ? caminho.slice(prefixoRelativo.length)
        : null;
    if (relativo === null) continue;
    const mime = mimePorArquivo(caminho);
    if (!mime) continue;
    lista.push({
      antigoId: null,
      titulo: tituloDaImagem(caminho),
      mime,
      arquivo: caminho,
    });
  }
  return lista;
}
