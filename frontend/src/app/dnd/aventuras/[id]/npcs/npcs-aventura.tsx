'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { BotaoConfirmar } from '../botao-confirmar';
import { resumoNpc, rotuloTipoNpc, tiposNpc, type Npc, type TipoNpc } from '../../../dados-npcs';
import {
  criarNpcNaAventura,
  desvincularNpcAventura,
  duplicarNpc,
  vincularNpcAventura,
} from '../../../npcs/acoes-npcs';

type FiltroTipo = TipoNpc | 'todos';

type Props = {
  aventuraId: string;
  vinculados: Npc[];
  /** NPCs da biblioteca que ainda não estão nesta aventura. */
  disponiveis: Npc[];
};

export function NpcsAventura({ aventuraId, vinculados, disponiveis }: Props) {
  const [busca, setBusca] = useState('');
  const [tipo, setTipo] = useState<FiltroTipo>('todos');

  const filtrados = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return vinculados.filter((npc) => {
      if (tipo !== 'todos' && npc.kind !== tipo) return false;
      if (!termo) return true;
      const resumo = resumoNpc(npc);
      return (
        npc.name.toLowerCase().includes(termo) ||
        resumo.identidade.toLowerCase().includes(termo)
      );
    });
  }, [vinculados, busca, tipo]);

  return (
    <>
      <div className="grade-lateral">
        <section className="painel-dnd" aria-labelledby="titulo-criar-npc-aventura">
          <h2 id="titulo-criar-npc-aventura">Criar ficha nesta aventura</h2>
          <p className="texto-dnd">
            A ficha nasce na sua biblioteca e já fica vinculada a esta aventura. Você será levado ao
            editor completo para preencher os detalhes.
          </p>
          <form action={criarNpcNaAventura} className="formulario-simples formulario-inline">
            <input type="hidden" name="aventuraId" value={aventuraId} />
            <label className="campo">
              <span>Nome</span>
              <input name="name" maxLength={120} placeholder="Ex.: Ferreiro Bento" required />
            </label>
            <label className="campo campo-estreito">
              <span>Tipo</span>
              <select name="kind" defaultValue="npc">
                {tiposNpc.map((item) => (
                  <option key={item.chave} value={item.chave}>{item.rotulo}</option>
                ))}
              </select>
            </label>
            <div className="acoes-formulario">
              <button type="submit" className="botao-dnd">Criar e abrir ficha</button>
            </div>
          </form>
        </section>

        <aside className="coluna-lateral">
          <section className="painel-dnd" aria-labelledby="titulo-vincular-npc">
            <h2 id="titulo-vincular-npc">Vincular da biblioteca</h2>
            {disponiveis.length > 0 ? (
              <form action={vincularNpcAventura} className="formulario-simples">
                <input type="hidden" name="aventuraId" value={aventuraId} />
                <label className="campo">
                  <span>NPC, aliado ou vilão</span>
                  <select name="npcId" defaultValue="" required>
                    <option value="" disabled>Escolha uma ficha</option>
                    {disponiveis.map((npc) => (
                      <option key={npc.id} value={npc.id}>
                        {npc.name} · {rotuloTipoNpc(npc.kind)}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="acoes-formulario">
                  <button type="submit" className="botao-dnd-secundario">Vincular à aventura</button>
                </div>
              </form>
            ) : (
              <p className="texto-dnd">
                {vinculados.length > 0
                  ? 'Todas as fichas da sua biblioteca já estão nesta aventura.'
                  : 'Sua biblioteca ainda está vazia. Crie a primeira ficha ao lado ou em NPCs e aliados.'}
              </p>
            )}
            <div className="acoes-formulario">
              <Link href="/dnd/npcs" className="botao-dnd-secundario">Abrir biblioteca</Link>
            </div>
          </section>
        </aside>
      </div>

      <section className="painel-dnd" aria-labelledby="titulo-npcs-vinculados">
        <h2 id="titulo-npcs-vinculados">
          Fichas nesta aventura
          <span className="contador-dnd">{vinculados.length}</span>
        </h2>

        <div className="linha-filtros">
          <label className="campo">
            <span>Buscar nesta aventura</span>
            <input
              type="search"
              value={busca}
              placeholder="Ex.: Aldric, goblin, mercador…"
              onChange={(evento) => setBusca(evento.target.value)}
            />
          </label>
          <div className="chips-categoria" role="group" aria-label="Filtrar por tipo">
            {([{ chave: 'todos', rotulo: 'Todos' }, ...tiposNpc] as { chave: FiltroTipo; rotulo: string }[]).map((item) => (
              <button
                key={item.chave}
                type="button"
                aria-pressed={tipo === item.chave}
                onClick={() => setTipo(item.chave)}
              >
                {item.rotulo}
              </button>
            ))}
          </div>
        </div>

        {filtrados.length > 0 ? (
          <div className="grade-criaturas">
            {filtrados.map((npc) => {
              const resumo = resumoNpc(npc);
              return (
                <article key={npc.id} className="cartao-criatura cartao-npc">
                  <header>
                    <strong>{npc.name}</strong>
                    <span className={`selo-tipo-npc ${npc.kind}`}>{rotuloTipoNpc(npc.kind)}</span>
                  </header>
                  <small className="categoria-criatura">
                    {resumo.identidade || 'Identidade ainda não preenchida'}
                  </small>
                  <dl>
                    <div><dt>Nível</dt><dd>{resumo.nivel}</dd></div>
                    <div><dt>CA</dt><dd>{resumo.ca}</dd></div>
                    <div><dt>PV</dt><dd>{resumo.vida}</dd></div>
                  </dl>
                  <div className="acoes-criatura">
                    <Link href={`/dnd/npcs/${npc.id}`} className="botao-dnd-secundario">
                      Abrir ficha
                    </Link>
                    <form action={duplicarNpc}>
                      <input type="hidden" name="npcId" value={npc.id} />
                      <input type="hidden" name="aventuraId" value={aventuraId} />
                      <button type="submit" className="botao-dnd-secundario">Duplicar</button>
                    </form>
                    <form action={desvincularNpcAventura}>
                      <input type="hidden" name="aventuraId" value={aventuraId} />
                      <input type="hidden" name="npcId" value={npc.id} />
                      <BotaoConfirmar
                        mensagem={`Desvincular “${npc.name}” desta aventura? A ficha continua na sua biblioteca.`}
                        className="botao-dnd-secundario perigo"
                      >
                        Desvincular
                      </BotaoConfirmar>
                    </form>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="estado-vazio">
            <strong>
              {vinculados.length === 0
                ? 'Nenhum NPC ou aliado nesta aventura ainda.'
                : 'Nenhum resultado com esses filtros.'}
            </strong>
            <span>
              {vinculados.length === 0
                ? 'Crie uma ficha ao lado, vincule uma da biblioteca ou importe duplicando uma existente.'
                : 'Tente outro termo ou volte para “Todos”.'}
            </span>
          </div>
        )}
      </section>
    </>
  );
}
