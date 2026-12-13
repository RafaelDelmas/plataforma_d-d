import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { requisitarApi } from '../../../../infraestrutura/api';
import { exigirUsuario, obterTokenSessao } from '../../../../infraestrutura/sessao';
import { salvarNpc } from '../acoes-npcs';
import { BotaoConfirmar } from '../../aventuras/[id]/botao-confirmar';
import { carregarPericiasCustom } from '../../carregar-pericias';
import { normalizarConteudo } from '../../dados-ficha';
import { resumoNpc, rotuloRelacaoNpc, rotuloTipoNpc, tiposNpc, tiposRelacaoNpc, type Npc } from '../../dados-npcs';
import { FormularioFicha } from '../../formulario-ficha';
import {
  adicionarRelacaoNpc,
  atualizarMetadadosNpc,
  duplicarNpc,
  excluirNpc,
  removerRelacaoNpc,
} from '../acoes-npcs';

export const metadata: Metadata = { title: 'Ficha de NPC | D&D' };

export default async function PaginaNpc({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ erro?: string }>;
}) {
  const usuario = await exigirUsuario();
  if (usuario.role !== 'admin' && !usuario.isMaster) redirect('/dnd');

  const { id } = await params;
  const { erro } = await searchParams;
  const token = await obterTokenSessao();
  const resposta = await requisitarApi(`/npcs/${encodeURIComponent(id)}`, undefined, token).catch(() => null);
  if (resposta?.status === 401) redirect('/login');
  if (resposta?.status === 403) redirect('/dnd');
  if (resposta?.status === 404) notFound();

  if (!resposta?.ok) {
    return (
      <main className="pagina-dnd">
        <header>
          <p className="rotulo-dnd">Biblioteca do mestre</p>
          <h1>Ficha indisponível</h1>
          <p className="introducao-dnd">Não foi possível carregar esta ficha agora.</p>
        </header>
        <Link href="/dnd/npcs" className="botao-dnd-secundario">Voltar para a biblioteca</Link>
      </main>
    );
  }

  const npc = await resposta.json() as Npc;
  const periciasCustom = await carregarPericiasCustom();
  const conteudo = normalizarConteudo(npc.content, periciasCustom);
  const resumo = resumoNpc(npc);
  const aventuras = npc.adventures ?? [];
  const relacoes = npc.relations ?? [];

  const respostaBiblioteca = await requisitarApi('/npcs', undefined, token).catch(() => null);
  const biblioteca: Npc[] = respostaBiblioteca?.ok ? await respostaBiblioteca.json() : [];
  const candidatos = biblioteca.filter((item) => item.id !== npc.id);

  return (
    <main className="pagina-dnd">
      <nav className="migalhas-dnd" aria-label="Você está aqui">
        <Link href="/dnd/npcs">NPCs e aliados</Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">{npc.name}</span>
      </nav>

      <header className="cabecalho-ficha">
        <div className="identidade-ficha">
          <p className="rotulo-dnd">Biblioteca do mestre</p>
          <h1>{npc.name}</h1>
          <ul className="chips-ficha">
            <li className={`chip-ficha chip-tipo-npc ${npc.kind}`}>{rotuloTipoNpc(npc.kind)}</li>
            {resumo.identidade && <li className="chip-ficha">{resumo.identidade}</li>}
            <li className="chip-ficha">Nível {resumo.nivel}</li>
            <li className="chip-ficha">{resumo.vida} PV · CA {resumo.ca}</li>
            {conteudo.actions.length > 0 && (
              <li className="chip-ficha">{conteudo.actions.length} {conteudo.actions.length === 1 ? 'ação' : 'ações'}</li>
            )}
          </ul>
        </div>
        <div className="acoes-editor">
          <Link href="/dnd/npcs" className="botao-dnd-secundario">Voltar</Link>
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
      </header>

      {erro && <p className="aviso erro" role="alert">{erro}</p>}

      <div className="grade-lateral">
        <section className="painel-dnd" aria-labelledby="titulo-metadados-npc">
          <h2 id="titulo-metadados-npc">Identificação</h2>
          <p className="texto-dnd">
            O nome também é o nome do personagem exibido na ficha. O tipo separa NPCs, aliados e vilões
            na biblioteca e nas aventuras.
          </p>
          <form action={atualizarMetadadosNpc} className="formulario-simples formulario-inline">
            <input type="hidden" name="npcId" value={npc.id} />
            <label className="campo">
              <span>Nome</span>
              <input name="name" defaultValue={npc.name} maxLength={120} required />
            </label>
            <label className="campo campo-estreito">
              <span>Tipo</span>
              <select name="kind" defaultValue={npc.kind}>
                {tiposNpc.map((item) => (
                  <option key={item.chave} value={item.chave}>{item.rotulo}</option>
                ))}
              </select>
            </label>
            <div className="acoes-formulario">
              <button type="submit" className="botao-dnd-secundario">Salvar identificação</button>
            </div>
          </form>
        </section>

        <aside className="coluna-lateral">
          <section className="painel-dnd" aria-labelledby="titulo-aventuras-npc">
            <h2 id="titulo-aventuras-npc">
              Aventuras vinculadas
              <span className="contador-dnd">{aventuras.length}</span>
            </h2>
            {aventuras.length > 0 ? (
              <ul className="chips-ficha">
                {aventuras.map((aventura) => (
                  <li key={aventura.id}>
                    <Link href={`/dnd/aventuras/${aventura.id}`} className="chip-ficha">
                      {aventura.name}
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="texto-dnd">
                Esta ficha ainda não está em nenhuma aventura. Abra uma aventura e use a seção
                <strong> NPCs e aliados</strong> para vinculá-la.
              </p>
            )}
          </section>
          <section className="painel-dnd" aria-labelledby="titulo-relacoes-npc">
            <h2 id="titulo-relacoes-npc">
              Relações
              <span className="contador-dnd">{relacoes.length}</span>
            </h2>
            <p className="texto-dnd">
              Aliados e inimigos desta ficha. A relação aparece na ficha das duas pontas.
            </p>

            {relacoes.length > 0 ? (
              <ul className="lista-relacoes-npc">
                {relacoes.map((relacao) => (
                  <li key={relacao.id}>
                    <span className={`selo-relacao-npc ${relacao.kind}`}>
                      {rotuloRelacaoNpc(relacao.kind)}
                    </span>
                    <Link href={`/dnd/npcs/${relacao.npc.id}`} className="nome-relacao">
                      {relacao.npc.name}
                    </Link>
                    <form action={removerRelacaoNpc}>
                      <input type="hidden" name="npcId" value={npc.id} />
                      <input type="hidden" name="relacaoId" value={relacao.id} />
                      <button type="submit" className="botao-dnd-secundario pequeno">Remover</button>
                    </form>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="texto-dnd">Nenhuma relação registrada ainda.</p>
            )}

            {candidatos.length > 0 ? (
              <form action={adicionarRelacaoNpc} className="formulario-simples formulario-relacao">
                <input type="hidden" name="npcId" value={npc.id} />
                <label className="campo">
                  <span>Outra ficha</span>
                  <select name="relatedNpcId" defaultValue="" required>
                    <option value="" disabled>Escolha uma ficha</option>
                    {candidatos.map((candidato) => (
                      <option key={candidato.id} value={candidato.id}>
                        {candidato.name} · {rotuloTipoNpc(candidato.kind)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="campo campo-estreito">
                  <span>Relação</span>
                  <select name="kind" defaultValue="aliado">
                    {tiposRelacaoNpc.map((item) => (
                      <option key={item.chave} value={item.chave}>{item.rotulo}</option>
                    ))}
                  </select>
                </label>
                <div className="acoes-formulario">
                  <button type="submit" className="botao-dnd-secundario">Adicionar relação</button>
                </div>
              </form>
            ) : (
              <p className="texto-dnd">
                Crie outra ficha na biblioteca para montar relações.
              </p>
            )}
          </section>
        </aside>
      </div>

      <section className="painel-dnd" aria-labelledby="titulo-editor-npc">
        <h2 id="titulo-editor-npc">Ficha completa</h2>
        <p className="texto-dnd">
          Use os mesmos campos da ficha de personagem. As alterações valem para todas as aventuras em que
          este NPC estiver vinculado; para criar uma variação sem afetar as outras, use <strong>Duplicar</strong>.
        </p>
        <FormularioFicha
          conteudo={conteudo}
          periciasCustom={periciasCustom}
          caminhoDeVolta="/dnd/npcs"
          acao={salvarNpc}
          rotuloNome="Nome do NPC ou aliado"
          mostrarAcoes
          camposOcultos={{ npcId: npc.id, kind: npc.kind, nomeAtual: npc.name }}
        />
      </section>
    </main>
  );
}
