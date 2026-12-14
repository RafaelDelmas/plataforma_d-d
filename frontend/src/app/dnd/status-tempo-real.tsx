'use client';

import { useStatusTempoReal } from './tempo-real/conexao';

const ROTULOS = {
  conectando: 'Conectando tempo real…',
  conectado: 'Tempo real ativo',
  desconectado: 'Tempo real offline',
  erro: 'Tempo real offline',
} as const;

export function StatusTempoReal() {
  const status = useStatusTempoReal();
  if (status.estado === 'erro') return null;
  const detalhe = status.detalhe ? ` (${status.detalhe})` : '';

  return (
    <span
      className={`status-tempo-real ${status.estado}`}
      title={`${ROTULOS[status.estado]}${detalhe}`}
      role="status"
      aria-live="polite"
    >
      <span className="ponto-status" aria-hidden="true" />
      {ROTULOS[status.estado]}
    </span>
  );
}
