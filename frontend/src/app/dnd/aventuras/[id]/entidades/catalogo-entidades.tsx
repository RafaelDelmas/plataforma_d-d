'use client';

import { useMemo, useState } from 'react';
import { BotaoConfirmar } from '../botao-confirmar';
import { formatarCr, type CriaturaBestiario } from '../../../dados-bestiario';
import type { EntidadeAventura } from '../../../dados-aventuras';
import { excluirEntidade, importarCriatura } from '../../acoes-entidades';
import { FormularioEntidade } from './formulario-entidade';

type Props = {
  aventuraId: string;
  entidades: EntidadeAventura[];
  /** Criaturas do bestiário (base + do administrador) disponíveis para importar. */
  criaturas: CriaturaBestiario[];
};

function focarFormulario() {
  document.getElementById('titulo-nova-entidade')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

export function CatalogoEntidades({ aventuraId, entidades, criaturas }: Props) {
  const [editando, setEditando] = useState<EntidadeAventura | null>(null);
  const [importando, setImportando] = useState(false);
  const [busca, setBusca] = useState('');

  const criaturasFiltradas = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    if (!termo) return criaturas;
    return criaturas.filter(
      (criatura) =>
        criatura.nome.toLowerCase().includes(termo) ||
        criatura.categoria.toLowerCase().includes(termo) ||
        criatura.nota.toLowerCase().includes(termo),
    );
  }, [criaturas, busca]);

  function editar(entidade: EntidadeAventura) {
    setEditando(entidade);
    focarFormulario();
  }

  return (
    <>
      <section className="painel-dnd" aria-labelledby="titulo-nova-entidade">
        <h2 id="titulo-nova-entidade">{editando ? `Editar “${editando.name}”` : 'Nova entidade'}</h2>
        <p className="texto-dnd">
          NPCs, criaturas, organizações, itens, locais — qualquer coisa que exista nesta aventura.
        </p>
        <FormularioEntidade
          key={editando?.id ?? 'nova'}
          aventuraId={aventuraId}
          entidade={editando}
          aoConcluir={() => setEditando(null)}
        />
      </section>

      <section className="painel-dnd" aria-labelledby="titulo-importar">
        <h2 id="titulo-importar">Importar do bestiário</h2>
        <p className="texto-dnd">
          Copie uma criatura do bestiário para esta aventura e edite como quiser.
        </p>

        {!importando ? (
          <div className="acoes-formulario">
            <button type="button" className="botao-dnd-secundario" onClick={() => setImportando(true)}>
              Escolher criatura
            </button>
          </div>
        ) : (
          <>
            <div className="linha-filtros">
              <label className="campo">
                <span>Buscar criatura</span>
                <input
                  type="search"
                  value={busca}
                  placeholder="Ex.: zumbi, troll, goblin…"
                  onChange={(evento) => setBusca(evento.target.value)}
                />
              </label>
              <div className="acoes-formulario">
                <button
                  type="button"
                  className="botao-dnd-secundario"
                  onClick={() => {
                    setImportando(false);
                    setBusca('');
                  }}
                >
                  Fechar
                </button>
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
                    <div className="acoes-criatura">
                      <form action={importarCriatura}>
                        <input type="hidden" name="aventuraId" value={aventuraId} />
                        <input type="hidden" name="name" value={criatura.nome} />
                        <input type="hidden" name="category" value={criatura.categoria} />
                        <input type="hidden" name="cr" value={criatura.cr} />
                        <input type="hidden" name="ca" value={criatura.ca} />
                        <input type="hidden" name="hp" value={criatura.hp} />
                        <input type="hidden" name="attack" value={criatura.ataque} />
                        <input type="hidden" name="note" value={criatura.nota} />
                        <button type="submit" className="botao-dnd">Importar</button>
                      </form>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="estado-vazio">
                <strong>Nenhuma criatura encontrada.</strong>
                <span>Tente outro termo ou feche a busca.</span>
              </div>
            )}
          </>
        )}
      </section>

      <section className="painel-dnd" aria-labelledby="titulo-entidades">
        <h2 id="titulo-entidades">
          Entidades
          <span className="contador-dnd">{entidades.length}</span>
        </h2>

        {entidades.length > 0 ? (
          <div className="grade-criaturas">
            {entidades.map((entidade) => (
              <article
                key={entidade.id}
                id={`entidade-${entidade.id}`}
                className="cartao-criatura"
                style={{ scrollMarginTop: '8rem' }}
              >
                <header>
                  <strong>{entidade.name}</strong>
                  {entidade.cr !== null && <span className="selo-criatura">CR {formatarCr(entidade.cr)}</span>}
                </header>
                <small className="categoria-criatura">{entidade.category}</small>
                {(entidade.ca !== null || entidade.hp) && (
                  <dl>
                    {entidade.ca !== null && <div><dt>CA</dt><dd>{entidade.ca}</dd></div>}
                    {entidade.hp && <div><dt>Vida</dt><dd>{entidade.hp}</dd></div>}
                  </dl>
                )}
                {entidade.attack && <p className="ataque-criatura">{entidade.attack}</p>}
                {entidade.note && <p className="nota-criatura">{entidade.note}</p>}

                <div className="acoes-criatura">
                  <button type="button" className="botao-dnd-secundario" onClick={() => editar(entidade)}>
                    Editar
                  </button>
                  <form action={excluirEntidade}>
                    <input type="hidden" name="aventuraId" value={aventuraId} />
                    <input type="hidden" name="entidadeId" value={entidade.id} />
                    <BotaoConfirmar
                      mensagem={`Excluir a entidade “${entidade.name}”? Ela sai do catálogo desta aventura.`}
                      className="botao-dnd-secundario perigo"
                    >
                      Excluir
                    </BotaoConfirmar>
                  </form>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="estado-vazio">
            <strong>Nenhuma entidade ainda.</strong>
            <span>Crie a primeira acima ou importe uma criatura do bestiário.</span>
          </div>
        )}
      </section>
    </>
  );
}
