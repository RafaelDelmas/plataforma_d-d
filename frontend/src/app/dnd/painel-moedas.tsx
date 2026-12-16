'use client';

import { useEffect, useState, useActionState } from 'react';
import { salvarMoedas, type EstadoFicha } from './acoes-ficha';
import type { Moedas } from './dados-ficha';

const estadoInicial: EstadoFicha = { situacao: 'inicial', mensagem: '' };

function formatarQuantidade(valor: number) {
  return valor.toLocaleString('pt-BR');
}

/**
 * Seção separada de moedas da ficha: apenas peças de ouro (PO) e prata (PP).
 * Durante a sessão ativa o jogador edita direto (sem aprovação); fora dela
 * apenas visualiza — a edição completa passa pelo formulário da ficha.
 */
export function PainelMoedas({ moedas, podeEditar = false }: { moedas: Moedas; podeEditar?: boolean }) {
  const [ouro, setOuro] = useState(String(moedas.gold));
  const [prata, setPrata] = useState(String(moedas.silver));
  const [estado, enviar, pendente] = useActionState<EstadoFicha, FormData>(salvarMoedas, estadoInicial);

  // Sincroniza com o estado vindo do servidor (polling, socket ou revalidação).
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sincroniza com o estado vindo do servidor
    setOuro(String(moedas.gold));
    setPrata(String(moedas.silver));
  }, [moedas.gold, moedas.silver]);

  if (!podeEditar) {
    return (
      <dl className="moedas-visualizacao">
        <div className="moeda-cartao moeda-ouro">
          <dt><span aria-hidden="true">🪙</span> Peças de ouro</dt>
          <dd>{formatarQuantidade(moedas.gold)} <small>PO</small></dd>
        </div>
        <div className="moeda-cartao moeda-prata">
          <dt><span aria-hidden="true">🥈</span> Peças de prata</dt>
          <dd>{formatarQuantidade(moedas.silver)} <small>PP</small></dd>
        </div>
      </dl>
    );
  }

  return (
    <>
      <form action={enviar} className="moedas-edicao">
        <label className="moeda-campo moeda-ouro">
          <span className="moeda-simbolo" aria-hidden="true">🪙</span>
          <span className="moeda-rotulo">Peças de ouro (PO)</span>
          <input
            name="gold"
            type="number"
            min={0}
            max={99999999}
            step={1}
            inputMode="numeric"
            value={ouro}
            onChange={(evento) => setOuro(evento.target.value)}
            disabled={pendente}
            aria-label="Peças de ouro"
          />
        </label>
        <label className="moeda-campo moeda-prata">
          <span className="moeda-simbolo" aria-hidden="true">🥈</span>
          <span className="moeda-rotulo">Peças de prata (PP)</span>
          <input
            name="silver"
            type="number"
            min={0}
            max={99999999}
            step={1}
            inputMode="numeric"
            value={prata}
            onChange={(evento) => setPrata(evento.target.value)}
            disabled={pendente}
            aria-label="Peças de prata"
          />
        </label>
        <button type="submit" className="botao-dnd moedas-salvar" disabled={pendente}>
          {pendente ? 'Salvando…' : 'Salvar moedas'}
        </button>
        {estado.mensagem && (
          <p className={`aviso ${estado.situacao}`} aria-live="polite">{estado.mensagem}</p>
        )}
      </form>
      <dl className="moedas-visualizacao moedas-impressao">
        <div className="moeda-cartao moeda-ouro">
          <dt><span aria-hidden="true">🪙</span> Peças de ouro</dt>
          <dd>{formatarQuantidade(moedas.gold)} <small>PO</small></dd>
        </div>
        <div className="moeda-cartao moeda-prata">
          <dt><span aria-hidden="true">🥈</span> Peças de prata</dt>
          <dd>{formatarQuantidade(moedas.silver)} <small>PP</small></dd>
        </div>
      </dl>
    </>
  );
}
