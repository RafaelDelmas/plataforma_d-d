'use client';

import { useEffect, useActionState, useState } from 'react';
import {
  atualizarVida,
  aplicarCondicao,
  removerCondicao,
  type EstadoMesa,
} from './acoes-tempo-real';
import type { LinhaMesa } from './dados-ficha';
import {
  useSocketMesa,
  type EventoCondicaoAdicionada,
  type EventoCondicaoRemovida,
  type EventoVida,
} from './tempo-real/conexao';

const estadoInicial: EstadoMesa = { situacao: 'inicial', mensagem: '' };

const CONDICOES_RAPIDAS = [
  'Caído',
  'Agarrado',
  'Envenenado',
  'Amedrontado',
  'Atordoado',
  'Cego',
  'Invisível',
  'Enfeitiçado',
  'Incapacitado',
  'Sangrando',
  'Concentrado',
];

function faixaVida(percentual: number) {
  if (percentual <= 25) return 'critico';
  if (percentual <= 50) return 'ferido';
  return 'saudavel';
}

type Props = {
  sessaoId: string;
  usuarioId: string;
  isOwner: boolean;
  /** Admin ou isMaster: controla a vida de todos os participantes. */
  mestre?: boolean;
  board: LinhaMesa[];
};

export function PainelMesa({ sessaoId, usuarioId, isOwner, mestre = false, board }: Props) {
  const socket = useSocketMesa();
  const [linhas, setLinhas] = useState(board);
  const [textos, setTextos] = useState<Record<string, string>>({});
  const [ajustes, setAjustes] = useState<Record<string, string>>({});

  const [estadoVida, enviarVida, vidaPendente] = useActionState(atualizarVida, estadoInicial);
  const [estadoCondicao, enviarCondicao, condicaoPendente] = useActionState(aplicarCondicao, estadoInicial);
  const [estadoRemocao, remover, remocaoPendente] = useActionState(removerCondicao, estadoInicial);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- sincroniza com o estado vindo do servidor
  useEffect(() => setLinhas(board), [board]);

  useEffect(() => {
    if (!socket) return;
    const aoVida = (evento: EventoVida) => {
      if (evento.sessaoId !== sessaoId) return;
      setLinhas((atual) => atual.map((linha) => (
        linha.userId === evento.usuarioId
          ? { ...linha, current: evento.current, maximum: evento.maximum }
          : linha
      )));
    };
    const aoAdicionar = (evento: EventoCondicaoAdicionada) => {
      if (evento.sessaoId !== sessaoId) return;
      setLinhas((atual) => atual.map((linha) => (
        linha.userId === evento.condicao.usuarioId
          ? {
              ...linha,
              conditions: linha.conditions.some((condicao) => condicao.id === evento.condicao.id)
                ? linha.conditions
                : [...linha.conditions, evento.condicao],
            }
          : linha
      )));
    };
    const aoRemover = (evento: EventoCondicaoRemovida) => {
      if (evento.sessaoId !== sessaoId) return;
      setLinhas((atual) => atual.map((linha) => (
        linha.userId === evento.usuarioId
          ? { ...linha, conditions: linha.conditions.filter((condicao) => condicao.id !== evento.condicaoId) }
          : linha
      )));
    };
    socket.on('mesa:vida', aoVida);
    socket.on('mesa:condicao-adicionada', aoAdicionar);
    socket.on('mesa:condicao-removida', aoRemover);
    return () => {
      socket.off('mesa:vida', aoVida);
      socket.off('mesa:condicao-adicionada', aoAdicionar);
      socket.off('mesa:condicao-removida', aoRemover);
    };
  }, [socket, sessaoId]);

  return (
    <div className="mesa-viva">
      {linhas.map((linha) => {
        const semFolha = linha.maximum <= 0;
        const podeVida = isOwner || mestre || linha.userId === usuarioId;
        const podeCondicionar = isOwner;
        const percentual = semFolha ? 0 : Math.min(100, Math.max(0, Math.round((linha.current / linha.maximum) * 100)));
        const ajusteBruto = ajustes[linha.userId] ?? '5';
        const ajuste = Number.parseInt(ajusteBruto, 10);
        const valorPersonalizado = Number.isFinite(ajuste) && ajuste > 0 ? Math.min(999, ajuste) : 0;

        return (
          <div key={linha.userId} className="linha-mesa">
            <span className="detalhes-ficha">
              <strong>{linha.name}</strong>
              <small>{linha.userId === usuarioId ? 'Você' : 'Jogador'}</small>
            </span>

            {podeVida && !semFolha ? (
              <form action={enviarVida} className="controle-vida">
                <input type="hidden" name="usuarioId" value={linha.userId} />
                <input type="hidden" name="sessaoId" value={sessaoId} />
                <button type="submit" name="valor" value={Math.max(0, linha.current - 10)} disabled={vidaPendente}>
                  −10
                </button>
                <button type="submit" name="valor" value={Math.max(0, linha.current - 5)} disabled={vidaPendente}>
                  −5
                </button>
                <button type="submit" name="valor" value={Math.max(0, linha.current - 1)} disabled={vidaPendente}>
                  −1
                </button>
                <span className="valor-vida">{linha.current} / {linha.maximum}</span>
                <button
                  type="submit"
                  name="valor"
                  value={Math.min(linha.maximum, linha.current + 1)}
                  disabled={vidaPendente}
                >
                  +1
                </button>
                <button
                  type="submit"
                  name="valor"
                  value={Math.min(linha.maximum, linha.current + 5)}
                  disabled={vidaPendente}
                >
                  +5
                </button>
                <button
                  type="submit"
                  name="valor"
                  value={Math.min(linha.maximum, linha.current + 10)}
                  disabled={vidaPendente}
                >
                  +10
                </button>
              </form>
            ) : (
              <span className="valor-vida">{semFolha ? '—' : `${linha.current} / ${linha.maximum}`}</span>
            )}

            {!semFolha && (
              <div className="barra-vida-bloco">
                <div className="barra-vida-rotulo">
                  <span>Barra de vida</span>
                  <span>{percentual}%</span>
                </div>
                <div
                  className={`barra-vida ${faixaVida(percentual)}`}
                  role="img"
                  aria-label={`Barra de vida de ${linha.name}: ${linha.current} de ${linha.maximum} (${percentual}%)`}
                >
                  <span style={{ width: `${percentual}%` }} />
                </div>
              </div>
            )}

            {podeVida && !semFolha && (
              <div className="vida-personalizada">
                <label className="vida-personalizada-campo" htmlFor={`ajuste-vida-${linha.userId}`}>
                  <span>Valor personalizado</span>
                  <input
                    id={`ajuste-vida-${linha.userId}`}
                    type="number"
                    min={1}
                    max={999}
                    value={ajusteBruto}
                    onChange={(evento) => {
                      const valor = evento.target.value;
                      setAjustes((atual) => ({ ...atual, [linha.userId]: valor }));
                    }}
                  />
                </label>
                <form action={enviarVida}>
                  <input type="hidden" name="usuarioId" value={linha.userId} />
                  <input type="hidden" name="sessaoId" value={sessaoId} />
                  <input
                    type="hidden"
                    name="valor"
                    value={Math.max(0, linha.current - valorPersonalizado)}
                  />
                  <button type="submit" disabled={vidaPendente || valorPersonalizado === 0}>
                    − Remover
                  </button>
                </form>
                <form action={enviarVida}>
                  <input type="hidden" name="usuarioId" value={linha.userId} />
                  <input type="hidden" name="sessaoId" value={sessaoId} />
                  <input
                    type="hidden"
                    name="valor"
                    value={Math.min(linha.maximum, linha.current + valorPersonalizado)}
                  />
                  <button type="submit" disabled={vidaPendente || valorPersonalizado === 0}>
                    + Adicionar
                  </button>
                </form>
              </div>
            )}

            <div className="condicoes-linha">
              {linha.conditions.length === 0 && (
                <span className="texto-dnd sem-condicao">Sem condições</span>
              )}
              {linha.conditions.map((condicao) => (
                <span key={condicao.id} className="chip-condicao">
                  {condicao.text}
                  {isOwner && (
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
                  )}
                </span>
              ))}

              {podeCondicionar && (
                <form
                  action={enviarCondicao}
                  className="formulario-condicao"
                >
                  <input type="hidden" name="sessaoId" value={sessaoId} />
                  <input type="hidden" name="usuarioId" value={linha.userId} />
                  <input
                    name="text"
                    maxLength={200}
                    placeholder={linha.userId === usuarioId ? 'Sua condição' : `Condição de ${linha.name}`}
                    required
                    value={textos[linha.userId] ?? ''}
                    onChange={(evento) => setTextos((atual) => ({ ...atual, [linha.userId]: evento.target.value }))}
                  />
                  <button type="submit" className="botao-dnd" disabled={condicaoPendente}>
                    Aplicar
                  </button>
                </form>
              )}

              {podeCondicionar && (
                <form action={enviarCondicao} className="condicoes-rapidas">
                  <input type="hidden" name="sessaoId" value={sessaoId} />
                  <input type="hidden" name="usuarioId" value={linha.userId} />
                  {CONDICOES_RAPIDAS.map((condicao) => (
                    <button
                      key={condicao}
                      type="submit"
                      name="text"
                      value={condicao}
                      disabled={condicaoPendente}
                    >
                      {condicao}
                    </button>
                  ))}
                </form>
              )}
            </div>
          </div>
        );
      })}

      {estadoVida.mensagem && (
        <p className={`aviso ${estadoVida.situacao}`} aria-live="polite">{estadoVida.mensagem}</p>
      )}
      {estadoCondicao.mensagem && (
        <p className={`aviso ${estadoCondicao.situacao}`} aria-live="polite">{estadoCondicao.mensagem}</p>
      )}
      {estadoRemocao.mensagem && (
        <p className={`aviso ${estadoRemocao.situacao}`} aria-live="polite">{estadoRemocao.mensagem}</p>
      )}
    </div>
  );
}
