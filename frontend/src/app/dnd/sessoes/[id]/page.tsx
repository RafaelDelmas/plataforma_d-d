import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { requisitarApi } from '../../../../infraestrutura/api';
import { exigirUsuario, obterTokenSessao } from '../../../../infraestrutura/sessao';
import { encerrarSessao, iniciarSessao, vincularAventura } from '../../acoes-sessoes';
import { normalizarConteudo, type BatalhaSessao, type CronometroSessao, type ImagemSessao, type LinhaMesa, type MapaCombate, type ProjecaoSessao, type Rolagem } from '../../dados-ficha';
import { FormularioConvite } from '../../formulario-convite';
import { FormularioExcluirSessao } from '../../formulario-excluir-sessao';
import { GaleriaSessao } from '../../galeria-sessao';
import { MapaCombate as MapaDoCombate } from '../../mapa-combate';
import { NotasMesa } from '../../notas-mesa';
import { NotificacoesFichaSessao } from '../../notificacoes-ficha-sessao';
import { PainelBatalha } from '../../painel-batalha';
import { PainelCronometro } from '../../painel-cronometro';
import { PainelDescanso } from '../../painel-descanso';
import { PainelMesa } from '../../painel-mesa';
import { PainelRolagens } from '../../painel-rolagens';
import { Sanfonas, type SecaoSanfona } from '../../sanfonas';
import { StatusTempoReal } from '../../status-tempo-real';
import { AtualizacaoPeriodica } from '../../atualizacao-periodica';

export const metadata: Metadata = { title: 'Sessão | D&D' };

type Conta = { id: string; name: string; email: string; role: 'admin' | 'user' };

type StatusSessao = 'scheduled' | 'active' | 'finished';

type DetalheSessao = {
  id: string;
  name: string;
  ownerId: string;
  ownerName: string;
  adventureId: string | null;
  adventureName: string | null;
  status: StatusSessao;
  startsAt: string | null;
  createdAt: string;
  isOwner: boolean;
  members: Conta[];
  pendingInvites: { id: string; userId: string; name: string; email: string; createdAt: string }[];
  board: LinhaMesa[];
  notes: string | null;
  rolls: Rolagem[];
  combatMap: MapaCombate | null;
  timer: CronometroSessao | null;
  images: ImagemSessao[];
  projection: ProjecaoSessao | null;
  battle: BatalhaSessao | null;
};

type ResumoAventura = { id: string; name: string };

function rotuloStatus(status: StatusSessao) {
  if (status === 'active') return 'Em andamento';
  if (status === 'finished') return 'Encerrada';
  return 'Agendada';
}

function resumirTexto(texto: string | null | undefined, limite = 80) {
  const limpo = (texto ?? '').replace(/\s+/g, ' ').trim();
  if (!limpo) return '';
  return limpo.length > limite ? `${limpo.slice(0, limite).trimEnd()}…` : limpo;
}

function formatarDataHora(iso: string) {
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) return 'data desconhecida';
  return data.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}

function formatarData(iso: string) {
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) return 'data desconhecida';
  return data.toLocaleDateString('pt-BR');
}

export default async function PaginaSessao(props: { params: Promise<{ id: string }> }) {
  const { id } = await props.params;
  const usuario = await exigirUsuario();
  const token = await obterTokenSessao();

  const resposta = await requisitarApi(`/sessions/${encodeURIComponent(id)}`, undefined, token).catch(() => null);
  if (resposta?.status === 401) redirect('/login');
  if (resposta?.status === 403) redirect('/dnd/sessoes');
  if (resposta?.status === 404) notFound();

  if (!resposta?.ok) {
    return (
      <main className="pagina-dnd">
        <header>
          <p className="rotulo-dnd">Mesa</p>
          <h1>Sessão</h1>
          <p className="introducao-dnd">Não foi possível carregar esta sessão agora.</p>
        </header>
        <section className="painel-dnd">
          <div className="acoes-formulario">
            <Link href="/dnd/sessoes" className="botao-dnd-secundario">Voltar</Link>
          </div>
        </section>
      </main>
    );
  }

  const sessao = (await resposta.json()) as DetalheSessao;

  let notas = '';
  if (sessao.status === 'scheduled') {
    const respostaNotas = await requisitarApi('/sheets/me', undefined, token).catch(() => null);
    if (respostaNotas?.ok) notas = normalizarConteudo((await respostaNotas.json()).content).notes;
  }

  let diretorio: { id: string; name: string; email: string }[] = [];
  let aventurasDoMestre: ResumoAventura[] = [];
  if (sessao.isOwner) {
    const [respostaUsuarios, respostaAventuras] = await Promise.all([
      requisitarApi('/users', undefined, token).catch(() => null),
      requisitarApi('/adventures', undefined, token).catch(() => null),
    ]);
    if (respostaUsuarios?.ok) {
      const excluidos = new Set([
        sessao.ownerId,
        ...sessao.members.map((membro) => membro.id),
        ...sessao.pendingInvites.map((convite) => convite.userId),
      ]);
      const todos = (await respostaUsuarios.json()) as typeof diretorio;
      diretorio = todos.filter((conta) => !excluidos.has(conta.id));
    }
    if (respostaAventuras?.ok) {
      const lista = (await respostaAventuras.json()) as { id: string; name: string }[];
      aventurasDoMestre = lista.map((aventura) => ({ id: aventura.id, name: aventura.name }));
    }
  }

  const participantes = [
    { id: sessao.ownerId, name: sessao.ownerName },
    ...sessao.members.map((membro) => ({ id: membro.id, name: membro.name })),
  ];

  const totalParticipantes = sessao.members.length + 1;
  const totalImagens = sessao.images?.length ?? 0;
  const totalTokens = sessao.combatMap?.tokens.length ?? 0;
  const resumoNotas = resumirTexto(sessao.notes) || 'O mestre ainda não escreveu notas';
  const resumoAnotacoes = resumirTexto(notas) || 'Registre itens, lembretes e planos';
  const cronometroAtivo = Boolean(sessao.timer?.startedAt);
  const cronometroEncerrado = Boolean(sessao.timer?.endedAt);
  const rotuloCronometro = cronometroEncerrado
    ? 'Sessão encerrada · resumo do tempo'
    : sessao.timer?.runningSince
      ? 'Cronômetro rodando'
      : cronometroAtivo
        ? 'Cronômetro pausado'
        : 'Cronômetro não iniciado';

  const secoesPrincipais: SecaoSanfona[] = [];

  if (sessao.status === 'scheduled') {
    secoesPrincipais.push({
      id: 'anotacoes',
      rotulo: 'Suas anotações',
      icone: '📔',
      resumo: resumoAnotacoes,
      conteudo: (
        <div id="anotacoes" className="destaque-notas">
          <p className="texto-dnd">
            Suas anotações ficam em destaque até a sessão começar — e podem ser escritas a qualquer momento.
          </p>
          {notas.trim() ? (
            <div className="notas-destaque">{notas}</div>
          ) : (
            <div className="estado-vazio">
              <strong>Nenhuma anotação ainda.</strong>
              <span>Registre itens, lembretes e planos antes da sessão.</span>
            </div>
          )}
          <div className="acoes-formulario">
            <Link href="/dnd/minha-ficha#anotacoes" className="botao-dnd">Escrever anotações</Link>
          </div>
        </div>
      ),
    });
  }

  if (sessao.isOwner && (sessao.status === 'scheduled' || sessao.status === 'active')) {
    secoesPrincipais.push({
      id: 'gerenciar',
      rotulo: 'Gerenciar sessão',
      icone: '⚙️',
      resumo: sessao.status === 'scheduled'
        ? 'Iniciar a sessão e vincular a aventura'
        : 'Encerrar a sessão e ajustar a aventura',
      conteudo: (
        <div id="gerenciar">
          <p className="texto-dnd">
            {sessao.status === 'scheduled'
              ? 'Enquanto a sessão não iniciar, a edição de fichas fica bloqueada para os jogadores.'
              : 'Sessão em andamento: a edição de fichas está liberada. Ao encerrar, ela volta a ficar bloqueada.'}
          </p>
          <div className="acoes-formulario">
            {sessao.status === 'scheduled' ? (
              <form action={iniciarSessao}>
                <input type="hidden" name="sessaoId" value={sessao.id} />
                <button type="submit" className="botao-dnd">Iniciar sessão</button>
              </form>
            ) : (
              <form action={encerrarSessao}>
                <input type="hidden" name="sessaoId" value={sessao.id} />
                <button type="submit" className="botao-dnd-secundario">Encerrar sessão</button>
              </form>
            )}
          </div>

          <h3 className="subtitulo-dnd">Aventura da sessão</h3>
          {aventurasDoMestre.length > 0 ? (
            <form action={vincularAventura} className="formulario-simples">
              <input type="hidden" name="sessaoId" value={sessao.id} />
              <label className="campo">
                <span>Aventura vinculada</span>
                <select name="adventureId" defaultValue={sessao.adventureId ?? ''} required>
                  <option value="" disabled>Escolha uma aventura</option>
                  {aventurasDoMestre.map((aventura) => (
                    <option key={aventura.id} value={aventura.id}>{aventura.name}</option>
                  ))}
                </select>
              </label>
              <div className="acoes-formulario">
                <button type="submit" className="botao-dnd-secundario">Salvar aventura</button>
                {sessao.adventureId && (
                  <Link href={`/dnd/aventuras/${sessao.adventureId}`} className="botao-dnd-secundario">
                    Abrir aventura
                  </Link>
                )}
              </div>
            </form>
          ) : (
            <p className="texto-dnd">
              Você ainda não tem aventuras. <Link href="/dnd/aventuras">Crie uma aventura</Link> para vincular a esta sessão.
            </p>
          )}
        </div>
      ),
    });
  }

  if (sessao.status === 'active') {
    secoesPrincipais.push({
      id: 'mesa',
      rotulo: 'Mesa ao vivo',
      icone: '❤️',
      resumo: `${sessao.board.length} personagens · vida e condições`,
      conteudo: (
        <div id="mesa">
          <p className="texto-dnd">
            Vida e condições de todos os jogadores atualizam em tempo real. O mestre aplica dano e
            condições direto daqui; cada mudança também chega ao próprio jogador.
          </p>
          <PainelMesa
            sessaoId={sessao.id}
            usuarioId={usuario.id}
            isOwner={sessao.isOwner}
            mestre={usuario.role === 'admin' || usuario.isMaster}
            board={sessao.board}
          />
        </div>
      ),
    });

    if (sessao.isOwner) {
      const combatentesBatalha = sessao.battle?.combatants ?? [];
      const ativosBatalha = combatentesBatalha.filter((combatente) => combatente.current > 0).length;
      secoesPrincipais.push({
        id: 'batalha',
        rotulo: 'Modo de batalha',
        icone: '⚔️',
        resumo: combatentesBatalha.length > 0
          ? `${combatentesBatalha.length} ${combatentesBatalha.length === 1 ? 'combatente' : 'combatentes'} · ${ativosBatalha} em pé · contador rápido de PV`
          : 'Contador rápido de PV para qualquer criatura ou aliado',
        conteudo: (
          <div id="batalha">
            <PainelBatalha sessaoId={sessao.id} batalha={combatentesBatalha} />
          </div>
        ),
      });

      secoesPrincipais.push({
        id: 'descanso',
        rotulo: 'Descanso',
        icone: '🌙',
        resumo: 'Restaurar os usos de magias e poderes dos jogadores',
        conteudo: (
          <div id="descanso">
            <PainelDescanso sessaoId={sessao.id} />
          </div>
        ),
      });
    }

    secoesPrincipais.push({
      id: 'rolagens',
      rotulo: 'Rolagens',
      icone: '🎲',
      resumo: sessao.rolls.length > 0
        ? `${sessao.rolls.length} rolagens recentes`
        : 'Role dados para a mesa inteira',
      conteudo: (
        <div id="rolagens">
          <PainelRolagens sessaoId={sessao.id} rolagens={sessao.rolls} />
        </div>
      ),
    });
  }

  if (sessao.status === 'active' || sessao.isOwner) {
    secoesPrincipais.push({
      id: 'combate',
      rotulo: 'Cenário',
      icone: '🗺️',
      resumo: totalTokens > 0
        ? `${totalTokens} tokens posicionados`
        : 'Monte o cenário com chão, títulos e tokens',
      conteudo: (
        <div id="combate">
          <MapaDoCombate
            sessaoId={sessao.id}
            isOwner={sessao.isOwner}
            mapa={sessao.combatMap}
            participantes={participantes}
          />
        </div>
      ),
    });
  }

  secoesPrincipais.push({
    id: 'galeria',
    rotulo: 'Imagens e projetor',
    icone: '🖼️',
    resumo: totalImagens > 0
      ? `${totalImagens} ${totalImagens === 1 ? 'imagem no mural' : 'imagens no mural'}`
      : 'Mural de mapas, retratos e pistas',
    conteudo: (
      <div id="galeria">
        <GaleriaSessao
          sessaoId={sessao.id}
          isOwner={sessao.isOwner}
          imagens={sessao.images ?? []}
          projecao={sessao.projection ?? null}
        />
      </div>
    ),
  });

  secoesPrincipais.push({
    id: 'notas',
    rotulo: 'Notas da mesa',
    icone: '📝',
    resumo: resumoNotas,
    conteudo: (
      <div id="notas">
        <NotasMesa sessaoId={sessao.id} isOwner={sessao.isOwner} notes={sessao.notes} />
      </div>
    ),
  });

  if (sessao.isOwner || sessao.timer || sessao.status === 'finished') {
    secoesPrincipais.push({
      id: 'cronometro',
      rotulo: sessao.status === 'finished' ? 'Resumo da sessão' : 'Cronômetro',
      icone: '⏱️',
      resumo: rotuloCronometro,
      conteudo: (
        <PainelCronometro
          sessaoId={sessao.id}
          isOwner={sessao.isOwner}
          status={sessao.status}
          cronometro={sessao.timer}
        />
      ),
    });
  }

  const secoesLateral: SecaoSanfona[] = [
    {
      id: 'jogadores',
      rotulo: 'Jogadores',
      icone: '👥',
      resumo: `${totalParticipantes} na mesa`,
      conteudo: (
        <div className="lista-fichas">
          <div className="linha-ficha">
            <span className="detalhes-ficha">
              <strong>{sessao.ownerName}</strong>
              <small>Mestre da sessão</small>
            </span>
            <span className="chip-ficha">Mestre</span>
          </div>
          {sessao.members.map((membro) => (
            <div key={membro.id} className="linha-ficha">
              <span className="detalhes-ficha">
                <strong>{membro.name}</strong>
                <small>{membro.email}</small>
              </span>
              <span className="chip-ficha">Participante</span>
            </div>
          ))}
        </div>
      ),
    },
  ];

  if (sessao.isOwner) {
    secoesLateral.push({
      id: 'convites',
      rotulo: 'Convidar jogador',
      icone: '✉️',
      resumo: sessao.pendingInvites.length > 0
        ? `${sessao.pendingInvites.length} ${sessao.pendingInvites.length === 1 ? 'convite pendente' : 'convites pendentes'}`
        : 'Convide participantes para a mesa',
      conteudo: (
        <div>
          {diretorio.length > 0 ? (
            <FormularioConvite sessaoId={sessao.id} usuarios={diretorio} />
          ) : (
            <p className="texto-dnd">Todos os usuários já participam ou já foram convidados.</p>
          )}

          {sessao.pendingInvites.length > 0 && (
            <>
              <h3 className="subtitulo-dnd">Convites pendentes</h3>
              <div className="lista-fichas">
                {sessao.pendingInvites.map((convite) => (
                  <div key={convite.id} className="linha-ficha">
                    <span className="detalhes-ficha">
                      <strong>{convite.name}</strong>
                      <small>{convite.email} · convidado em {formatarData(convite.createdAt)}</small>
                    </span>
                    <span className="chip-ficha chip-vazio">Aguardando resposta</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      ),
    });
  }

  const secoesPerigo: SecaoSanfona[] = sessao.isOwner
    ? [
        {
          id: 'excluir',
          rotulo: 'Excluir sessão',
          icone: '⚠️',
          resumo: 'Ação permanente — não pode ser desfeita',
          conteudo: (
            <div className="zona-perigo">
              <p className="texto-dnd">
                {sessao.status === 'finished'
                  ? 'A sessão já foi encerrada. Excluí-la apaga todo o conteúdo criado nela.'
                  : 'Esta ação remove a sessão e tudo o que foi criado nela. Não pode ser desfeita.'}
              </p>
              <div className="acoes-formulario">
                <FormularioExcluirSessao
                  sessaoId={sessao.id}
                  confirmacao={`Excluir a sessão "${sessao.name}" e todo o conteúdo dela? Esta ação não pode ser desfeita.`}
                />
              </div>
            </div>
          ),
        },
      ]
    : [];

  return (
    <main className={`pagina-dnd ${sessao.isOwner ? 'pagina-sessao-mestre' : 'pagina-sessao-jogador'}`}>
      <AtualizacaoPeriodica ativo={sessao.status !== 'finished'} intervalo={4000} />
      {sessao.isOwner && sessao.status === 'active' && (
        <NotificacoesFichaSessao sessaoId={sessao.id} />
      )}
      <header className={`cabecalho-ficha cabecalho-sessao ${sessao.status}`}>
        <div className="identidade-ficha">
          <p className="rotulo-dnd">Sessão</p>
          <h1>{sessao.name}</h1>
          <p className="meta-ficha">
            Mestre: {sessao.ownerName} · criada em {formatarData(sessao.createdAt)}
          </p>
          <ul className="chips-ficha">
            <li className={`chip-ficha chip-status ${sessao.status}`}>{rotuloStatus(sessao.status)}</li>
            {sessao.status === 'active' && (
              <li className="chip-ficha chip-ao-vivo">
                <span className="ponto-ao-vivo" aria-hidden="true" /> Ao vivo agora
              </li>
            )}
            <li className="chip-ficha">{participantes.length} na mesa</li>
            {sessao.startsAt && (
              <li className="chip-ficha">Início previsto: {formatarDataHora(sessao.startsAt)}</li>
            )}
            <li className="chip-ficha">
              {sessao.adventureId ? (
                sessao.isOwner ? (
                  <Link href={`/dnd/aventuras/${sessao.adventureId}`}>Aventura: {sessao.adventureName}</Link>
                ) : (
                  <>Aventura: {sessao.adventureName}</>
                )
              ) : (
                'Sem aventura vinculada'
              )}
            </li>
            <li className="chip-ficha chip-tempo-real">
              <StatusTempoReal />
            </li>
          </ul>
        </div>
        <Link href="/dnd/minha-ficha" className="botao-dnd cabecalho-acao">Minha ficha</Link>
        <Link href="/dnd/sessoes" className="botao-dnd-secundario cabecalho-acao">Voltar</Link>
      </header>

      <nav className="atalhos-sessao-mobile" aria-label="Ir para uma seção da sessão">
        <Link href="/dnd/minha-ficha">Minha ficha</Link>
        {sessao.status === 'active' && sessao.isOwner && <a href="#batalha">Batalha</a>}
        {sessao.status === 'active' && sessao.isOwner && <a href="#descanso">Descanso</a>}
        {sessao.status === 'active' && <a href="#mesa">Mesa</a>}
        {sessao.status === 'active' && <a href="#rolagens">Rolagens</a>}
        {(sessao.status === 'active' || sessao.isOwner) && <a href="#combate">Cenário</a>}
        <a href="#galeria">Imagens</a>
        <a href="#notas">Notas</a>
        {(sessao.isOwner || sessao.timer || sessao.status === 'finished') && <a href="#cronometro">Tempo</a>}
      </nav>

      <div className="sessao-grade">
        <div className="sessao-principal">
          <Sanfonas secoes={secoesPrincipais} />
        </div>

        <aside className="sessao-lateral" aria-label="Jogadores e convites da sessão">
          <Sanfonas secoes={secoesLateral} />
        </aside>

        {sessao.isOwner && (
          <div className="sessao-perigo">
            <Sanfonas secoes={secoesPerigo} />
          </div>
        )}
      </div>
    </main>
  );
}
