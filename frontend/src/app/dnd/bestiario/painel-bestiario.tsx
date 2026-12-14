'use client';

import { useMemo, useState } from 'react';
import { BotaoConfirmar } from '../aventuras/[id]/botao-confirmar';
import {
  categoriasBestiario,
  criaturasBestiario,
  dificuldadesEncontro,
  formatarCr,
  type CategoriaBestiario,
  type CriaturaBestiario,
  type DificuldadeEncontro,
} from '../dados-bestiario';
import { excluirCriatura } from './acoes-bestiario';
import { FormularioCriatura } from './formulario-criatura';

type Props = {
  /** Criaturas criadas pelo administrador, vindas do banco. */
  criaturasCustom: CriaturaBestiario[];
  /** Mostra a seção de administração e as ações nas criaturas personalizadas. */
  admin: boolean;
  /** Termo de busca vindo da URL (ex.: link de um mapa para uma criatura). */
  buscaInicial?: string;
};

function embaralhar(lista: CriaturaBestiario[]) {
  const copia = [...lista];
  for (let i = copia.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
}

function gerarEncontro(pontos: number, pool: CriaturaBestiario[]) {
  const escolhidos: CriaturaBestiario[] = [];
  let total = 0;
  for (const criatura of embaralhar(pool)) {
    if (total + criatura.cr <= pontos) {
      escolhidos.push(criatura);
      total += criatura.cr;
    }
    if (total >= pontos) break;
  }
  if (escolhidos.length === 0 && pool.length > 0) {
    const menor = [...pool].sort((a, b) => a.cr - b.cr)[0];
    escolhidos.push(menor);
    total = menor.cr;
  }
  return { escolhidos, total };
}

export function PainelBestiario({ criaturasCustom, admin, buscaInicial }: Props) {
  const [busca, setBusca] = useState(buscaInicial ?? '');
  const [categoria, setCategoria] = useState<CategoriaBestiario | null>(null);
  const [dificuldade, setDificuldade] = useState<DificuldadeEncontro>('media');
  const [encontro, setEncontro] = useState<{ criaturas: CriaturaBestiario[]; total: number } | null>(null);
  const [editando, setEditando] = useState<CriaturaBestiario | null>(null);

  const criaturas = useMemo(() => [...criaturasBestiario, ...criaturasCustom], [criaturasCustom]);

  const criaturasFiltradas = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return criaturas.filter((criatura) => {
      if (categoria && criatura.categoria !== categoria) return false;
      if (!termo) return true;
      return (
        criatura.nome.toLowerCase().includes(termo) ||
        criatura.ataque.toLowerCase().includes(termo) ||
        criatura.nota.toLowerCase().includes(termo)
      );
    });
  }, [criaturas, busca, categoria]);

  const dificuldadeAtual = dificuldadesEncontro.find((item) => item.chave === dificuldade)
    ?? dificuldadesEncontro[0];

  function gerar() {
    const pool = categoria
      ? criaturas.filter((criatura) => criatura.categoria === categoria)
      : criaturas;
    const resultado = gerarEncontro(dificuldadeAtual.pontos, pool);
    setEncontro({ criaturas: resultado.escolhidos, total: resultado.total });
  }

  return (
    <>
      {admin && (
        <section className="painel-dnd" aria-labelledby="titulo-admin-criaturas">
          <h2 id="titulo-admin-criaturas">
            {editando ? `Editar “${editando.nome}”` : 'Adicionar criatura'}
          </h2>
          <p className="texto-dnd">
            Criaturas adicionadas aqui aparecem para todos os jogadores e entram no gerador de encontros.
          </p>
          <FormularioCriatura
            key={editando?.id ?? 'nova'}
            criatura={editando}
            aoConcluir={() => setEditando(null)}
          />
        </section>
      )}

      <section className="painel-dnd" aria-labelledby="titulo-gerador-encontro">
        <h2 id="titulo-gerador-encontro">Gerador de encontros</h2>
        <p className="texto-dnd">
          Escolha a dificuldade e o tipo de criatura (opcional) e deixe a sorte decidir o encontro.
        </p>
        <div className="linha-filtros">
          <label className="campo">
            <span>Dificuldade</span>
            <select
              value={dificuldade}
              onChange={(evento) => setDificuldade(evento.target.value as DificuldadeEncontro)}
            >
              {dificuldadesEncontro.map((item) => (
                <option key={item.chave} value={item.chave}>
                  {item.rotulo} · até {formatarCr(item.pontos)} de CR
                </option>
              ))}
            </select>
          </label>
          <div className="acoes-formulario">
            <button type="button" className="botao-dnd" onClick={gerar}>
              Gerar encontro
            </button>
          </div>
        </div>

        {encontro && (
          <div className="encontro-gerado" aria-live="polite">
            <strong>
              {encontro.criaturas.length === 1 ? '1 criatura' : `${encontro.criaturas.length} criaturas`}
              {' · '}
              CR total {formatarCr(encontro.total)}
            </strong>
            <ul>
              {encontro.criaturas.map((criatura, indice) => (
                <li key={`${criatura.id ?? criatura.nome}-${indice}`}>
                  <b>{criatura.nome}</b>
                  <span>CR {formatarCr(criatura.cr)} · CA {criatura.ca} · {criatura.hp} PV</span>
                </li>
              ))}
            </ul>
            <button type="button" className="botao-dnd-secundario" onClick={gerar}>
              Gerar outro
            </button>
          </div>
        )}
      </section>

      <section className="painel-dnd" aria-labelledby="titulo-criaturas">
        <h2 id="titulo-criaturas">
          Criaturas
          <span className="contador-dnd">{criaturasFiltradas.length}</span>
        </h2>

        <div className="linha-filtros">
          <label className="campo">
            <span>Buscar</span>
            <input
              type="search"
              value={busca}
              placeholder="Ex.: zumbi, mordida, fogo…"
              onChange={(evento) => setBusca(evento.target.value)}
            />
          </label>
          <div className="chips-categoria" role="group" aria-label="Filtrar por categoria">
            <button
              type="button"
              aria-pressed={categoria === null}
              onClick={() => setCategoria(null)}
            >
              Todas
            </button>
            {categoriasBestiario.map((item) => (
              <button
                key={item}
                type="button"
                aria-pressed={categoria === item}
                onClick={() => setCategoria(categoria === item ? null : item)}
              >
                {item}
              </button>
            ))}
          </div>
        </div>

        {criaturasFiltradas.length > 0 ? (
          <div className="grade-criaturas">
            {criaturasFiltradas.map((criatura) => (
              <article key={criatura.id ?? criatura.nome} className="cartao-criatura">
                <header>
                  <strong>{criatura.nome}</strong>
                  <span className="selo-criatura">CR {formatarCr(criatura.cr)}</span>
                </header>
                <small className="categoria-criatura">{criatura.categoria}</small>
                <dl>
                  <div><dt>CA</dt><dd>{criatura.ca}</dd></div>
                  <div><dt>Vida</dt><dd>{criatura.hp}</dd></div>
                </dl>
                <p className="ataque-criatura">{criatura.ataque}</p>
                <p className="nota-criatura">{criatura.nota}</p>

                {admin && criatura.id && (
                  <div className="acoes-criatura">
                    <button
                      type="button"
                      className="botao-dnd-secundario"
                      onClick={() => setEditando(criatura)}
                    >
                      Editar
                    </button>
                    <form action={excluirCriatura}>
                      <input type="hidden" name="id" value={criatura.id} />
                      <BotaoConfirmar
                        mensagem={`Excluir a criatura “${criatura.nome}”? Ela sai do bestiário de todos.`}
                        className="botao-dnd-secundario perigo"
                      >
                        Excluir
                      </BotaoConfirmar>
                    </form>
                  </div>
                )}
              </article>
            ))}
          </div>
        ) : (
          <div className="estado-vazio">
            <strong>Nenhuma criatura encontrada.</strong>
            <span>Tente outro termo ou limpe os filtros.</span>
          </div>
        )}
      </section>
    </>
  );
}
