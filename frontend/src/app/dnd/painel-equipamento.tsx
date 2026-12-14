'use client';

import { useEffect, useState } from 'react';
import {
  iconeCategoriaItem,
  normalizarInventario,
  totalMoedas,
  type ItemInventario,
} from './dados-itens';
import { useSocketMesa, type EventoInventario } from './tempo-real/conexao';

type Props = {
  itens: ItemInventario[];
  sessaoId?: string | null;
  donoId?: string;
};

function CartaoEquipamento({ item }: { item: ItemInventario }) {
  const detalhes = [
    item.category === 'arma' ? item.damage : '',
    item.category === 'arma' ? 'arma' : '',
    item.category === 'armadura' ? 'armadura' : '',
    item.category === 'escudo' ? 'escudo' : '',
    item.defense !== 0 ? `${item.defense > 0 ? '+' : ''}${item.defense} CA` : '',
    item.value,
  ].filter(Boolean).join(' · ');

  return (
    <li className="equipamento-cartao">
      <span className="equipamento-icone" aria-hidden="true">{item.icon || iconeCategoriaItem(item.category)}</span>
      <div className="equipamento-cartao-texto">
        <strong>
          {item.name}
          {item.quantity > 1 && <span className="inventario-qtd"> ×{item.quantity}</span>}
        </strong>
        {detalhes && <small>{detalhes}</small>}
        {item.description && <p className="texto-dnd texto-quebrado">{item.description}</p>}
      </div>
    </li>
  );
}

/**
 * Visão de equipamento em uso: só o que está marcado como equipado no
 * inventário, separado por armas, armaduras/escudos e outros itens.
 */
export function PainelEquipamento({ itens, sessaoId = null, donoId }: Props) {
  const socket = useSocketMesa();
  const [lista, setLista] = useState<ItemInventario[]>(normalizarInventario(itens));

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sincroniza com o estado vindo do servidor
    setLista(normalizarInventario(itens));
  }, [itens]);

  useEffect(() => {
    if (!socket || !sessaoId) return;
    const aoAtualizar = (evento: EventoInventario) => {
      if (evento.sessaoId !== sessaoId) return;
      if (donoId && evento.usuarioId !== donoId) return;
      setLista(normalizarInventario(evento.inventory));
    };
    socket.on('mesa:inventario', aoAtualizar);
    return () => {
      socket.off('mesa:inventario', aoAtualizar);
    };
  }, [socket, sessaoId, donoId]);

  const equipados = lista.filter((item) => item.equipped);
  const armas = equipados.filter((item) => item.category === 'arma');
  const defesas = equipados.filter((item) => item.category === 'armadura' || item.category === 'escudo');
  const outros = equipados.filter((item) => item.category !== 'arma' && item.category !== 'armadura' && item.category !== 'escudo');
  const bonusDefesa = defesas.reduce((total, item) => total + item.defense, 0);
  const moedas = totalMoedas(lista);
  const naMochila = lista.filter((item) => !item.equipped).length;

  return (
    <section className="painel-dnd equipamento-ficha" id="equipamento" aria-labelledby="titulo-equipamento">
      <div className="cabecalho-secao-dnd">
        <h2 id="titulo-equipamento">
          Equipamento
          <span className="chip-status active">em uso</span>
        </h2>
        <ul className="chips-ficha">
          <li className="chip-ficha">{equipados.length} equipado(s)</li>
          {bonusDefesa !== 0 && <li className="chip-ficha">{bonusDefesa > 0 ? '+' : ''}{bonusDefesa} CA</li>}
          {moedas > 0 && <li className="chip-ficha">🪙 {moedas}</li>}
        </ul>
      </div>
      <p className="texto-dnd">
        O que está pronto para uso agora. Para equipar, desequipar ou editar um item, abra o inventário.
      </p>

      {equipados.length === 0 ? (
        <div className="estado-vazio">
          <strong>Nada equipado.</strong>
          <span>Marque itens como “equipados” no inventário para vê-los aqui.</span>
          <a href="#inventario" className="botao-dnd-secundario">Abrir inventário</a>
        </div>
      ) : (
        <div className="equipamento-grade">
          {armas.length > 0 && (
            <div className="equipamento-grupo">
              <h3>Armas prontas</h3>
              <ul>{armas.map((item) => <CartaoEquipamento key={item.id} item={item} />)}</ul>
            </div>
          )}
          {defesas.length > 0 && (
            <div className="equipamento-grupo">
              <h3>Armaduras e escudos</h3>
              <ul>{defesas.map((item) => <CartaoEquipamento key={item.id} item={item} />)}</ul>
            </div>
          )}
          {outros.length > 0 && (
            <div className="equipamento-grupo">
              <h3>Outros itens equipados</h3>
              <ul>{outros.map((item) => <CartaoEquipamento key={item.id} item={item} />)}</ul>
            </div>
          )}
        </div>
      )}

      <div className="equipamento-rodape">
        <span className="texto-dnd">
          {naMochila > 0 ? `${naMochila} item(ns) na mochila` : 'Todos os itens estão equipados.'}
        </span>
        <a href="#inventario" className="botao-dnd-secundario">Gerenciar inventário</a>
      </div>
    </section>
  );
}
