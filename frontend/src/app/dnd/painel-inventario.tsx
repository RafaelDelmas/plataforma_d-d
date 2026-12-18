'use client';

import { useEffect, useMemo, useRef, useState, useActionState, startTransition, type FormEvent } from 'react';
import { salvarInventario, type EstadoFicha } from './acoes-ficha';
import {
  categoriasItemEquipamento,
  categoriasItemInventario,
  ehItemEquipamento,
  iconeCategoriaItem,
  itemPadrao,
  itensPorCategoria,
  normalizarInventario,
  nomeCategoriaItem,
  type ItemInventario,
} from './dados-itens';
import { useSocketMesa, type EventoInventario } from './tempo-real/conexao';

const estadoInicial: EstadoFicha = { situacao: 'inicial', mensagem: '' };

export type EscopoItens = 'equipamentos' | 'inventario';

type Props = {
  itens: ItemInventario[];
  /** 'equipamentos' = armas, armaduras e escudos; 'inventario' = poções e itens diversos. */
  escopo?: EscopoItens;
  podeEditar: boolean;
  /** Dono do inventário para gravar pelo endpoint de administrador. Vazio = ficha do próprio jogador. */
  usuarioId?: string;
  /** Dono usado para filtrar o evento ao vivo (sempre o id do jogador). */
  donoId?: string;
  /** Sessão ativa, usada para sincronizar as mudanças ao vivo. */
  sessaoId?: string | null;
  titulo?: string;
  descricao?: string;
  /** Id do título da seção (evita duplicar ids quando o painel aparece num modal). */
  idTitulo?: string;
};

function serializarItens(itens: ItemInventario[]) {
  return JSON.stringify(itens);
}

/**
 * Editor/visualização de itens da ficha em dois escopos separados:
 * - equipamentos: armas, armaduras e escudos (com a marcação “Equipado”);
 * - inventário: poções e itens diversos.
 *
 * Cada painel salva apenas o seu escopo e combina com os itens do outro
 * escopo vindos do servidor, para que editar um não apague o outro.
 * Sempre grava o array `inventory` completo na API.
 */
export function PainelInventario({
  itens,
  escopo = 'inventario',
  podeEditar,
  usuarioId = '',
  donoId,
  sessaoId = null,
  titulo,
  descricao,
  idTitulo = 'titulo-inventario-ficha',
}: Props) {
  const socket = useSocketMesa();
  const ehEquipamento = escopo === 'equipamentos';
  const pertenceAoEscopo = (item: ItemInventario) => ehItemEquipamento(item) === ehEquipamento;
  const categoriasEscopo = ehEquipamento ? categoriasItemEquipamento : categoriasItemInventario;
  const categoriaPadrao = categoriasEscopo[0]?.chave ?? 'outro';

  const [lista, setLista] = useState<ItemInventario[]>(() => normalizarInventario(itens).filter(pertenceAoEscopo));
  const [nomeRapido, setNomeRapido] = useState('');
  const [categoriaRapida, setCategoriaRapida] = useState<string>(categoriaPadrao);
  const [itemExpandido, setItemExpandido] = useState<string | null>(null);
  const [estado, enviar, pendente] = useActionState(salvarInventario, estadoInicial);
  /** Itens do outro escopo na última versão do servidor, preservados ao salvar. */
  const [outros, setOutros] = useState<ItemInventario[]>(() => normalizarInventario(itens).filter((item) => !pertenceAoEscopo(item)));
  const outrosSerialRef = useRef(serializarItens(outros));
  /** Última versão confirmada pelo servidor (só do escopo deste painel). */
  const servidorRef = useRef(serializarItens(normalizarInventario(itens).filter(pertenceAoEscopo)));

  function aplicarDoServidor(novosTodos: ItemInventario[]) {
    const normalizados = normalizarInventario(novosTodos);
    const meus = normalizados.filter(pertenceAoEscopo);
    const outrosNovos = normalizados.filter((item) => !pertenceAoEscopo(item));
    const serialOutros = serializarItens(outrosNovos);
    if (serialOutros !== outrosSerialRef.current) {
      outrosSerialRef.current = serialOutros;
      setOutros(outrosNovos);
    }
    const serialNovo = serializarItens(meus);
    const serialAnterior = servidorRef.current;
    servidorRef.current = serialNovo;
    setLista((atual) => {
      const serialAtual = serializarItens(atual);
      if (serialAtual === serialAnterior || serialAtual === serialNovo) return meus;
      return atual;
    });
  }

  useEffect(() => {
    // Sincroniza com a ficha vinda do servidor, preservando alterações locais ainda não salvas.
    aplicarDoServidor(itens);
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
  const unidades = lista.reduce((total, item) => total + item.quantity, 0);
  const bonusDefesaEquipado = ehEquipamento
    ? lista
        .filter((item) => item.equipped && (item.category === 'armadura' || item.category === 'escudo'))
        .reduce((total, item) => total + item.defense, 0)
    : 0;

  function atualizar(indice: number, parcial: Partial<ItemInventario>) {
    setLista((atual) => atual.map((item, posicao) => (
      posicao === indice ? { ...item, ...parcial } : item
    )));
  }

  /** Junta o escopo editado com os itens do outro escopo (sempre equipamentos antes do inventário). */
  function listaCompleta(listaEscopo: ItemInventario[]) {
    const meus = listaEscopo
      .filter((item) => item.name.trim())
      .map((item) => (ehEquipamento ? item : { ...item, equipped: false }));
    return ehEquipamento ? [...meus, ...outros] : [...outros, ...meus];
  }

  function montarFormulario(itensCompletos: ItemInventario[]) {
    const formulario = new FormData();
    formulario.set('inventario', JSON.stringify(itensCompletos));
    if (usuarioId) formulario.set('usuarioId', usuarioId);
    return formulario;
  }

  /** Grava a lista inteira na hora (usado por ações rápidas: adicionar e equipar). */
  function salvarAgora(novaLista: ItemInventario[]) {
    setLista(novaLista);
    const formulario = montarFormulario(listaCompleta(novaLista));
    startTransition(() => {
      enviar(formulario);
    });
  }

  function adicionarRapido(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const nome = nomeRapido.trim();
    if (!nome || pendente) return;
    const categoria = categoriasEscopo.some((opcao) => opcao.chave === categoriaRapida)
      ? categoriaRapida
      : categoriaPadrao;
    const novo = { ...itemPadrao(categoria), name: nome };
    salvarAgora([...lista, novo]);
    setNomeRapido('');
    setItemExpandido(null);
  }

  function alternarEquipado(indice: number) {
    if (pendente || !ehEquipamento) return;
    salvarAgora(lista.map((item, posicao) => (
      posicao === indice ? { ...item, equipped: !item.equipped } : item
    )));
  }

  const tituloPadrao = ehEquipamento ? 'Equipamentos' : 'Inventário geral/outros itens';
  const descricaoPadrao = ehEquipamento
    ? 'Armas, armaduras e escudos. Marque como “Equipado” o que está em uso; o restante fica na reserva. Durante a sessão, você e o mestre podem editar sem aprovação.'
    : 'Poções, itens gerais, tesouros e outros itens diversos. Durante a sessão, você e o mestre podem adicionar ou remover itens sem aprovação.';

  function renderizarGrupos(classeExtra?: string) {
    return (
      <div className={`inventario-grupos${classeExtra ? ` ${classeExtra}` : ''}`}>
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
                      {ehEquipamento && item.equipped && <span className="selo-equipado">equipado</span>}
                    </strong>
                    {(item.damage || item.defense > 0 || item.value) && (
                      <small>
                        {[
                          item.category === 'arma' ? item.damage : '',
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
    );
  }

  return (
    <section className="painel-dnd inventario-ficha" aria-labelledby={idTitulo}>
      <div className="cabecalho-secao-dnd">
        <h2 id={idTitulo}>
          {titulo ?? tituloPadrao}
          {sessaoId && <span className="chip-status active">ao vivo</span>}
        </h2>
        <ul className="chips-ficha inventario-resumo">
          <li className="chip-ficha">
            {lista.length} {ehEquipamento ? (lista.length === 1 ? 'equipamento' : 'equipamentos') : `${lista.length} linha(s)`}
          </li>
          <li className="chip-ficha">{unidades} unidade(s)</li>
          {ehEquipamento && equipados > 0 && <li className="chip-ficha">{equipados} equipado(s)</li>}
          {ehEquipamento && bonusDefesaEquipado !== 0 && (
            <li className="chip-ficha">{bonusDefesaEquipado > 0 ? '+' : ''}{bonusDefesaEquipado} CA</li>
          )}
        </ul>
      </div>
      <p className="texto-dnd">{descricao ?? descricaoPadrao}</p>

      {podeEditar && (
        <div className="inventario-rapido">
          <form className="inventario-adicionar-rapido" onSubmit={adicionarRapido}>
            <label className="campo inventario-campo-nome">
              <span>{ehEquipamento ? 'Adicionar equipamento rápido' : 'Adicionar item rápido'}</span>
              <input
                value={nomeRapido}
                onChange={(evento) => setNomeRapido(evento.target.value)}
                placeholder={ehEquipamento ? 'Ex.: Espada longa, cota de malha, escudo…' : 'Ex.: Poção de cura, corda, tocha…'}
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
                {categoriasEscopo.map((opcao) => (
                  <option key={opcao.chave} value={opcao.chave}>{opcao.nome}</option>
                ))}
              </select>
            </label>
            <button type="submit" className="botao-dnd" disabled={pendente || !nomeRapido.trim()}>
              {pendente ? 'Salvando…' : '+ Adicionar'}
            </button>
          </form>
        </div>
      )}

      {lista.length === 0 ? (
        <div className="estado-vazio">
          <strong>{ehEquipamento ? 'Nenhum equipamento registrado.' : 'Inventário vazio.'}</strong>
          <span>
            {podeEditar
              ? `Digite o nome acima e toque em + Adicionar para incluir o primeiro ${ehEquipamento ? 'equipamento' : 'item'}.`
              : ehEquipamento
                ? 'Nenhuma arma, armadura ou escudo registrado nesta ficha.'
                : 'Nenhuma poção ou item diverso registrado nesta ficha.'}
          </span>
        </div>
      ) : podeEditar ? (
        <>
        <div className="inventario-edicao">
          {lista.map((item, indice) => {
            const aberto = itemExpandido === item.id;
            const detalhes = [
              item.category === 'arma' ? item.damage : '',
              item.defense !== 0 ? `${item.defense > 0 ? '+' : ''}${item.defense} CA` : '',
              item.value,
            ].filter(Boolean).join(' · ');
            return (
              <div
                className={`item-inventario-edicao${ehEquipamento && item.equipped ? ' equipado' : ''}${aberto ? ' aberto' : ''}`}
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
                      <small>
                        {detalhes || nomeCategoriaItem(item.category)}
                        {ehEquipamento && item.equipped ? ' · equipado' : ''}
                      </small>
                    </span>
                  </button>

                  {ehEquipamento && (
                    <label className="item-equipado item-equipado-linha" title="Item equipado">
                      <input
                        type="checkbox"
                        checked={item.equipped}
                        disabled={pendente}
                        onChange={() => alternarEquipado(indice)}
                      />
                      <span>Equipado</span>
                    </label>
                  )}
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
                        placeholder={ehEquipamento ? 'Nome do equipamento' : 'Nome do item'}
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
                          {!categoriasEscopo.some((opcao) => opcao.chave === item.category) && (
                            <option value={item.category}>{nomeCategoriaItem(item.category)}</option>
                          )}
                          {categoriasEscopo.map((opcao) => (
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
                      {ehEquipamento && (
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
                      )}
                      {ehEquipamento && (
                        <label className="campo campo-mini">
                          <span>Dano</span>
                          <input
                            value={item.damage}
                            maxLength={120}
                            placeholder="1d8"
                            onChange={(evento) => atualizar(indice, { damage: evento.target.value })}
                          />
                        </label>
                      )}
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
                      placeholder={ehEquipamento ? 'Propriedades, bônus, observações…' : 'Efeito, quantidade de cargas, observações…'}
                      aria-label={`Descrição de ${item.name || 'item'}`}
                      onChange={(evento) => atualizar(indice, { description: evento.target.value })}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
        {/* Versão limpa usada apenas na impressão/PDF, mesmo durante a sessão ao vivo. */}
        {renderizarGrupos('inventario-impressao')}
        </>
      ) : (
        renderizarGrupos()
      )}

      {podeEditar && (
        <form action={enviar} className="formulario-inventario">
          <input type="hidden" name="inventario" value={JSON.stringify(listaCompleta(lista))} />
          {usuarioId && <input type="hidden" name="usuarioId" value={usuarioId} />}
          <p className="ajuda-campo inventario-ajuda">
            {ehEquipamento
              ? 'Adicionar equipamento e marcar “Equipado” já salvam na hora. Depois de editar os campos de um equipamento, toque em Salvar equipamentos.'
              : 'Adicionar item já salva na hora. Depois de editar os campos de um item, toque em Salvar inventário.'}
          </p>
          <div className="inventario-salvar-fixo">
            {estado.mensagem && (
              <p className={`aviso ${estado.situacao}`} aria-live="polite">{estado.mensagem}</p>
            )}
            <button type="submit" className="botao-dnd" disabled={pendente}>
              {pendente ? 'Salvando…' : ehEquipamento ? 'Salvar equipamentos' : 'Salvar inventário'}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
