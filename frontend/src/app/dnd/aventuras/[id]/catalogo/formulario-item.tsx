'use client';

import { useActionState, useState } from 'react';
import { categoriasItem, iconeCategoriaItem, type ItemCatalogoAventura } from '../../../dados-itens';
import { salvarItemCatalogo, type EstadoItemCatalogo } from '../../acoes-itens';

const estadoInicial: EstadoItemCatalogo = { situacao: 'inicial', mensagem: '' };

type Props = {
  aventuraId: string;
  item: ItemCatalogoAventura | null;
  aoConcluir: () => void;
};

export function FormularioItemCatalogo({ aventuraId, item, aoConcluir }: Props) {
  const [estado, enviar, pendente] = useActionState(salvarItemCatalogo, estadoInicial);
  const [categoria, setCategoria] = useState(item?.category ?? 'arma');
  const [icone, setIcone] = useState(item?.icon ?? iconeCategoriaItem('arma'));

  return (
    <form action={enviar} className="formulario-simples formulario-item-catalogo">
      <input type="hidden" name="aventuraId" value={aventuraId} />
      {item && <input type="hidden" name="id" value={item.id} />}

      <div className="grade-campos">
        <label className="campo">
          <span>Ícone</span>
          <input
            name="icon"
            value={icone}
            maxLength={12}
            placeholder="⚔️"
            onChange={(evento) => setIcone(evento.target.value)}
          />
        </label>
        <label className="campo campo-largo">
          <span>Nome do item</span>
          <input
            name="name"
            defaultValue={item?.name ?? ''}
            maxLength={120}
            placeholder="Ex.: Espada flamejante"
            required
          />
        </label>
        <label className="campo">
          <span>Categoria</span>
          <select
            name="category"
            value={categoria}
            onChange={(evento) => {
              setCategoria(evento.target.value);
              setIcone(iconeCategoriaItem(evento.target.value));
            }}
          >
            {categoriasItem.map((opcao) => (
              <option key={opcao.chave} value={opcao.chave}>{opcao.nome}</option>
            ))}
          </select>
        </label>
        <label className="campo campo-estreito">
          <span>Bônus de defesa</span>
          <input
            type="number"
            name="defense"
            min={0}
            max={99}
            defaultValue={item?.defense ?? 0}
            title="Bônus de CA para armaduras e escudos"
          />
        </label>
        <label className="campo campo-estreito">
          <span>Dano</span>
          <input name="damage" defaultValue={item?.damage ?? ''} maxLength={120} placeholder="1d8 cortante" />
        </label>
        <label className="campo campo-estreito">
          <span>Valor</span>
          <input name="value" defaultValue={item?.value ?? ''} maxLength={80} placeholder="15 po" />
        </label>
      </div>

      <label className="campo">
        <span>Descrição e propriedades</span>
        <textarea
          name="description"
          rows={3}
          maxLength={2000}
          defaultValue={item?.description ?? ''}
          placeholder="Efeitos, propriedades, história, onde foi encontrado…"
        />
      </label>

      <div className="acoes-formulario">
        <button type="submit" className="botao-dnd" disabled={pendente}>
          {pendente ? 'Salvando…' : item ? 'Salvar alterações' : 'Adicionar ao catálogo'}
        </button>
        {item && (
          <button type="button" className="botao-dnd-secundario" onClick={aoConcluir}>
            Cancelar edição
          </button>
        )}
        {estado.mensagem && (
          <p className={`aviso ${estado.situacao}`} aria-live="polite">{estado.mensagem}</p>
        )}
      </div>
    </form>
  );
}
