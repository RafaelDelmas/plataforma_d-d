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

/** Lista de magias/poderes com filtro por nome/nível, agrupamento opcional em sanfonas por nível. */
export function ListaPoderesFicha({ poderes }: { poderes: Poder[] }) {
  const [abertos, setAbertos] = useState<number[]>([]);
  const [busca, setBusca] = useState('');
  const [nivel, setNivel] = useState('todos');
  const [agrupar, setAgrupar] = useState(false);
  const [gruposAbertos, setGruposAbertos] = useState<string[]>([]);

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

  const grupos: { chave: string; nivel: number | null; rotulo: string; itens: { poder: Poder; indice: number }[] }[] = [];
  const porNivel = new Map<number | null, { poder: Poder; indice: number }[]>();
  poderes.forEach((poder, indice) => {
    const chaveNivel = typeof poder.level === 'number' ? poder.level : null;
    const lista = porNivel.get(chaveNivel);
    if (lista) lista.push({ poder, indice });
    else porNivel.set(chaveNivel, [{ poder, indice }]);
  });
  const niveisOrdenados = Array.from(porNivel.keys()).sort((a, b) => {
    if (a === null) return 1;
    if (b === null) return -1;
    return a - b;
  });
  for (const valorNivel of niveisOrdenados) {
    const itens = porNivel.get(valorNivel) ?? [];
    grupos.push({
      chave: valorNivel === null ? 'sem-nivel' : `nivel-${valorNivel}`,
      nivel: valorNivel,
      rotulo: valorNivel === null ? 'Sem nível' : `Nível ${valorNivel}`,
      itens,
    });
  }
  const gruposVisiveis = grupos.filter((grupo) =>
    grupo.itens.some(({ indice }) => indicesVisiveis.has(indice)),
  );
  const todosGruposAbertos = gruposVisiveis.length > 0
    && gruposVisiveis.every((grupo) => gruposAbertos.includes(grupo.chave));
  const algumGrupoAberto = gruposVisiveis.some((grupo) => gruposAbertos.includes(grupo.chave));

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

  function abrirGruposComFiltro(termo: string, valorNivel: string) {
    const termoNormalizado = normalizarBusca(termo);
    const filtroNivel = valorNivel === 'sem' ? null : valorNivel === 'todos' ? undefined : Number(valorNivel);
    const chaves = grupos
      .filter((grupo) =>
        grupo.itens.some(({ poder }) => {
          const porNivel = filtroNivel === undefined
            ? true
            : filtroNivel === null
              ? poder.level === null
              : poder.level === filtroNivel;
          const porNome = !termoNormalizado
            || normalizarBusca(poder.name).includes(termoNormalizado);
          return porNivel && porNome;
        }),
      )
      .map((grupo) => grupo.chave);
    if (chaves.length > 0) {
      setGruposAbertos((atuais) => Array.from(new Set([...atuais, ...chaves])));
    }
  }

  function atualizarBusca(valor: string) {
    setBusca(valor);
    if (agrupar && (valor.trim().length > 0 || nivel !== 'todos')) {
      abrirGruposComFiltro(valor, nivel);
    }
  }

  function selecionarNivel(valorNivel: string) {
    setNivel(valorNivel);
    if (agrupar && (busca.trim().length > 0 || valorNivel !== 'todos')) {
      abrirGruposComFiltro(busca, valorNivel);
    }
  }

  function alternarAgrupamento() {
    const proximo = !agrupar;
    setAgrupar(proximo);
    if (proximo && (busca.trim().length > 0 || nivel !== 'todos')) {
      abrirGruposComFiltro(busca, nivel);
    }
  }

  function alternarGrupo(chave: string) {
    setGruposAbertos((atuais) => (
      atuais.includes(chave)
        ? atuais.filter((outra) => outra !== chave)
        : [...atuais, chave]
    ));
  }

  function renderizarPoder(poder: Poder, indice: number) {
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
            onChange={(evento) => atualizarBusca(evento.target.value)}
          />
        </label>
        <label className="campo-filtro campo-filtro-nivel">
          <span>Nível</span>
          <select
            value={nivel}
            aria-label="Filtrar magias e poderes por nível"
            onChange={(evento) => selecionarNivel(evento.target.value)}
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
        <div className="lista-poderes-acoes">
          <button
            type="button"
            className="botao-agrupar-poderes"
            aria-pressed={agrupar}
            onClick={alternarAgrupamento}
          >
            {agrupar ? 'Ordem simples' : 'Agrupar por nível'}
          </button>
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
      </div>

      {visiveis.length === 0 && (
        <div className="estado-vazio filtro-poderes-vazio">
          <strong>Nenhuma magia ou poder encontrado.</strong>
          <span>Tente outro nome ou nível, ou limpe o filtro.</span>
        </div>
      )}

      {agrupar ? (
        <div className="grupos-poderes-nivel">
          {gruposVisiveis.length > 1 && (
            <div className="sanfonas-controle grupos-poderes-controle">
              <button
                type="button"
                className="sanfonas-alternar"
                onClick={() => setGruposAbertos(gruposVisiveis.map((grupo) => grupo.chave))}
                disabled={todosGruposAbertos}
              >
                Abrir tudo
              </button>
              <button
                type="button"
                className="sanfonas-alternar"
                onClick={() => setGruposAbertos([])}
                disabled={!algumGrupoAberto}
              >
                Fechar tudo
              </button>
            </div>
          )}

          {grupos.map((grupo) => {
            const temVisivel = grupo.itens.some(({ indice }) => indicesVisiveis.has(indice));
            const aberto = gruposAbertos.includes(grupo.chave);
            const visiveisNoGrupo = grupo.itens.filter(({ indice }) => indicesVisiveis.has(indice)).length;
            const comLimiteGrupo = grupo.itens.filter(({ poder, indice }) =>
              indicesVisiveis.has(indice)
              && (poder.uses.trim().length > 0 || poder.usesMax !== null),
            ).length;
            const resumoGrupo = filtroAtivo
              ? `${visiveisNoGrupo} de ${grupo.itens.length} ${grupo.itens.length === 1 ? 'registro' : 'registros'}`
              : `${grupo.itens.length} ${grupo.itens.length === 1 ? 'registro' : 'registros'}`;
            return (
              <section
                key={grupo.chave}
                id={`grupo-poderes-${grupo.chave}`}
                className={`sanfona-ficha grupo-nivel-poderes${aberto ? ' aberta' : ''}`}
                hidden={!temVisivel}
              >
                <h3 className="sanfona-titulo">
                  <button
                    type="button"
                    className="sanfona-cabecalho"
                    aria-expanded={aberto}
                    aria-controls={`grupo-poderes-conteudo-${grupo.chave}`}
                    onClick={() => alternarGrupo(grupo.chave)}
                  >
                    <span className="sanfona-icone" aria-hidden="true">
                      {grupo.nivel === null ? '📜' : '✨'}
                    </span>
                    <span className="sanfona-rotulo">
                      <strong>{grupo.rotulo}</strong>
                      <small>
                        {resumoGrupo}
                        {comLimiteGrupo > 0 ? ` · ${comLimiteGrupo} com limite` : ''}
                      </small>
                    </span>
                    <span className="sanfona-seta" aria-hidden="true" />
                  </button>
                </h3>
                <div
                  id={`grupo-poderes-conteudo-${grupo.chave}`}
                  className="sanfona-conteudo"
                  hidden={!aberto}
                >
                  <ul className="lista-poderes">
                    {grupo.itens.map(({ poder, indice }) => renderizarPoder(poder, indice))}
                  </ul>
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        <ul className="lista-poderes">
          {poderes.map((poder, indice) => renderizarPoder(poder, indice))}
        </ul>
      )}
    </>
  );
}
