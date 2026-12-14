'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useStatusTempoReal } from './tempo-real/conexao';

type Props = {
  intervalo?: number;
  ativo?: boolean;
};

/**
 * Fallback do tempo real: quando o Socket.IO não está conectado, atualiza a
 * página (Server Components) em intervalos regulares. Com o socket ativo o
 * polling fica desligado para não duplicar atualizações.
 */
export function AtualizacaoPeriodica({ intervalo = 4000, ativo = true }: Props) {
  const router = useRouter();
  const status = useStatusTempoReal();

  useEffect(() => {
    if (!ativo || status.estado === 'conectado') return;
    const temporizador = window.setInterval(() => router.refresh(), intervalo);
    return () => window.clearInterval(temporizador);
  }, [router, status.estado, intervalo, ativo]);

  return null;
}
