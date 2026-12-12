import sanitizeHtml from 'sanitize-html';

export const LIMITE_HTML = 200_000;
export const LIMITE_IMAGEM_BYTES = 4 * 1024 * 1024;

export const MIMES_IMAGEM = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'] as const;

const opcoesSanitizacao: sanitizeHtml.IOptions = {
  allowedTags: [
    'p', 'br', 'strong', 'b', 'em', 'i', 'u', 's', 'strike',
    'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
    'ul', 'ol', 'li', 'blockquote', 'code', 'pre', 'a', 'hr',
  ],
  allowedAttributes: {
    a: ['href', 'target', 'rel'],
    code: ['class'],
    pre: ['class'],
    ol: ['start'],
  },
  allowedSchemes: ['http', 'https', 'mailto'],
  disallowedTagsMode: 'discard',
  transformTags: {
    a: (_nome, atributos) => ({
      tagName: 'a',
      attribs: {
        ...atributos,
        target: '_blank',
        rel: 'noopener noreferrer nofollow',
      },
    }),
  },
};

export function sanitizarHtml(html: string) {
  return sanitizeHtml(html.slice(0, LIMITE_HTML), opcoesSanitizacao);
}
