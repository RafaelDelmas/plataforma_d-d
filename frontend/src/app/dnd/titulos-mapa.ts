import type { TipoElementoMapa } from './dados-ficha';

export type TituloMapa = {
  chave: string;
  rotulo: string;
  textoPadrao: string;
  corPadrao: string;
  tipo: TipoElementoMapa;
};

export const titulosMapa: TituloMapa[] = [
  {
    chave: 'inicio',
    rotulo: 'Início',
    textoPadrao: 'Início',
    corPadrao: '#22c55e', // verde
    tipo: 'titulo',
  },
  {
    chave: 'chefe',
    rotulo: 'Chefe',
    textoPadrao: 'Chefe',
    corPadrao: '#ef4444', // vermelho
    tipo: 'titulo',
  },
  {
    chave: 'tesouro',
    rotulo: 'Tesouro',
    textoPadrao: 'Tesouro',
    corPadrao: '#eab308', // amarelo ouro
    tipo: 'titulo',
  },
  {
    chave: 'portal',
    rotulo: 'Portal',
    textoPadrao: 'Portal',
    corPadrao: '#a855f7', // roxo
    tipo: 'titulo',
  },
  {
    chave: 'armadilha',
    rotulo: 'Armadilha',
    textoPadrao: 'Armadilha',
    corPadrao: '#f97316', // laranja
    tipo: 'titulo',
  },
  {
    chave: 'alias',
    rotulo: 'Aliado',
    textoPadrao: 'Aliado',
    corPadrao: '#3b82f6', // azul
    tipo: 'titulo',
  },
];

export function tituloPorChave(chave: string) {
  return titulosMapa.find((item) => item.chave === chave);
}

export const tipoTituloPorChave = tituloPorChave;
