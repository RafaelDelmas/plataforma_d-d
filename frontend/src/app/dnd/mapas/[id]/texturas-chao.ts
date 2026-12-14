import type { CSSProperties } from 'react';

/** Texturas aplicáveis ao chão. O valor salvo é `cor|textura`. */
export type TexturaChao = 'pedra' | 'madeira' | 'grama' | 'areia' | 'agua';

const SEPARADOR = '|';

const PADROES: Record<TexturaChao, CSSProperties> = {
  pedra: {
    backgroundImage:
      'linear-gradient(135deg, rgba(255,255,255,.14) 25%, transparent 25%, transparent 75%, rgba(255,255,255,.14) 75%), linear-gradient(45deg, rgba(0,0,0,.2) 25%, transparent 25%, transparent 75%, rgba(0,0,0,.2) 75%)',
    backgroundSize: '20px 20px',
    backgroundPosition: '0 0, 10px 10px',
  },
  madeira: {
    backgroundImage:
      'repeating-linear-gradient(0deg, rgba(0,0,0,.22) 0 2px, transparent 2px 10px), repeating-linear-gradient(90deg, rgba(255,255,255,.08) 0 1px, transparent 1px 24px)',
  },
  grama: {
    backgroundImage:
      'radial-gradient(circle at 25% 30%, rgba(255,255,255,.22) 0 8%, transparent 9%), radial-gradient(circle at 70% 65%, rgba(0,0,0,.2) 0 10%, transparent 11%), radial-gradient(circle at 45% 80%, rgba(255,255,255,.14) 0 6%, transparent 7%)',
    backgroundSize: '12px 12px, 16px 16px, 20px 20px',
    backgroundPosition: '0 0, 4px 6px, 8px 2px',
  },
  areia: {
    backgroundImage:
      'radial-gradient(circle, rgba(0,0,0,.18) 1px, transparent 1.6px), radial-gradient(circle, rgba(255,255,255,.3) 1px, transparent 1.6px)',
    backgroundSize: '8px 8px, 10px 10px',
    backgroundPosition: '0 0, 4px 5px',
  },
  agua: {
    backgroundImage:
      'repeating-linear-gradient(115deg, rgba(255,255,255,.22) 0 2px, transparent 2px 9px), repeating-linear-gradient(65deg, rgba(0,0,0,.14) 0 2px, transparent 2px 14px)',
  },
};

export const texturasChao: {
  chave: TexturaChao;
  rotulo: string;
  corPadrao: string;
}[] = [
  { chave: 'pedra', rotulo: 'Pedra', corPadrao: '#6b7280' },
  { chave: 'madeira', rotulo: 'Madeira', corPadrao: '#8b4513' },
  { chave: 'grama', rotulo: 'Grama', corPadrao: '#3f7d3a' },
  { chave: 'areia', rotulo: 'Areia', corPadrao: '#d6bd7d' },
  { chave: 'agua', rotulo: 'Água', corPadrao: '#2f6f9f' },
];

const TEXTURAS = new Set<string>(texturasChao.map((textura) => textura.chave));

/** Separa o valor salvo em cor base + textura opcional (compatível com mapas antigos). */
export function separarValorChao(valor: string): { cor: string; textura: TexturaChao | null } {
  const indice = valor.indexOf(SEPARADOR);
  if (indice < 0) return { cor: valor, textura: null };
  const cor = valor.slice(0, indice);
  const chave = valor.slice(indice + 1);
  return {
    cor: cor || '#6b7280',
    textura: TEXTURAS.has(chave) ? (chave as TexturaChao) : null,
  };
}

export function juntarValorChao(cor: string, textura: TexturaChao | null) {
  return textura ? `${cor}${SEPARADOR}${textura}` : cor;
}

/** Estilo CSS de uma célula de chão, com cor e textura. */
export function estiloChao(valor: string): CSSProperties {
  const { cor, textura } = separarValorChao(valor);
  if (!textura) return { backgroundColor: cor };
  return { backgroundColor: cor, ...PADROES[textura] };
}
