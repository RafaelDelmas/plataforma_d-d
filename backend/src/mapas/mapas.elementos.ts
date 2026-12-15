import { ConflictException } from '@nestjs/common';
import type {
  DestinoElementoMapa,
  ElementoMapaPessoal,
  ItemLootMapa,
  ReferenciaElementoMapa,
  TextoElementoMapa,
} from '../banco/esquema.js';
import type { ElementoMapaPessoalDto } from './mapas.dto.js';

/** Faixa prática de coordenadas do quadro infinito (aceita negativas e positivas). */
export const LIMITE_COORDENADA = 1_000_000;

/**
 * Normaliza e valida os elementos de um mapa. É compartilhado entre a
 * biblioteca pessoal e os mapas das aventuras para que o JSON em disco siga o
 * mesmo contrato nos dois contextos.
 */
export function validarElementosMapa(elementos: ElementoMapaPessoalDto[]): ElementoMapaPessoal[] {
  const celulas = new Set<string>();
  const ids = new Set<string>();

  return elementos.map((elemento) => {
    const nome = elemento.name.trim();
    if (!nome) throw new ConflictException('Todo elemento precisa de um nome.');

    // Mapa infinito: aceita coordenadas negativas e positivas, desde que
    // inteiras e dentro da faixa prática de -1.000.000 a 1.000.000.
    if (
      !Number.isSafeInteger(elemento.column) ||
      !Number.isSafeInteger(elemento.row) ||
      Math.abs(elemento.column) > LIMITE_COORDENADA ||
      Math.abs(elemento.row) > LIMITE_COORDENADA
    ) {
      throw new ConflictException('Posição do elemento inválida.');
    }

    if (elemento.tipo === 'sprite' && !elemento.icon && !elemento.spriteId) {
      throw new ConflictException('Sprite precisa de um ícone ou de uma imagem personalizada.');
    }
    if (elemento.tipo === 'titulo' && !elemento.titulo) {
      throw new ConflictException('Título precisa de um texto.');
    }
    if (elemento.hpCurrent != null && elemento.hpMax != null && elemento.hpCurrent > elemento.hpMax) {
      throw new ConflictException('A vida atual não pode ser maior que a vida máxima.');
    }
    const celula = `${elemento.column}:${elemento.row}`;
    if (celulas.has(celula)) throw new ConflictException('Dois elementos não podem ocupar a mesma célula.');
    celulas.add(celula);
    if (ids.has(elemento.id)) throw new ConflictException('Elemento duplicado no mapa.');
    ids.add(elemento.id);

    const lootLimpo = elemento.tipo === 'sprite' && elemento.loot?.trim()
      ? elemento.loot.trim()
      : null;
    const lootItems: ItemLootMapa[] = elemento.tipo === 'sprite' && Array.isArray(elemento.lootItems)
      ? elemento.lootItems
          .filter((item) => item && typeof item.nome === 'string' && item.nome.trim().length > 0)
          .slice(0, 50)
          .map((item) => ({
            itemId: item.itemId ?? null,
            nome: item.nome.trim().slice(0, 120),
            quantidade: Math.min(999, Math.max(1, Math.trunc(Number(item.quantidade)) || 1)),
            descricao: item.descricao?.trim().slice(0, 300) ?? '',
          }))
      : [];
    const attacksLimpo = elemento.tipo === 'sprite' && elemento.attacks?.trim()
      ? elemento.attacks.trim()
      : null;
    const tituloLimpo = elemento.tipo === 'titulo' && elemento.titulo?.trim()
      ? elemento.titulo.trim()
      : null;
    const fonteLimpa = elemento.tipo === 'titulo' && Number.isFinite(elemento.fonte)
      ? Math.min(128, Math.max(6, Math.round(elemento.fonte as number)))
      : null;
    const spriteIdLimpo = elemento.tipo === 'sprite' && elemento.spriteId
      ? elemento.spriteId
      : null;

    let referencia: ReferenciaElementoMapa | null = null;
    if (elemento.referencia) {
      const id = elemento.referencia.id.trim();
      const nomeReferenciado = elemento.referencia.nome.trim();
      if (!id || !nomeReferenciado) {
        throw new ConflictException('O vínculo do elemento precisa de um nome.');
      }
      referencia = {
        tipo: elemento.referencia.tipo,
        id,
        nome: nomeReferenciado,
      };
    }

    let destino: DestinoElementoMapa | null = null;
    if (elemento.destino) {
      const nomeDestino = elemento.destino.nome.trim();
      if (!nomeDestino) throw new ConflictException('O destino do elemento precisa de um nome.');
      destino = {
        mapaId: elemento.destino.mapaId,
        nome: nomeDestino,
      };
    }

    let texto: TextoElementoMapa | null = null;
    if (elemento.texto) {
      const nomeTexto = elemento.texto.nome.trim();
      if (!nomeTexto) throw new ConflictException('O texto do elemento precisa de um nome.');
      texto = {
        itemId: elemento.texto.itemId,
        nome: nomeTexto,
      };
    }

    return {
      id: elemento.id,
      name: nome,
      tipo: elemento.tipo,
      icon: elemento.icon ?? null,
      cor: elemento.cor ?? null,
      titulo: tituloLimpo,
      fonte: fonteLimpa,
      spriteId: spriteIdLimpo,
      column: elemento.column,
      row: elemento.row,
      hpCurrent: elemento.tipo === 'sprite' ? (elemento.hpCurrent ?? null) : null,
      hpMax: elemento.tipo === 'sprite' ? (elemento.hpMax ?? null) : null,
      loot: lootLimpo,
      lootItems,
      attacks: attacksLimpo,
      notes: elemento.notes?.trim() ? elemento.notes.trim() : null,
      referencia,
      destino,
      texto,
    };
  });
}
