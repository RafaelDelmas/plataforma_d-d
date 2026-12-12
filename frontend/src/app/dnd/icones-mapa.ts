import type { IconeMapa } from './dados-ficha';

export const iconesMapa: { chave: IconeMapa; rotulo: string; glifo: string }[] = [
  { chave: 'monstro', rotulo: 'Monstro', glifo: '👹' },
  { chave: 'aliado', rotulo: 'Aliado', glifo: '🧙' },
  { chave: 'bau', rotulo: 'Baú', glifo: '📦' },
  { chave: 'porta', rotulo: 'Porta', glifo: '🚪' },
  { chave: 'armadilha', rotulo: 'Armadilha', glifo: '⚠️' },
  { chave: 'marcador', rotulo: 'Marcador', glifo: '📍' },
];

export function glifoDe(icone: IconeMapa | null) {
  if (!icone) return '📍';
  return iconesMapa.find((item) => item.chave === icone)?.glifo ?? '📍';
}

export function rotuloDe(icone: IconeMapa) {
  return iconesMapa.find((item) => item.chave === icone)?.rotulo ?? 'Marcador';
}
