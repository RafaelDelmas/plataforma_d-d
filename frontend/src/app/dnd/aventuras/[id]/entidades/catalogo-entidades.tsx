'use client';

import { useMemo, useState } from 'react';
import { Sanfonas, type SecaoSanfona } from '../../../sanfonas';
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

export function CatalogoEntidades({ aventuraId, entidades, criaturas }: Props) {
  const [editando, setEditando] = useState<EntidadeAventura | null>(null);
  const [versaoFormulario, setVersaoFormulario] = useState(0);
  const [importando, setImportando] = useState(false);
  const [busca, setBusca] = useState('');
  const [secoesAbertas, setSecoesAbertas] = useState<string[]>(['entidades']);
  const [buscaEntidade, setBuscaEntidade] = useState('');
  const [categoriaAtiva, setCategoriaAtiva] = useState('');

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

  const categorias = useMemo(
    () => [...new Set(entidades.map((entidade) => entidade.category))].sort((a, b) => a.localeCompare(b, 'pt-BR')),
    [entidades],
  );

  const entidadesFiltradas = useMemo(() => {
    const termo = buscaEntidade.trim().toLowerCase();
    return entidades.filter((entidade) => {
      if (categoriaAtiva && entidade.category !== categoriaAtiva) return false;
      if (!termo) return true;
      return [
        entidade.name,
        entidade.category,
        ...(entidade.attacks ?? []),
        entidade.note ?? '',
      ].some((valor) => valor.toLowerCase().includes(termo));
    });
  }, [entidades, buscaEntidade, categoriaAtiva]);

  function abrirSecao(id: string) {
    setSecoesAbertas((atuais) => (atuais.includes(id) ? atuais : [...atuais, id]));
  }

  function editar(entidade: EntidadeAventura) {
    setEditando(entidade);
    abrirSecao('nova');
    window.setTimeout(() => {
      document.getElementById('sanfona-nova')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 0);
  }

  function concluirEdicao() {
    setEditando(null);
    setVersaoFormulario((versao) => versao + 1);
    setSecoesAbertas((atuais) => [...atuais.filter((id) => id !== 'nova'), 'entidades']);
  }

  function fecharImportacao() {
    setImportando(false);
    setBusca('');
  }

  const secoes: SecaoSanfona[] = [
    {
      id: 'entidades',
      rotulo: 'Entidades da aventura',
      icone: '🗂️',
      resumo: entidades.length > 0
        ? `${entidades.length} ${entidades.length === 1 ? 'entidade cadastrada' : 'entidades cadastradas'} · busque e filtre por tipo`
        : 'Nenhuma entidade cadastrada ainda',
      conteudo: (
        <div className="catalogo-entidades-lista">
          {entidades.length > 0 ? (
            <>
              <div className="linha-filtros">
                <label className="campo">
                  <span>Buscar entidade</span>
                  <input
                    type="search"
                    value={buscaEntidade}
                    placeholder="Nome, tipo, ataque(s) ou nota…"
                    onChange={(evento) => setBuscaEntidade(evento.target.value)}
                  />
                </label>
              </div>

              {categorias.length > 1 && (
                <div className="chips-categoria" role="group" aria-label="Filtrar por tipo">
                  <button
                    type="button"
                    aria-pressed={categoriaAtiva === ''}
                    onClick={() => setCategoriaAtiva('')}
                  >
                    Todas
                  </button>
                  {categorias.map((categoria) => (
                    <button
                      key={categoria}
                      type="button"
                      aria-pressed={categoriaAtiva === categoria}
                      onClick={() => setCategoriaAtiva(categoriaAtiva === categoria ? '' : categoria)}
                    >
                      {categoria}
                    </button>
                  ))}
                </div>
              )}

              {entidadesFiltradas.length > 0 ? (
                <div className="grade-criaturas">
                  {entidadesFiltradas.map((entidade) => (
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
                      {(entidade.attacks?.length ?? 0) > 0 && (
                        <div className="ataques-criatura">
                          {entidade.attacks.map((ataque, indice) => (
                            <p key={indice} className="ataque-criatura">{ataque}</p>
                          ))}
                        </div>
                      )}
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
                  <strong>Nenhuma entidade encontrada.</strong>
                  <span>Limpe a busca ou escolha outro tipo.</span>
                </div>
              )}
            </>
          ) : (
            <div className="estado-vazio">
              <strong>Nenhuma entidade ainda.</strong>
              <span>Crie a primeira na seção “Nova entidade” ou importe uma criatura do bestiário.</span>
            </div>
          )}
        </div>
      ),
    },
    {
      id: 'nova',
      rotulo: editando ? `Editar “${editando.name}”` : 'Nova entidade',
      icone: editando ? '✏️' : '➕',
      resumo: editando
        ? 'Altere os campos e salve'
        : 'NPC, criatura, organização, item ou local',
      conteudo: (
        <FormularioEntidade
          key={`${editando?.id ?? 'nova'}-${versaoFormulario}`}
          aventuraId={aventuraId}
          entidade={editando}
          aoConcluir={concluirEdicao}
        />
      ),
    },
    {
      id: 'importar',
      rotulo: 'Importar do bestiário',
      icone: '📚',
      resumo: `${criaturas.length} ${criaturas.length === 1 ? 'criatura disponível' : 'criaturas disponíveis'} para copiar`,
      conteudo: (
        <div className="catalogo-importar">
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
                  <button type="button" className="botao-dnd-secundario" onClick={fecharImportacao}>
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
                          <input type="hidden" name="attacks" value={criatura.ataque} />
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
        </div>
      ),
    },
  ];

  return (
    <Sanfonas
      secoes={secoes}
      abertas={secoesAbertas}
      aoMudarAbertas={setSecoesAbertas}
    />
  );
}
