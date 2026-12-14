import TurndownService from 'turndown';
import { requisitarApi } from '../../../../../../../infraestrutura/api';
import { obterTokenSessao } from '../../../../../../../infraestrutura/sessao';
import { criaturasBestiario } from '../../../../../../dnd/dados-bestiario';
import {
  catalogoLinksVazio,
  juntarCriaturasBase,
  resolverLinksDinamicos,
  type CatalogoLinksAventura,
} from '../../../../../../dnd/aventuras/links-aventura';

type ItemBaixado = {
  type: 'text' | 'image';
  title: string;
  content: string | null;
};

function origemPublica(request: Request) {
  const url = new URL(request.url);
  const protocolo = request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim() ||
    url.protocol.replace(':', '');
  const host = request.headers.get('x-forwarded-host')?.split(',')[0]?.trim() ||
    request.headers.get('host') ||
    url.host;
  return `${protocolo}://${host}`;
}

/** Links internos (textos e imagens da aventura) ganham a origem pública no arquivo baixado. */
function absolutizarHtml(html: string, origem: string) {
  return html.replace(/\b(href|src)="\/(?!\/)/g, `$1="${origem}/`);
}

function absolutizarMarkdown(markdown: string, origem: string) {
  return markdown.replace(/\]\(\/(?!\/)/g, `](${origem}/`);
}

function escaparHtml(texto: string) {
  return texto
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function nomeDoArquivo(titulo: string, extensao: 'html' | 'md') {
  const base = titulo
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
  return `${base || 'texto-da-aventura'}.${extensao}`;
}

function cabecalhoDownload(nome: string) {
  const ascii = nome.replace(/[^\x20-\x7e]+/g, '_').replace(/["\\]/g, '');
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(nome)}`;
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string; itemId: string }> },
) {
  const { id, itemId } = await params;
  const formato = new URL(request.url).searchParams.get('formato') === 'md' ? 'md' : 'html';
  const token = await obterTokenSessao();
  if (!token) return new Response('Sessão expirada.', { status: 401 });

  const [resposta, respostaLinks] = await Promise.all([
    requisitarApi(
      `/adventures/${encodeURIComponent(id)}/items/${encodeURIComponent(itemId)}`,
      undefined,
      token,
    ).catch(() => null),
    requisitarApi(
      `/adventures/${encodeURIComponent(id)}/links`,
      undefined,
      token,
    ).catch(() => null),
  ]);

  if (!resposta?.ok) {
    return new Response('Arquivo não encontrado.', {
      status: resposta?.status === 404 ? 404 : 502,
    });
  }

  const item = await resposta.json() as ItemBaixado;
  if (item.type !== 'text') {
    return new Response('Apenas arquivos de texto podem ser baixados.', { status: 400 });
  }

  const catalogoApi = respostaLinks?.ok
    ? await respostaLinks.json() as CatalogoLinksAventura
    : catalogoLinksVazio();
  const catalogo = juntarCriaturasBase(catalogoApi, criaturasBestiario);
  const titulo = item.title.trim() || 'Arquivo sem título';
  // O download também mostra o nome atual dos links dinâmicos.
  const conteudo = resolverLinksDinamicos(item.content ?? '', catalogo);
  const origem = origemPublica(request);
  const nome = nomeDoArquivo(titulo, formato);

  if (formato === 'md') {
    const turndown = new TurndownService({
      headingStyle: 'atx',
      bulletListMarker: '-',
      codeBlockStyle: 'fenced',
    });
    const corpo = absolutizarMarkdown(turndown.turndown(conteudo), origem).trim();
    const markdown = `# ${titulo}\n\n${corpo}\n`;
    return new Response(markdown, {
      status: 200,
      headers: {
        'Content-Type': 'text/markdown; charset=utf-8',
        'Content-Disposition': cabecalhoDownload(nome),
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  }

  const documento = `<!doctype html>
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
  code { font-size: .92em; }
  table { border-collapse: collapse; width: 100%; }
  th, td { border: 1px solid #ddd6e6; padding: .45rem .6rem; text-align: left; }
  hr { border: 0; border-top: 1px solid #e3dfea; margin: 1.6rem 0; }
  @media print { body { margin: 0; } }
</style>
</head>
<body>
<h1>${escaparHtml(titulo)}</h1>
${absolutizarHtml(conteudo, origem)}
</body>
</html>
`;

  return new Response(documento, {
    status: 200,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Disposition': cabecalhoDownload(nome),
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
