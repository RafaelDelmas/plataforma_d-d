'use client';

import { useEffect, useActionState, useState } from 'react';
import { salvarNotas, type EstadoMesa } from './acoes-tempo-real';
import { useSocketMesa, type EventoNotas } from './tempo-real/conexao';

const estadoInicial: EstadoMesa = { situacao: 'inicial', mensagem: '' };

type Props = {
  sessaoId: string;
  isOwner: boolean;
  notes: string | null;
};

export function NotasMesa({ sessaoId, isOwner, notes }: Props) {
  const socket = useSocketMesa();
  const [texto, setTexto] = useState(notes ?? '');

  const [estado, salvar, pendente] = useActionState(salvarNotas, estadoInicial);

  useEffect(() => setTexto(notes ?? ''), [notes]);

  useEffect(() => {
    if (!socket) return;
    const aoNotas = (evento: EventoNotas) => {
      if (evento.sessaoId === sessaoId) setTexto(evento.notes);
    };
    socket.on('mesa:notas', aoNotas);
    return () => {
      socket.off('mesa:notas', aoNotas);
    };
  }, [socket, sessaoId]);

  if (isOwner) {
    return (
      <section className="painel-dnd" aria-labelledby="titulo-notas">
        <h2 id="titulo-notas">Notas da mesa</h2>
        <p className="texto-dnd">
          Pistas, missões e recados do mestre. Ao salvar, todos os jogadores recebem em tempo real.
        </p>
        <form action={salvar} className="formulario-notas">
          <input type="hidden" name="sessaoId" value={sessaoId} />
          <textarea
            name="notes"
            rows={5}
            maxLength={4000}
            placeholder="Ex.: a pista do baú está na torre norte; o mercador é o vilão."
            value={texto}
            onChange={(evento) => setTexto(evento.target.value)}
          />
          <button type="submit" className="botao-dnd" disabled={pendente}>
            Salvar notas
          </button>
        </form>
        {estado.mensagem && (
          <p className={`aviso ${estado.situacao}`} aria-live="polite">{estado.mensagem}</p>
        )}
      </section>
    );
  }

  return (
    <section className="painel-dnd" aria-labelledby="titulo-notas">
      <h2 id="titulo-notas">Notas da mesa</h2>
      {texto ? (
        <div className="notas-mesa">{texto}</div>
      ) : (
        <p className="texto-dnd sem-condicao">O mestre ainda não escreveu notas.</p>
      )}
    </section>
  );
}
