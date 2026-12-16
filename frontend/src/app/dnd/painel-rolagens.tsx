'use client';

import { useEffect, useActionState, useState } from 'react';
import { rolar, type EstadoMesa } from './acoes-tempo-real';
import type { ModoRolagem, Rolagem } from './dados-ficha';
import { useSocketMesa, type EventoRolagem } from './tempo-real/conexao';

const estadoInicial: EstadoMesa = { situacao: 'inicial', mensagem: '' };

const dados = [20, 100, 12, 10, 8, 6, 4];
const LIMITE_HISTORICO = 8;

function formatarHora(iso: string) {
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) return '';
  return data.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

function descreverDataHora(iso: string) {
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) return '';
  return data.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'medium' });
}

function rotuloModificador(modifier: number) {
  if (modifier === 0) return '';
  return modifier > 0 ? `+${modifier}` : `${modifier}`;
}

function rotuloModo(mode: ModoRolagem) {
  if (mode === 'advantage') return 'vantagem';
  if (mode === 'disadvantage') return 'desvantagem';
  return '';
}

function classeResultado(rolagem: Rolagem) {
  if (rolagem.result === rolagem.faces) return 'critico';
  if (rolagem.result === 1) return 'fumble';
  return 'normal';
}

type Props = {
  sessaoId: string;
  rolagens: Rolagem[];
};

export function PainelRolagens({ sessaoId, rolagens }: Props) {
  const socket = useSocketMesa();
  const [lista, setLista] = useState(() => rolagens.slice(0, LIMITE_HISTORICO));

  const [estado, enviar, pendente] = useActionState(rolar, estadoInicial);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- sincroniza com o estado vindo do servidor
  useEffect(() => setLista(rolagens.slice(0, LIMITE_HISTORICO)), [rolagens]);

  useEffect(() => {
    if (!socket) return;
    const aoRolagem = (evento: EventoRolagem) => {
      if (evento.sessaoId !== sessaoId) return;
      setLista((atual) => (
        atual.some((rolagem) => rolagem.id === evento.roll.id)
          ? atual
          : [evento.roll, ...atual].slice(0, LIMITE_HISTORICO)
      ));
    };
    socket.on('mesa:rolagem', aoRolagem);
    return () => {
      socket.off('mesa:rolagem', aoRolagem);
    };
  }, [socket, sessaoId]);

  return (
    <section className="painel-dnd" aria-labelledby="titulo-rolagens">
      <h2 id="titulo-rolagens">
        Rolagens <span className="chip-status active">ao vivo</span>
      </h2>
      <p className="texto-dnd">
        O dado rola no servidor e o resultado chega a mesa inteira na hora.
      </p>

      {lista[0] && (
        <div className={`destaque-rolagem ${classeResultado(lista[0])}`} aria-live="polite">
          <span className="destaque-rolagem-nome">{lista[0].name}</span>
          <span className="destaque-rolagem-dado">
            d{lista[0].faces}
            {rotuloModificador(lista[0].modifier)}
            {rotuloModo(lista[0].mode) && ` · ${rotuloModo(lista[0].mode)}`}
          </span>
          <strong className="destaque-rolagem-total">{lista[0].total}</strong>
          <small>dado: {lista[0].result}</small>
          {formatarHora(lista[0].createdAt) && (
            <time
              className="hora-rolagem destaque-rolagem-hora"
              dateTime={lista[0].createdAt}
              title={`Rolado em ${descreverDataHora(lista[0].createdAt)}`}
            >
              {formatarHora(lista[0].createdAt)}
            </time>
          )}
        </div>
      )}

      <form action={enviar} className="formulario-rolagem">
        <input type="hidden" name="sessaoId" value={sessaoId} />
        <label htmlFor="modificador-rolagem">Modificador</label>
        <input
          id="modificador-rolagem"
          type="number"
          name="modifier"
          min={-99}
          max={99}
          defaultValue={0}
        />
        <fieldset className="modo-rolagem">
          <legend>Modo</legend>
          <label>
            <input type="radio" name="mode" value="normal" defaultChecked />
            Normal
          </label>
          <label>
            <input type="radio" name="mode" value="advantage" />
            Vantagem
          </label>
          <label>
            <input type="radio" name="mode" value="disadvantage" />
            Desvantagem
          </label>
        </fieldset>
        {dados.map((faces) => (
          <button key={faces} type="submit" name="faces" value={faces} disabled={pendente}>
            d{faces}
          </button>
        ))}
      </form>
      {estado.mensagem && (
        <p className={`aviso ${estado.situacao}`} aria-live="polite">{estado.mensagem}</p>
      )}

      <ul className="lista-rolagens" aria-label="Últimas 8 rolagens da sessão">
        {lista.length === 0 && (
          <li className="texto-dnd sem-condicao">Nenhuma rolagem ainda.</li>
        )}
        {lista.map((rolagem) => (
          <li
            key={rolagem.id}
            className={
              rolagem.result === rolagem.faces
                ? 'critico'
                : rolagem.result === 1
                  ? 'fumble'
                  : undefined
            }
          >
            <strong>{rolagem.name}</strong>
            <span className="detalhe-rolagem">
              d{rolagem.faces}{rotuloModificador(rolagem.modifier)}
              {rotuloModo(rolagem.mode) && ` · ${rotuloModo(rolagem.mode)}`}
            </span>
            <span className="valor-rolagem">{rolagem.total}</span>
            <small>dado: {rolagem.result}</small>
            {formatarHora(rolagem.createdAt) && (
              <time
                className="hora-rolagem"
                dateTime={rolagem.createdAt}
                title={`Rolado em ${descreverDataHora(rolagem.createdAt)}`}
              >
                {formatarHora(rolagem.createdAt)}
              </time>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
