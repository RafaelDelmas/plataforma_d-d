'use client';

import { useEffect, useActionState, useState } from 'react';
import { atualizarVida, type EstadoMesa } from './acoes-tempo-real';
import type { Condicao } from './dados-ficha';
import { useSocketMesa, type EventoCondicaoAdicionada, type EventoCondicaoRemovida, type EventoVida } from './tempo-real/conexao';

const estadoInicial: EstadoMesa = { situacao: 'inicial', mensagem: '' };

type Props = {
  sessaoId: string;
  sessaoNome: string;
  usuarioId: string;
  vida: { current: number; maximum: number };
  condicoes: Condicao[];
};

export function PainelVida({ sessaoId, sessaoNome, usuarioId, vida, condicoes }: Props) {
  const socket = useSocketMesa();
  const [atual, setAtual] = useState(vida);
  const [lista, setLista] = useState(condicoes);
  const [ajuste, setAjuste] = useState('5');

  const [estadoVida, enviarVida, vidaPendente] = useActionState(atualizarVida, estadoInicial);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- sincroniza com o estado vindo do servidor
  useEffect(() => setAtual(vida), [vida]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- sincroniza com o estado vindo do servidor
  useEffect(() => setLista(condicoes), [condicoes]);

  useEffect(() => {
    if (!socket) return;
    const aoVida = (evento: EventoVida) => {
      if (evento.sessaoId === sessaoId && evento.usuarioId === usuarioId) {
        setAtual({ current: evento.current, maximum: evento.maximum });
      }
    };
    const aoAdicionar = (evento: EventoCondicaoAdicionada) => {
      if (evento.sessaoId === sessaoId && evento.condicao.usuarioId === usuarioId) {
        setLista((atualLista) => (
          atualLista.some((condicao) => condicao.id === evento.condicao.id)
            ? atualLista
            : [...atualLista, evento.condicao]
        ));
      }
    };
    const aoRemover = (evento: EventoCondicaoRemovida) => {
      if (evento.sessaoId === sessaoId && evento.usuarioId === usuarioId) {
        setLista((atualLista) => atualLista.filter((condicao) => condicao.id !== evento.condicaoId));
      }
    };
    socket.on('mesa:vida', aoVida);
    socket.on('mesa:condicao-adicionada', aoAdicionar);
    socket.on('mesa:condicao-removida', aoRemover);
    return () => {
      socket.off('mesa:vida', aoVida);
      socket.off('mesa:condicao-adicionada', aoAdicionar);
      socket.off('mesa:condicao-removida', aoRemover);
    };
  }, [socket, sessaoId, usuarioId]);

  const semFolha = atual.maximum <= 0;
  const numeroAjuste = Number.parseInt(ajuste, 10);
  const valorPersonalizado = Number.isFinite(numeroAjuste) && numeroAjuste > 0 ? Math.min(999, numeroAjuste) : 0;

  return (
    <section className="painel-dnd" aria-labelledby="titulo-vida">
      <h2 id="titulo-vida">
        Vida na mesa <span className="chip-status active">ao vivo</span>
      </h2>
      <p className="texto-dnd">
        Sessão <strong>{sessaoNome}</strong> em andamento. Vida e condições chegam ao mestre em tempo real.
      </p>

      <div className="linha-vida">
        {semFolha ? (
          <span className="valor-vida">—</span>
        ) : (
          <>
            <form action={enviarVida} className="controle-vida">
              <input type="hidden" name="usuarioId" value={usuarioId} />
              <input type="hidden" name="sessaoId" value={sessaoId} />
              <button type="submit" name="valor" value={Math.max(0, atual.current - 5)} disabled={vidaPendente}>
                −5
              </button>
              <button type="submit" name="valor" value={Math.max(0, atual.current - 1)} disabled={vidaPendente}>
                −1
              </button>
              <span className="valor-vida">{atual.current} / {atual.maximum}</span>
              <button
                type="submit"
                name="valor"
                value={Math.min(atual.maximum, atual.current + 1)}
                disabled={vidaPendente}
              >
                +1
              </button>
              <button
                type="submit"
                name="valor"
                value={Math.min(atual.maximum, atual.current + 5)}
                disabled={vidaPendente}
              >
                +5
              </button>
            </form>

            <form action={enviarVida} className="controle-vida">
              <input type="hidden" name="usuarioId" value={usuarioId} />
              <input type="hidden" name="sessaoId" value={sessaoId} />
              <input
                type="number"
                name="valor"
                min={0}
                max={atual.maximum}
                defaultValue={atual.current}
                key={atual.current}
                aria-label="Definir pontos de vida"
              />
              <button type="submit" disabled={vidaPendente}>Definir</button>
            </form>

            <div className="vida-personalizada">
              <label className="vida-personalizada-campo" htmlFor="ajuste-vida-minha-ficha">
                <span>Valor personalizado</span>
                <input
                  id="ajuste-vida-minha-ficha"
                  type="number"
                  min={1}
                  max={999}
                  value={ajuste}
                  onChange={(evento) => setAjuste(evento.target.value)}
                />
              </label>
              <form action={enviarVida}>
                <input type="hidden" name="usuarioId" value={usuarioId} />
                <input type="hidden" name="sessaoId" value={sessaoId} />
                <input
                  type="hidden"
                  name="valor"
                  value={Math.max(0, atual.current - valorPersonalizado)}
                />
                <button type="submit" disabled={vidaPendente || valorPersonalizado === 0}>
                  − Remover
                </button>
              </form>
              <form action={enviarVida}>
                <input type="hidden" name="usuarioId" value={usuarioId} />
                <input type="hidden" name="sessaoId" value={sessaoId} />
                <input
                  type="hidden"
                  name="valor"
                  value={Math.min(atual.maximum, atual.current + valorPersonalizado)}
                />
                <button type="submit" disabled={vidaPendente || valorPersonalizado === 0}>
                  + Adicionar
                </button>
              </form>
            </div>
          </>
        )}
      </div>
      {estadoVida.mensagem && (
        <p className={`aviso ${estadoVida.situacao}`} aria-live="polite">{estadoVida.mensagem}</p>
      )}

      <p className="subtitulo-dnd">Condições</p>
      <div className="condicoes-linha">
        {lista.length === 0 && <span className="texto-dnd sem-condicao">Nenhuma condição ativa.</span>}
        {lista.map((condicao) => (
          <span key={condicao.id} className="chip-condicao">
            {condicao.text}
          </span>
        ))}
      </div>
      <p className="ajuda-campo">
        O mestre aplica e remove as condições da mesa.
      </p>
    </section>
  );
}
