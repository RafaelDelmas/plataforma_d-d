'use client';

import { useEffect, useActionState, useState } from 'react';
import { avancarIniciativa, limparIniciativa, salvarIniciativa, type EstadoMesa } from './acoes-tempo-real';
import type { IniciativaMesa, ItemIniciativa } from './dados-ficha';
import { useSocketMesa, type EventoIniciativa } from './tempo-real/conexao';

const estadoInicial: EstadoMesa = { situacao: 'inicial', mensagem: '' };

type Props = {
  sessaoId: string;
  isOwner: boolean;
  iniciativa: IniciativaMesa;
};

export function PainelIniciativa({ sessaoId, isOwner, iniciativa }: Props) {
  const socket = useSocketMesa();
  const [lista, setLista] = useState<ItemIniciativa[]>(iniciativa?.ordem ?? []);
  const [turno, setTurno] = useState(iniciativa?.turno ?? 0);
  const [nome, setNome] = useState('');
  const [valor, setValor] = useState('10');

  const [estadoSalvar, salvar, salvarPendente] = useActionState(salvarIniciativa, estadoInicial);
  const [estadoAvancar, avancar, avancarPendente] = useActionState(avancarIniciativa, estadoInicial);
  const [estadoLimpar, limpar, limparPendente] = useActionState(limparIniciativa, estadoInicial);

  useEffect(() => {
    setLista(iniciativa?.ordem ?? []);
    setTurno(iniciativa?.turno ?? 0);
  }, [iniciativa]);

  useEffect(() => {
    if (!socket) return;
    const aoIniciativa = (evento: EventoIniciativa) => {
      if (evento.sessaoId !== sessaoId) return;
      setLista(evento.initiative?.ordem ?? []);
      setTurno(evento.initiative?.turno ?? 0);
    };
    socket.on('mesa:iniciativa', aoIniciativa);
    return () => {
      socket.off('mesa:iniciativa', aoIniciativa);
    };
  }, [socket, sessaoId]);

  function adicionar() {
    const texto = nome.trim();
    const numero = Number.parseInt(valor, 10);
    if (!texto || !Number.isFinite(numero) || numero < -999 || numero > 999) return;
    setLista((atual) => [...atual, { nome: texto, valor: numero }]);
    setNome('');
  }

  function rolarValor() {
    const numero = Math.floor(Math.random() * 20) + 1;
    setValor(String(numero));
  }

  const avisos = [estadoSalvar, estadoAvancar, estadoLimpar].filter((estado) => estado.mensagem);

  return (
    <section className="painel-dnd" aria-labelledby="titulo-iniciativa">
      <h2 id="titulo-iniciativa">
        Iniciativa <span className="chip-status active">ao vivo</span>
      </h2>
      <p className="texto-dnd">
        Ordem de combate atualizada em tempo real para toda a mesa.
        {isOwner ? ' Monte a lista e avance o turno; todos acompanham.' : ' Acompanhe a vez de cada um.'}
      </p>

      {lista.length === 0 ? (
        <p className="texto-dnd sem-condicao">
          {isOwner
            ? 'Sem iniciativa. Adicione os participantes e salve a ordem.'
            : 'O mestre ainda não definiu a iniciativa.'}
        </p>
      ) : (
        <ol className="lista-iniciativa">
          {lista.map((item, indice) => (
            <li key={`${item.nome}-${indice}`} className={indice === turno ? 'atual' : undefined}>
              <span className="valor-iniciativa">{item.valor}</span>
              <span className="nome-iniciativa">{item.nome}</span>
              {indice === turno && <span className="chip-status active">vez</span>}
              {isOwner && (
                <button
                  type="button"
                  className="remover-iniciativa"
                  onClick={() => setLista((atual) => atual.filter((_, i) => i !== indice))}
                  aria-label={`Remover ${item.nome} da iniciativa`}
                >
                  ×
                </button>
              )}
            </li>
          ))}
        </ol>
      )}

      {isOwner && (
        <>
          <div className="linha-iniciativa">
            <input
              placeholder="Ex.: Goblin"
              maxLength={80}
              aria-label="Nome na iniciativa"
              value={nome}
              onChange={(evento) => setNome(evento.target.value)}
            />
            <input
              type="number"
              min={-999}
              max={999}
              aria-label="Valor de iniciativa"
              value={valor}
              onChange={(evento) => setValor(evento.target.value)}
            />
            <button
              type="button"
              className="botao-dnd-secundario rolar-iniciativa"
              onClick={rolarValor}
              title="Rolar 1d20"
              aria-label="Rolar 1d20 para a iniciativa"
            >
              🎲 d20
            </button>
            <button type="button" className="botao-dnd" onClick={adicionar}>
              Adicionar
            </button>
          </div>

          <div className="controles-iniciativa">
            <form action={salvar}>
              <input type="hidden" name="sessaoId" value={sessaoId} />
              <input type="hidden" name="ordem" value={JSON.stringify(lista)} />
              <button type="submit" className="botao-dnd" disabled={salvarPendente || lista.length === 0}>
                Salvar ordem
              </button>
            </form>
            <form action={avancar}>
              <input type="hidden" name="sessaoId" value={sessaoId} />
              <button type="submit" disabled={avancarPendente || lista.length === 0}>
                Próximo turno
              </button>
            </form>
            <form action={limpar}>
              <input type="hidden" name="sessaoId" value={sessaoId} />
              <button type="submit" disabled={limparPendente || (!lista.length && !iniciativa)}>
                Zerar
              </button>
            </form>
          </div>

          {avisos.map((estado) => (
            <p key={estado.mensagem} className={`aviso ${estado.situacao}`} aria-live="polite">
              {estado.mensagem}
            </p>
          ))}
        </>
      )}
    </section>
  );
}
