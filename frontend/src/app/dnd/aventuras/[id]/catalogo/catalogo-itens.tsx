'use client';

import { useMemo, useState } from 'react';
import { BotaoConfirmar } from '../botao-confirmar';
import {
  categoriasItem,
  iconeCategoriaItem,
  nomeCategoriaItem,
  type ItemCatalogoAventura,
} from '../../../dados-itens';
import { excluirItemCatalogo, restaurarItensPadrao } from '../../acoes-itens';
import { FormularioItemCatalogo } from './formulario-item';

type Props = {
  aventuraId: string;
  itens: ItemCatalogoAventura[];
};

export function CatalogoItens({ aventuraId, itens }: Props) {
  const [editando, setEditando] = useState<ItemCatalogoAventura | null>(null);
  const [busca, setBusca] = useState('');
  const [categoria, setCategoria] = useState('');

  const filtrados = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return itens.filter((item) => {
      if (categoria && item.category !== categoria) return false;
      if (!termo) return true;
      return (
        item.name.toLowerCase().includes(termo) ||
        item.description.toLowerCase().includes(termo) ||
        item.value.toLowerCase().includes(termo)
      );
    });
  }, [itens, busca, categoria]);

  function editar(item: ItemCatalogoAventura) {
    setEditando(item);
    document.getElementById('titulo-novo-item')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  return (
    <>
      <section className="painel-dnd" aria-labelledby="titulo-novo-item">
        <h2 id="titulo-novo-item">{editando ? `Editar “${editando.name}”` : 'Novo item'}</h2>
        <p className="texto-dnd">
          Monte o tesouro, o equipamento e os consumíveis da aventura. Depois, use os itens no loot dos
          baús e criaturas dos mapas e deixe os jogadores adicioná-los à ficha durante a sessão.
        </p>
        <FormularioItemCatalogo
          key={editando?.id ?? 'novo'}
          aventuraId={aventuraId}
          item={editando}
          aoConcluir={() => setEditando(null)}
        />
      </section>

      <section className="painel-dnd" aria-labelledby="titulo-catalogo-itens">
        <div className="cabecalho-secao-dnd">
          <h2 id="titulo-catalogo-itens">
            Catálogo
            <span className="contador-dnd">{itens.length}</span>
          </h2>
          <form action={restaurarItensPadrao}>
            <input type="hidden" name="aventuraId" value={aventuraId} />
            <button
              type="submit"
              className="botao-dnd-secundario"
              title="Recoloca os itens padrão que ainda não estão no catálogo (pelo nome)."
            >
              Restaurar itens padrão
            </button>
          </form>
        </div>

        <div className="linha-filtros">
          <label className="campo campo-largo">
            <span>Buscar item</span>
            <input
              type="search"
              value={busca}
              placeholder="Ex.: espada, poção, ouro…"
              onChange={(evento) => setBusca(evento.target.value)}
            />
          </label>
          <label className="campo">
            <span>Categoria</span>
            <select value={categoria} onChange={(evento) => setCategoria(evento.target.value)}>
              <option value="">Todas</option>
              {categoriasItem.map((opcao) => (
                <option key={opcao.chave} value={opcao.chave}>{opcao.nome}</option>
              ))}
            </select>
          </label>
        </div>

        {filtrados.length > 0 ? (
          <div className="grade-itens-catalogo">
            {filtrados.map((item) => (
              <article key={item.id} className="cartao-item-catalogo">
                <header>
                  <span className="icone-item-catalogo" aria-hidden="true">
                    {item.icon || iconeCategoriaItem(item.category)}
                  </span>
                  <div style={{ minWidth: 0 }}>
                    <strong>{item.name}</strong>
                    <small className="categoria-item">{nomeCategoriaItem(item.category)}</small>
                  </div>
                  {item.defense > 0 && <span className="selo-item-defesa">+{item.defense} CA</span>}
                </header>
                {(item.damage || item.value) && (
                  <dl className="detalhes-item">
                    {item.damage && <div><dt>Dano</dt><dd>{item.damage}</dd></div>}
                    {item.value && <div><dt>Valor</dt><dd>{item.value}</dd></div>}
                  </dl>
                )}
                {item.description && <p className="texto-dnd texto-quebrado">{item.description}</p>}
                <div className="acoes-criatura">
                  <button type="button" className="botao-dnd-secundario" onClick={() => editar(item)}>
                    Editar
                  </button>
                  <form action={excluirItemCatalogo}>
                    <input type="hidden" name="aventuraId" value={aventuraId} />
                    <input type="hidden" name="itemId" value={item.id} />
                    <BotaoConfirmar
                      mensagem={`Excluir o item “${item.name}” do catálogo? Os mapas mantêm o nome como referência.`}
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
            <strong>Nenhum item encontrado.</strong>
            <span>Ajuste a busca ou crie o primeiro item acima.</span>
          </div>
        )}
      </section>
    </>
  );
}
