'use client';

import { useEffect, useMemo, useRef, useState, useActionState, startTransition, type FormEvent } from 'react';
import { salvarInventario, type EstadoFicha } from './acoes-ficha';
import {
  categoriasItem,
  iconeCategoriaItem,
  itemPadrao,
  itensPorCategoria,
  normalizarInventario,
  nomeCategoriaItem,
  type ItemCatalogoAventura,
  type ItemInventario,
} from './dados-itens';
import { useSocketMesa, type EventoInventario } from './tempo-real/conexao';

const estadoInicial: EstadoFicha = { situacao: 'inicial', mensagem: '' };

type Props = {
  itens: ItemInventario[];
  podeEditar: boolean;
  /** Dono do inventário para gravar pelo endpoint de administrador. Vazio = ficha do próprio jogador. */
  usuarioId?: string;
  /** Dono usado para filtrar o evento ao vivo (sempre o id do jogador). */
  donoId?: string;
  /** Sessão ativa, usada para sincronizar as mudanças ao vivo. */
  sessaoId?: string | null;
  /** Catálogo da aventura da sessão, para adicionar itens prontos. */
  catalogo?: ItemCatalogoAventura[];
  titulo?: string;
  descricao?: string;
  /** Id do título da seção (evita duplicar ids quando o painel aparece num modal). */
  idTitulo?: string;
};

function serializarItens(itens: ItemInventario[]) {
  return JSON.stringify(itens);
}

export function PainelInventario({
  itens,
  podeEditar,
  usuarioId = '',
  donoId,
  sessaoId = null,
  catalogo = [],
  titulo = 'Itens e equipamento',
  descricao,
  idTitulo = 'titulo-inventario-ficha',
}: Props) {
  const socket = useSocketMesa();
  const [lista, setLista] = useState<ItemInventario[]>(() => normalizarInventario(itens));
  const [nomeRapido, setNomeRapido] = useState('');
  const [categoriaRapida, setCategoriaRapida] = useState('arma');
  const [itemCatalogo, setItemCatalogo] = useState('');
  const [itemExpandido, setItemExpandido] = useState<string | null>(null);
  const [estado, enviar, pendente] = useActionState(salvarInventario, estadoInicial);
  /** Última versão confirmada pelo servidor; evita descartar edições locais em refresh/polling. */
  const servidorRef = useRef(serializarItens(normalizarInventario(itens)));

  function aplicarDoServidor(novos: ItemInventario[]) {
    const serialNovo = serializarItens(novos);
    const serialAnterior = servidorRef.current;
    servidorRef.current = serialNovo;
    setLista((atual) => {
      const serialAtual = serializarItens(atual);
      if (serialAtual === serialAnterior || serialAtual === serialNovo) return novos;
      return atual;
    });
  }

  useEffect(() => {
    // Sincroniza com a ficha vinda do servidor, preservando alterações locais ainda não salvas.
    aplicarDoServidor(normalizarInventario(itens));
  }, [itens]);

  useEffect(() => {
    if (!socket || !sessaoId) return;
    const aoAtualizar = (evento: EventoInventario) => {
      if (evento.sessaoId !== sessaoId) return;
      if (donoId && evento.usuarioId !== donoId) return;
      aplicarDoServidor(normalizarInventario(evento.inventory));
    };
    socket.on('mesa:inventario', aoAtualizar);
    return () => {
      socket.off('mesa:inventario', aoAtualizar);
    };
  }, [socket, sessaoId, donoId]);

  const grupos = useMemo(() => itensPorCategoria(lista), [lista]);
  const equipados = lista.filter((item) => item.equipped).length;

  function atualizar(indice: number, parcial: Partial<ItemInventario>) {
    setLista((atual) => atual.map((item, posicao) => (
      posicao === indice ? { ...item, ...parcial } : item
    )));
  }

  function montarFormulario(itensParaSalvar: ItemInventario[]) {
    const formulario = new FormData();
    formulario.set('inventario', JSON.stringify(itensParaSalvar.filter((item) => item.name.trim())));
    if (usuarioId) formulario.set('usuarioId', usuarioId);
    return formulario;
  }

  /** Grava a lista inteira na hora (usado por ações rápidas: adicionar, equipar e catálogo). */
  function salvarAgora(novaLista: ItemInventario[]) {
    setLista(novaLista);
    const formulario = montarFormulario(novaLista);
    startTransition(() => {
      enviar(formulario);
    });
  }

  function adicionarRapido(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const nome = nomeRapido.trim();
    if (!nome || pendente) return;
    const novo = { ...itemPadrao(categoriaRapida), name: nome };
    salvarAgora([...lista, novo]);
    setNomeRapido('');
    setItemExpandido(null);
  }

  function alternarEquipado(indice: number) {
    if (pendente) return;
    salvarAgora(lista.map((item, posicao) => (
      posicao === indice ? { ...item, equipped: !item.equipped } : item
    )));
  }

  function adicionarDoCatalogo() {
    if (pendente) return;
    const escolhido = catalogo.find((item) => item.id === itemCatalogo);
    if (!escolhido) return;
    salvarAgora([
      ...lista,
      {
        id: crypto.randomUUID(),
        name: escolhido.name,
        category: escolhido.category,
        quantity: 1,
        description: escolhido.description,
        damage: escolhido.damage,
        defense: escolhido.defense,
        value: escolhido.value,
        equipped: false,
        icon: escolhido.icon || iconeCategoriaItem(escolhido.category),
      },
    ]);
    setItemCatalogo('');
  }

  return (
    <section className="painel-dnd inventario-ficha" aria-labelledby={idTitulo}>
      <div className="cabecalho-secao-dnd">
        <h2 id={idTitulo}>
          {titulo}
          {sessaoId && <span className="chip-status active">ao vivo</span>}
        </h2>
        <ul className="chips-ficha inventario-resumo">
          <li className="chip-ficha">{lista.length} linha(s)</li>
          <li className="chip-ficha">{lista.reduce((total, item) => total + item.quantity, 0)} unidade(s)</li>
          {equipados > 0 && <li className="chip-ficha">{equipados} equipado(s)</li>}
        </ul>
      </div>
      <p className="texto-dnd">
        {descricao ?? 'Armas, armaduras, escudos, poções e itens quaisquer. Durante a sessão, você e o mestre podem adicionar ou remover itens sem passar pela aprovação da ficha. As moedas ficam na seção própria da ficha.'}
      </p>

      {podeEditar && (
        <div className="inventario-rapido">
          <form className="inventario-adicionar-rapido" onSubmit={adicionarRapido}>
            <label className="campo inventario-campo-nome">
              <span>Adicionar item rápido</span>
              <input
                value={nomeRapido}
                onChange={(evento) => setNomeRapido(evento.target.value)}
                placeholder="Ex.: Poção de cura, chave, espada longa…"
                maxLength={120}
                disabled={pendente}
              />
            </label>
            <label className="campo campo-estreito">
              <span>Categoria</span>
              <select
                value={categoriaRapida}
                onChange={(evento) => setCategoriaRapida(evento.target.value)}
                disabled={pendente}
              >
                {categoriasItem.map((opcao) => (
                  <option key={opcao.chave} value={opcao.chave}>{opcao.nome}</option>
                ))}
              </select>
            </label>
            <button type="submit" className="botao-dnd" disabled={pendente || !nomeRapido.trim()}>
              {pendente ? 'Salvando…' : '+ Adicionar'}
            </button>
          </form>

          {catalogo.length > 0 && (
            <div className="inventario-catalogo-rapido">
              <label className="campo campo-largo">
                <span>Adicionar do catálogo da aventura</span>
                <select
                  value={itemCatalogo}
                  onChange={(evento) => setItemCatalogo(evento.target.value)}
                  disabled={pendente}
                >
                  <option value="">Escolher item…</option>
                  {catalogo.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.icon ? `${item.icon} ` : ''}{item.name} · {nomeCategoriaItem(item.category)}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                className="botao-dnd-secundario"
                disabled={!itemCatalogo || pendente}
                onClick={adicionarDoCatalogo}
              >
                + Do catálogo
              </button>
            </div>
          )}
        </div>
      )}

      {lista.length === 0 ? (
        <div className="estado-vazio">
          <strong>Inventário vazio.</strong>
          <span>
            {podeEditar
              ? 'Digite o nome acima e toque em + Adicionar para incluir o primeiro item.'
              : 'Nenhum item registrado nesta ficha.'}
          </span>
        </div>
      ) : podeEditar ? (
        <div className="inventario-edicao">
          {lista.map((item, indice) => {
            const aberto = itemExpandido === item.id;
            const detalhes = [
              item.damage,
              item.defense !== 0 ? `${item.defense > 0 ? '+' : ''}${item.defense} CA` : '',
              item.value,
            ].filter(Boolean).join(' · ');
            return (
              <div
                className={`item-inventario-edicao${item.equipped ? ' equipado' : ''}${aberto ? ' aberto' : ''}`}
                key={item.id}
              >
                <div className="item-inventario-linha">
                  <button
                    type="button"
                    className="item-inventario-resumo"
                    aria-expanded={aberto}
                    onClick={() => setItemExpandido(aberto ? null : item.id)}
                  >
                    <span className="inventario-icone" aria-hidden="true">
                      {item.icon || iconeCategoriaItem(item.category)}
                    </span>
                    <span className="item-inventario-resumo-texto">
                      <strong>
                        {item.name || 'Item sem nome'}
                        {item.quantity !== 1 && <span className="inventario-qtd"> ×{item.quantity}</span>}
                      </strong>
                      <small>{detalhes || nomeCategoriaItem(item.category)}{item.equipped ? ' · equipado' : ''}</small>
                    </span>
                  </button>

                  <label className="item-equipado item-equipado-linha" title="Item equipado">
                    <input
                      type="checkbox"
                      checked={item.equipped}
                      disabled={pendente}
                      onChange={() => alternarEquipado(indice)}
                    />
                    <span>Equipado</span>
                  </label>
                  <button
                    type="button"
                    className="botao-dnd-secundario pequeno item-editar-toggle"
                    aria-expanded={aberto}
                    onClick={() => setItemExpandido(aberto ? null : item.id)}
                  >
                    {aberto ? 'Fechar' : 'Editar'}
                  </button>
                </div>

                {aberto && (
                  <div className="item-inventario-detalhes">
                    <div className="item-inventario-topo">
                      <input
                        className="item-icone"
                        value={item.icon}
                        maxLength={12}
                        aria-label={`Ícone de ${item.name || 'item'}`}
                        onChange={(evento) => atualizar(indice, { icon: evento.target.value })}
                      />
                      <input
                        className="item-nome"
                        value={item.name}
                        maxLength={120}
                        placeholder="Nome do item"
                        aria-label="Nome do item"
                        onChange={(evento) => atualizar(indice, { name: evento.target.value })}
                      />
                      <button
                        type="button"
                        className="botao-dnd-secundario perigo item-remover"
                        aria-label={`Remover ${item.name || 'item'}`}
                        onClick={() => {
                          setLista((atual) => atual.filter((_, posicao) => posicao !== indice));
                          setItemExpandido(null);
                        }}
                      >
                        Remover
                      </button>
                    </div>
                    <div className="item-inventario-campos">
                      <label className="campo campo-estreito">
                        <span>Categoria</span>
                        <select
                          value={item.category}
                          onChange={(evento) => atualizar(indice, {
                            category: evento.target.value,
                            icon: item.icon || iconeCategoriaItem(evento.target.value),
                          })}
                        >
                          {categoriasItem.map((opcao) => (
                            <option key={opcao.chave} value={opcao.chave}>{opcao.nome}</option>
                          ))}
                        </select>
                      </label>
                      <label className="campo campo-mini">
                        <span>Qtd.</span>
                        <input
                          type="number"
                          min={0}
                          max={9999}
                          value={item.quantity}
                          onChange={(evento) => atualizar(indice, {
                            quantity: Math.min(9999, Math.max(0, Number.parseInt(evento.target.value, 10) || 0)),
                          })}
                        />
                      </label>
                      <label className="campo campo-mini">
                        <span>Defesa</span>
                        <input
                          type="number"
                          min={-99}
                          max={99}
                          value={item.defense}
                          onChange={(evento) => atualizar(indice, {
                            defense: Math.min(99, Math.max(-99, Number.parseInt(evento.target.value, 10) || 0)),
                          })}
                        />
                      </label>
                      <label className="campo campo-mini">
                        <span>Dano</span>
                        <input
                          value={item.damage}
                          maxLength={120}
                          placeholder="1d8"
                          onChange={(evento) => atualizar(indice, { damage: evento.target.value })}
                        />
                      </label>
                      <label className="campo campo-mini">
                        <span>Valor</span>
                        <input
                          value={item.value}
                          maxLength={80}
                          placeholder="15 po"
                          onChange={(evento) => atualizar(indice, { value: evento.target.value })}
                        />
                      </label>
                    </div>
                    <textarea
                      rows={2}
                      maxLength={2000}
                      value={item.description}
                      placeholder="Descrição, propriedades, observações…"
                      aria-label={`Descrição de ${item.name || 'item'}`}
                      onChange={(evento) => atualizar(indice, { description: evento.target.value })}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="inventario-grupos">
          {grupos.map((grupo) => (
            <div key={grupo.categoria} className="inventario-grupo">
              <h3>{iconeCategoriaItem(grupo.categoria)} {grupo.nome}</h3>
              <ul>
                {grupo.itens.map((item) => (
                  <li key={item.id}>
                    <span className="inventario-icone" aria-hidden="true">{item.icon || iconeCategoriaItem(item.category)}</span>
                    <div>
                      <strong>
                        {item.name}
                        {item.quantity > 1 && <span className="inventario-qtd"> ×{item.quantity}</span>}
                        {item.equipped && <span className="selo-equipado">equipado</span>}
                      </strong>
                      {(item.damage || item.defense > 0 || item.value) && (
                        <small>
                          {[
                            item.damage,
                            item.defense > 0 ? `+${item.defense} CA` : '',
                            item.value,
                          ].filter(Boolean).join(' · ')}
                        </small>
                      )}
                      {item.description && <p className="texto-dnd texto-quebrado">{item.description}</p>}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}

      {podeEditar && (
        <form action={enviar} className="formulario-inventario">
          <input type="hidden" name="inventario" value={JSON.stringify(lista.filter((item) => item.name.trim()))} />
          {usuarioId && <input type="hidden" name="usuarioId" value={usuarioId} />}
          <p className="ajuda-campo inventario-ajuda">
            Adicionar item, trocar do catálogo e marcar “Equipado” já salvam na hora. Depois de editar os campos de um item, toque em Salvar inventário.
          </p>
          <div className="inventario-salvar-fixo">
            {estado.mensagem && (
              <p className={`aviso ${estado.situacao}`} aria-live="polite">{estado.mensagem}</p>
            )}
            <button type="submit" className="botao-dnd" disabled={pendente}>
              {pendente ? 'Salvando…' : 'Salvar inventário'}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
