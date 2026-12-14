'use client';

import { useActionState } from 'react';
import { realizarDescanso, type EstadoMesa } from './acoes-tempo-real';

const estadoInicial: EstadoMesa = { situacao: 'inicial', mensagem: '' };

/**
 * Opção de descanso do mestre: restaura os usos de todas as magias/poderes com
 * limite nas fichas dos participantes desta sessão (e do mestre, se tiver ficha).
 */
export function PainelDescanso({ sessaoId }: { sessaoId: string }) {
  const [estado, enviar, pendente] = useActionState(realizarDescanso, estadoInicial);

  return (
    <div className="painel-descanso">
      <p className="texto-dnd">
        O descanso restaura todos os usos de magias e poderes com limite controlado das fichas
        dos participantes (e da sua, se tiver ficha). Vida, condições, itens e moedas não mudam.
      </p>
      <form action={enviar} className="acoes-formulario">
        <input type="hidden" name="sessaoId" value={sessaoId} />
        <button type="submit" className="botao-dnd" disabled={pendente}>
          {pendente ? 'Aplicando descanso…' : '🌙 Aplicar descanso'}
        </button>
        {estado.mensagem && (
          <p className={`aviso ${estado.situacao}`} aria-live="polite">{estado.mensagem}</p>
        )}
      </form>
    </div>
  );
}
