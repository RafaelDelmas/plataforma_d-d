'use client';

import { useEffect, useActionState, useState } from 'react';
import { atualizarVida, aplicarCondicao, removerCondicao, type EstadoMesa } from './acoes-tempo-real';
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
  const [texto, setTexto] = useState('');

  const [estadoVida, enviarVida, vidaPendente] = useActionState(atualizarVida, estadoInicial);
  const [estadoCondicao, enviarCondicao, condicaoPendente] = useActionState(aplicarCondicao, estadoInicial);
  const [estadoRemocao, remover, remocaoPendente] = useActionState(removerCondicao, estadoInicial);

  useEffect(() => setAtual(vida), [vida]);
  useEffect(() => setLista(condicoes), [condicoes]);
  useEffect(() => {
    if (estadoCondicao.situacao === 'sucesso') setTexto('');
  }, [estadoCondicao]);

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
            <form action={remover}>
              <input type="hidden" name="sessaoId" value={sessaoId} />
              <input type="hidden" name="condicaoId" value={condicao.id} />
              <button
                type="submit"
                disabled={remocaoPendente}
                aria-label={`Remover condição ${condicao.text}`}
              >
                ×
              </button>
            </form>
          </span>
        ))}
      </div>

      <form action={enviarCondicao} className="formulario-condicao">
        <input type="hidden" name="sessaoId" value={sessaoId} />
        <input type="hidden" name="usuarioId" value={usuarioId} />
        <input
          name="text"
          maxLength={200}
          placeholder="Ex.: envenenado"
          required
          value={texto}
          onChange={(evento) => setTexto(evento.target.value)}
        />
        <button type="submit" className="botao-dnd" disabled={condicaoPendente}>
          Aplicar
        </button>
      </form>
      {estadoCondicao.mensagem && (
        <p className={`aviso ${estadoCondicao.situacao}`} aria-live="polite">{estadoCondicao.mensagem}</p>
      )}
      {estadoRemocao.mensagem && (
        <p className={`aviso ${estadoRemocao.situacao}`} aria-live="polite">{estadoRemocao.mensagem}</p>
      )}
    </section>
  );
}
