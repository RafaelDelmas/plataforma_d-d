'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { BotaoConfirmar } from '../aventuras/[id]/botao-confirmar';
import { resumoNpc, rotuloTipoNpc, tiposNpc, type Npc, type TipoNpc } from '../dados-npcs';
import { criarNpcBiblioteca, duplicarNpc, excluirNpc } from './acoes-npcs';

type FiltroTipo = TipoNpc | 'todos';

export function BibliotecaNpcs({ npcs }: { npcs: Npc[] }) {
  const [busca, setBusca] = useState('');
  const [tipo, setTipo] = useState<FiltroTipo>('todos');

  const filtrados = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return npcs.filter((npc) => {
      if (tipo !== 'todos' && npc.kind !== tipo) return false;
      if (!termo) return true;
      const resumo = resumoNpc(npc);
      return (
        npc.name.toLowerCase().includes(termo) ||
        resumo.identidade.toLowerCase().includes(termo)
      );
    });
  }, [npcs, busca, tipo]);

  return (
    <>
      <section className="painel-dnd" aria-labelledby="titulo-nova-ficha-npc">
        <h2 id="titulo-nova-ficha-npc">Nova ficha de NPC, aliado ou vilão</h2>
        <p className="texto-dnd">
          A ficha é criada na sua biblioteca e abre direto no editor completo. Depois você pode vinculá-la
          a qualquer aventura.
        </p>
        <form action={criarNpcBiblioteca} className="formulario-simples formulario-inline">
          <label className="campo">
            <span>Nome</span>
            <input name="name" maxLength={120} placeholder="Ex.: Capitão Aldric" required />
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

      <section className="painel-dnd" aria-labelledby="titulo-biblioteca-npcs">
        <h2 id="titulo-biblioteca-npcs">
          Biblioteca
          <span className="contador-dnd">{npcs.length}</span>
        </h2>

        <div className="linha-filtros">
          <label className="campo">
            <span>Buscar NPC, aliado ou vilão</span>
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
                  <p className="nota-criatura">
                    {npc.adventureCount > 0
                      ? `Vinculado a ${npc.adventureCount} aventura${npc.adventureCount > 1 ? 's' : ''}`
                      : 'Ainda não vinculado a uma aventura'}
                  </p>
                  <div className="acoes-criatura">
                    <Link href={`/dnd/npcs/${npc.id}`} className="botao-dnd-secundario">
                      Abrir ficha
                    </Link>
                    <form action={duplicarNpc}>
                      <input type="hidden" name="npcId" value={npc.id} />
                      <button type="submit" className="botao-dnd-secundario">Duplicar</button>
                    </form>
                    <form action={excluirNpc}>
                      <input type="hidden" name="npcId" value={npc.id} />
                      <BotaoConfirmar
                        mensagem={`Excluir a ficha “${npc.name}”? Ela será desvinculada de todas as aventuras.`}
                        className="botao-dnd-secundario perigo"
                      >
                        Excluir
                      </BotaoConfirmar>
                    </form>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="estado-vazio">
            <strong>{npcs.length === 0 ? 'Nenhuma ficha criada ainda.' : 'Nenhum resultado com esses filtros.'}</strong>
            <span>
              {npcs.length === 0
                ? 'Crie a primeira ficha acima e preencha os detalhes no editor.'
                : 'Tente outro termo ou volte para “Todos”.'}
            </span>
          </div>
        )}
      </section>
    </>
  );
}
