'use client';

import { useState } from 'react';
import type { ConteudoFicha } from './dados-ficha';

type Poder = ConteudoFicha['powers'][number];

const LIMITE_RESUMO = 240;

function precisaVerMais(descricao: string) {
  const limpo = descricao.trim();
  return [...limpo].length > LIMITE_RESUMO || limpo.split(/\n+/).filter(Boolean).length > 3;
}

function normalizarBusca(valor: string) {
  return valor
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

/** Lista de magias/poderes com filtro por nome/nível, prévia curta e expansão por item. */
export function ListaPoderesFicha({ poderes }: { poderes: Poder[] }) {
  const [abertos, setAbertos] = useState<number[]>([]);
  const [busca, setBusca] = useState('');
  const [nivel, setNivel] = useState('todos');

  const longos = poderes.map((poder) => precisaVerMais(poder.description));
  const niveis = Array.from(new Set(
    poderes
      .map((poder) => poder.level)
      .filter((valor): valor is number => typeof valor === 'number' && Number.isFinite(valor)),
  )).sort((a, b) => a - b);
  const temSemNivel = poderes.some((poder) => poder.level === null);
  const buscaNormalizada = normalizarBusca(busca);
  const nivelSelecionado = nivel === 'sem' ? null : nivel === 'todos' ? undefined : Number(nivel);

  const visiveis = poderes
    .map((poder, indice) => ({ poder, indice }))
    .filter(({ poder }) => {
      const porNivel = nivelSelecionado === undefined
        ? true
        : nivelSelecionado === null
          ? poder.level === null
          : poder.level === nivelSelecionado;
      const porNome = !buscaNormalizada
        || normalizarBusca(poder.name).includes(buscaNormalizada);
      return porNivel && porNome;
    });
  const indicesVisiveis = new Set(visiveis.map(({ indice }) => indice));
  const indicesLongosVisiveis = visiveis
    .filter(({ indice }) => longos[indice])
    .map(({ indice }) => indice);
  const filtroAtivo = buscaNormalizada.length > 0 || nivel !== 'todos';

  const comLimite = visiveis.filter(({ poder }) =>
    poder.uses.trim().length > 0 || poder.usesMax !== null,
  ).length;
  const todosAbertos = indicesLongosVisiveis.length > 0
    && indicesLongosVisiveis.every((indice) => abertos.includes(indice));

  function alternar(indice: number) {
    setAbertos((atuais) => (
      atuais.includes(indice)
        ? atuais.filter((posicao) => posicao !== indice)
        : [...atuais, indice]
    ));
  }

  function alternarTodos() {
    if (todosAbertos) {
      setAbertos((atuais) => atuais.filter((indice) => !indicesVisiveis.has(indice)));
    } else {
      setAbertos((atuais) => Array.from(new Set([...atuais, ...indicesLongosVisiveis])));
    }
  }

  function limparFiltro() {
    setBusca('');
    setNivel('todos');
  }

  return (
    <>
      <div className="filtro-poderes" role="search" aria-label="Filtrar magias, habilidades e poderes">
        <label className="campo-filtro campo-filtro-busca">
          <span>Pesquisar por nome</span>
          <input
            type="search"
            value={busca}
            placeholder="Ex.: bola de fogo"
            aria-label="Pesquisar magias e poderes por nome"
            onChange={(evento) => setBusca(evento.target.value)}
          />
        </label>
        <label className="campo-filtro campo-filtro-nivel">
          <span>Nível</span>
          <select
            value={nivel}
            aria-label="Filtrar magias e poderes por nível"
            onChange={(evento) => setNivel(evento.target.value)}
          >
            <option value="todos">Todos os níveis</option>
            {niveis.map((valor) => (
              <option key={valor} value={String(valor)}>Nível {valor}</option>
            ))}
            {temSemNivel && <option value="sem">Sem nível</option>}
          </select>
        </label>
        {filtroAtivo && (
          <button type="button" className="botao-ver-mais filtro-limpar" onClick={limparFiltro}>
            Limpar filtro
          </button>
        )}
      </div>

      <div className="lista-poderes-topo">
        <p className="resumo-secao" aria-live="polite">
          <span className={filtroAtivo ? 'resumo-filtrado' : undefined}>
            {filtroAtivo
              ? `${visiveis.length} de ${poderes.length} ${poderes.length === 1 ? 'registro' : 'registros'}`
              : `${poderes.length} ${poderes.length === 1 ? 'registro' : 'registros'}`}
            {comLimite > 0 ? ` · ${comLimite} com limite de uso` : ''}
          </span>
          {filtroAtivo && (
            <span className="resumo-impressao">
              {`${poderes.length} ${poderes.length === 1 ? 'registro' : 'registros'}`}
            </span>
          )}
        </p>
        {indicesLongosVisiveis.length > 1 && (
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

      {visiveis.length === 0 && (
        <div className="estado-vazio filtro-poderes-vazio">
          <strong>Nenhuma magia ou poder encontrado.</strong>
          <span>Tente outro nome ou nível, ou limpe o filtro.</span>
        </div>
      )}

      <ul className="lista-poderes">
        {poderes.map((poder, indice) => {
          const visivel = indicesVisiveis.has(indice);
          const aberto = abertos.includes(indice);
          const longo = longos[indice];
          const descricao = poder.description.trim();
          return (
            <li
              key={indice}
              className={`poder-ficha${aberto ? ' aberto' : ''}`}
              hidden={!visivel}
            >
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
