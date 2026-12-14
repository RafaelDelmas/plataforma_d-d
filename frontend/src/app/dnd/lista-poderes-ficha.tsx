'use client';

import { useState } from 'react';
import type { ConteudoFicha } from './dados-ficha';

type Poder = ConteudoFicha['powers'][number];

const LIMITE_RESUMO = 240;

function precisaVerMais(descricao: string) {
  const limpo = descricao.trim();
  return [...limpo].length > LIMITE_RESUMO || limpo.split(/\n+/).filter(Boolean).length > 3;
}

/** Lista de magias/poderes com prévia curta e expansão por item. */
export function ListaPoderesFicha({ poderes }: { poderes: Poder[] }) {
  const [abertos, setAbertos] = useState<number[]>([]);

  const longos = poderes.map((poder) => precisaVerMais(poder.description));
  const totalLongos = longos.filter(Boolean).length;
  const comLimite = poderes.filter(
    (poder) => poder.uses.trim().length > 0 || poder.usesMax !== null,
  ).length;
  const todosAbertos = totalLongos > 0
    && poderes.every((_, indice) => !longos[indice] || abertos.includes(indice));

  function alternar(indice: number) {
    setAbertos((atuais) => (
      atuais.includes(indice)
        ? atuais.filter((posicao) => posicao !== indice)
        : [...atuais, indice]
    ));
  }

  function alternarTodos() {
    setAbertos(todosAbertos ? [] : poderes.map((_, indice) => indice).filter((indice) => longos[indice]));
  }

  return (
    <>
      <div className="lista-poderes-topo">
        <p className="resumo-secao">
          {poderes.length} {poderes.length === 1 ? 'registro' : 'registros'}
          {comLimite > 0 ? ` · ${comLimite} com limite de uso` : ''}
        </p>
        {totalLongos > 1 && (
          <button
            type="button"
            className="botao-ver-mais"
            onClick={alternarTodos}
            aria-expanded={todosAbertos}
          >
            {todosAbertos ? 'Recolher tudo' : 'Ver tudo'}
          </button>
        )}
      </div>

      <ul className="lista-poderes">
        {poderes.map((poder, indice) => {
          const aberto = abertos.includes(indice);
          const longo = longos[indice];
          const descricao = poder.description.trim();
          return (
            <li key={indice} className={`poder-ficha${aberto ? ' aberto' : ''}`}>
              <div className="poder-cabecalho">
                <strong>{poder.name.trim() || 'Sem nome'}</strong>
                <div className="poder-selos">
                  {poder.level !== null && <span className="poder-nivel">Nível {poder.level}</span>}
                  {poder.uses.trim() && (
                    <span className="poder-limite" title="Limite de uso">
                      <span aria-hidden="true">⏳</span> {poder.uses}
                    </span>
                  )}
                  {poder.usesMax !== null && (
                    <span
                      className="poder-limite poder-usos-restantes"
                      title="Usos restantes por descanso"
                    >
                      <span aria-hidden="true">🔁</span>{' '}
                      {poder.usesLeft ?? poder.usesMax}/{poder.usesMax} usos
                    </span>
                  )}
                </div>
              </div>
              {descricao && (
                <p
                  id={`poder-descricao-${indice}`}
                  className={`texto-dnd texto-quebrado poder-descricao${longo && !aberto ? ' resumida' : ''}`}
                >
                  {descricao}
                </p>
              )}
              {longo && (
                <button
                  type="button"
                  className="botao-ver-mais poder-ver-mais"
                  onClick={() => alternar(indice)}
                  aria-expanded={aberto}
                  aria-controls={`poder-descricao-${indice}`}
                >
                  {aberto ? 'Ver menos' : 'Ver mais'}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}
