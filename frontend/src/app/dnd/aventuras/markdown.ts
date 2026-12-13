import { marked } from 'marked';
import TurndownService from 'turndown';

/**
 * Converte o Markdown digitado no editor para o HTML que a aventura guarda.
 * A sanitização continua sendo feita pelo backend (`sanitize-html`) ao salvar.
 */
export function markdownParaHtml(markdown: string) {
  return marked.parse(markdown, { async: false, gfm: true, breaks: true }) as string;
}

const turndown = new TurndownService({
  headingStyle: 'atx',
  hr: '---',
  bulletListMarker: '-',
  codeBlockStyle: 'fenced',
  emDelimiter: '*',
  strongDelimiter: '**',
  linkStyle: 'inlined',
});

// O sanitizador do backend aceita <u>; manter a marcação evita perder o sublinhado.
turndown.keep(['u']);

/** Converte o HTML guardado de volta em Markdown para continuar editando. */
export function htmlParaMarkdown(html: string) {
  if (!html.trim()) return '';
  return turndown.turndown(html);
}
