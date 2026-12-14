import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { requisitarApi } from '../../infraestrutura/api';
import { exigirUsuario, obterTokenSessao } from '../../infraestrutura/sessao';
import { calcularDefesas, normalizarConteudo, porcentagemVida } from './dados-ficha';

export const metadata: Metadata = { title: 'D&D | Plataforma Jogos' };

type ResumoSessao = {
  id: string;
  name: string;
  ownerName: string;
  status: 'scheduled' | 'active' | 'finished';
  startsAt: string | null;
  role: 'owner' | 'member';
};

type Convite = {
  id: string;
  sessionName: string;
  invitedByName: string;
  status: 'scheduled' | 'active' | 'finished';
};

function formatarDataHora(iso: string | null) {
  if (!iso) return '';
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) return '';
  return data.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}

function rotuloStatus(status: ResumoSessao['status']) {
  if (status === 'active') return 'Em andamento';
  if (status === 'finished') return 'Encerrada';
  return 'Agendada';
}

function IconeFicha() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M7 3h7l5 5v13H7z" /><path d="M14 3v5h5" /><path d="M10 13h6M10 17h4" />
    </svg>
  );
}

function IconeMapa() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2Z" /><path d="M9 4v14M15 6v14" />
    </svg>
  );
}

function IconePessoas() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="9" cy="8" r="3.2" /><path d="M3.5 20a5.5 5.5 0 0 1 11 0" />
      <path d="M16 5.6a3.2 3.2 0 0 1 0 6" /><path d="M17.6 14.6A5.5 5.5 0 0 1 20.5 20" />
    </svg>
  );
}

function IconeBestiario() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3.5 19 7v6.5c0 4-3 6.4-7 7.5-4-1.1-7-3.5-7-7.5V7Z" />
      <path d="M9.5 11h.01M14.5 11h.01" /><path d="M9.5 15.5c1.6 1.1 3.4 1.1 5 0" />
    </svg>
  );
}

function IconeAventura() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5z" />
      <path d="M4 5.5v16M20 19H6.5" /><path d="M8 7h8M8 11h6" />
    </svg>
  );
}

function IconeDado() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3.5 20 8v8l-8 4.5L4 16V8Z" /><path d="M4 8l8 4.5L20 8M12 12.5V21" />
    </svg>
  );
}

type Atalho = { chave: string; titulo: string; descricao: string; href: string; icone: ReactNode };

export default async function PaginaDnd() {
  const usuario = await exigirUsuario();
  const primeiroNome = usuario.name.trim().split(/\s+/)[0] ?? usuario.name;
  const podeMestre = usuario.role === 'admin' || usuario.isMaster;
  const token = await obterTokenSessao();

  const [rSessoes, rConvites, rFicha, rFichas] = await Promise.all([
    requisitarApi('/sessions', undefined, token).catch(() => null),
    requisitarApi('/invites/me', undefined, token).catch(() => null),
    requisitarApi('/sheets/me', undefined, token).catch(() => null),
    podeMestre ? requisitarApi('/admin/sheets', undefined, token).catch(() => null) : Promise.resolve(null),
  ]);

  const sessoes: ResumoSessao[] = rSessoes?.ok ? await rSessoes.json() : [];
  const convites: Convite[] = rConvites?.ok ? await rConvites.json() : [];
  const corpoFicha = rFicha?.ok ? await rFicha.json() : null;
  if (usuario.role !== 'admin' && corpoFicha?.hasSheet === false) {
    redirect('/dnd/minha-ficha/editar?primeira=1');
  }
  const ficha = corpoFicha ? normalizarConteudo(corpoFicha.content) : null;
  const fichasPendentes: number = rFichas?.ok
    ? ((await rFichas.json()) as { pending?: boolean }[]).filter((conta) => conta.pending).length
    : 0;

  const sessaoAtiva = sessoes.find((sessao) => sessao.status === 'active') ?? null;
  const proximaAgendada = sessoes
    .filter((sessao) => sessao.status === 'scheduled')
    .sort((a, b) => {
      const da = a.startsAt ? new Date(a.startsAt).getTime() : Number.POSITIVE_INFINITY;
      const db = b.startsAt ? new Date(b.startsAt).getTime() : Number.POSITIVE_INFINITY;
      return da - db;
    })[0] ?? null;
  const proximaSessao = sessaoAtiva ?? proximaAgendada;
  const vida = ficha ? porcentagemVida(ficha) : 0;

  const atalhos: Atalho[] = [
    { chave: 'sessoes', titulo: 'Sessões', descricao: 'Mesas, convites e o mapa de combate ao vivo.', href: '/dnd/sessoes', icone: <IconeMapa /> },
    { chave: 'ficha', titulo: 'Minha Ficha', descricao: 'PV, atributos, perícias e anotações.', href: '/dnd/minha-ficha', icone: <IconeFicha /> },
    { chave: 'aventuras', titulo: 'Aventuras', descricao: 'Seus textos, imagens e entidades.', href: '/dnd/aventuras', icone: <IconeAventura /> },
    { chave: 'mapas', titulo: 'Mapas', descricao: 'Quadro infinito com sprites e pastas.', href: '/dnd/mapas', icone: <IconeMapa /> },
    { chave: 'bestiario', titulo: 'Bestiário', descricao: 'Criaturas e gerador de encontros.', href: '/dnd/bestiario', icone: <IconeBestiario /> },
    ...(podeMestre
      ? [
          { chave: 'npcs', titulo: 'NPCs e aliados', descricao: 'Fichas do mestre para vincular às aventuras.', href: '/dnd/npcs', icone: <IconePessoas /> },
          { chave: 'fichas', titulo: 'Fichas da mesa', descricao: 'Revise e aprove as fichas.', href: '/dnd/fichas', icone: <IconePessoas /> },
        ]
      : []),
  ];

  return (
    <main className="pagina-dnd pagina-home">
      <header className="home-hero">
        <div className="home-hero-texto">
          <p className="rotulo-dnd">Área de jogo</p>
          <h1>Olá, {primeiroNome}</h1>
          <p className="introducao-dnd">Sua mesa, seu personagem e os convites em um só lugar.</p>
        </div>
        <div className="home-hero-acoes">
          <Link href="/dnd/minha-ficha" className="botao-dnd">Abrir ficha</Link>
          <Link href="/dnd/sessoes" className="botao-dnd-secundario">Ver sessões</Link>
        </div>
      </header>

      <div className="home-destaques">
        <section className="home-cartao" aria-labelledby="home-proxima">
          <span className="home-cartao-icone" aria-hidden="true"><IconeMapa /></span>
          <span className="home-cartao-rotulo">Próxima sessão</span>
          {proximaSessao ? (
            <>
              <strong className="titulo" id="home-proxima">{proximaSessao.name}</strong>
              <span className={`chip-status ${proximaSessao.status}`}>{rotuloStatus(proximaSessao.status)}</span>
              <span className="meta">
                Mestre: {proximaSessao.ownerName}
                {proximaSessao.startsAt ? ` · ${formatarDataHora(proximaSessao.startsAt)}` : ''}
              </span>
              <div className="rodape">
                <Link href={`/dnd/sessoes/${proximaSessao.id}`} className="botao-dnd">
                  {proximaSessao.status === 'active' ? 'Entrar na mesa' : 'Ver sessão'}
                </Link>
              </div>
            </>
          ) : (
            <>
              <strong className="titulo">Nenhuma sessão marcada</strong>
              <span className="meta">Quando o mestre agendar, ela aparece aqui.</span>
              <div className="rodape">
                <Link href="/dnd/sessoes" className="botao-dnd-secundario">Ver sessões</Link>
              </div>
            </>
          )}
        </section>

        <section className="home-cartao" aria-labelledby="home-convites">
          <span className="home-cartao-icone" aria-hidden="true"><IconePessoas /></span>
          <span className="home-cartao-rotulo">Convites</span>
          <strong className="titulo" id="home-convites">
            {convites.length === 0 ? 'Tudo em dia' : `${convites.length} pendente${convites.length === 1 ? '' : 's'}`}
          </strong>
          <span className="meta">
            {convites.length === 0
              ? 'Nenhum convite esperando resposta.'
              : `De ${convites[0].invitedByName} para “${convites[0].sessionName}”.`}
          </span>
          <div className="rodape">
            <Link href="/dnd/convites" className={`botao-dnd${convites.length === 0 ? '-secundario' : ''}`}>
              {convites.length === 0 ? 'Ver convites' : 'Responder agora'}
            </Link>
          </div>
        </section>

        <section className="home-cartao" aria-labelledby="home-ficha">
          <span className="home-cartao-icone" aria-hidden="true"><IconeFicha /></span>
          <span className="home-cartao-rotulo">Seu personagem</span>
          {ficha ? (
            <>
              <strong className="titulo" id="home-ficha">
                {ficha.characterName.trim() || 'Personagem sem nome'}
              </strong>
              <span className="meta">
                Nível {ficha.level}
                {ficha.characterClass.trim() ? ` · ${ficha.characterClass}` : ''} · CA {calcularDefesas(ficha).ac}
              </span>
              <div className="barra-vida">
                <div className="rotulo-barra">
                  <span>Pontos de vida</span>
                  <span>{ficha.hitPoints.current} / {ficha.hitPoints.maximum}</span>
                </div>
                <div className="trilho-barra">
                  <span className="preenchimento-barra" style={{ width: `${vida}%` }} />
                </div>
              </div>
              <div className="rodape">
                <Link href="/dnd/minha-ficha" className="botao-dnd-secundario">Abrir ficha</Link>
              </div>
            </>
          ) : (
            <>
              <strong className="titulo" id="home-ficha">Sem ficha ainda</strong>
              <span className="meta">Crie seu personagem para começar a jogar.</span>
            </>
          )}
        </section>
      </div>

      {podeMestre && (
        <section className="painel-dnd home-painel-mestre" aria-labelledby="home-mestre">
          <h2 id="home-mestre">Painel do mestre</h2>
          <p className="texto-dnd">
            {fichasPendentes > 0
              ? `${fichasPendentes} ficha${fichasPendentes === 1 ? '' : 's'} aguardando aprovação.`
              : 'Nenhuma ficha aguardando aprovação agora.'}
          </p>
          <div className="home-mestre-acoes">
            <Link href="/dnd/fichas" className="botao-dnd-secundario">Revisar fichas</Link>
            <Link href="/dnd/aventuras" className="botao-dnd-secundario">Criar aventura</Link>
            <Link href="/dnd/mapas" className="botao-dnd-secundario">Abrir mapas</Link>
            <Link href="/dnd/pericias" className="botao-dnd-secundario">Perícias</Link>
          </div>
        </section>
      )}

      <section className="painel-dnd" aria-labelledby="home-atalhos">
        <h2 id="home-atalhos">Atalhos</h2>
        <div className="grade-dnd home-atalhos">
          {atalhos.map((atalho) => (
            <Link key={atalho.chave} href={atalho.href} className="cartao-dnd">
              <span className="icone-cartao">{atalho.icone}</span>
              <span className="conteudo-cartao">
                <span className="titulo">{atalho.titulo}</span>
                <span className="descricao">{atalho.descricao}</span>
              </span>
              <span className="seta-cartao" aria-hidden="true">→</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="painel-dnd dica-dnd" aria-labelledby="titulo-comeco">
        <h2 id="titulo-comeco">Por onde começar</h2>
        <p className="texto-dnd">
          Abra <strong>Minha Ficha</strong> para conferir PV e perícias. Em uma sessão ativa, a aba
          <strong> Mesa</strong> mostra vida, rolagens e o mapa de combate ao vivo — e o <strong>Dado rápido</strong>
          fica sempre à mão.
        </p>
        {podeMestre && (
          <p className="texto-dnd" style={{ marginTop: '0.5rem' }}>
            Como mestre, use o menu <strong>Mestre</strong> ou o trilho lateral para criar aventuras, mapas e
            gerenciar as fichas do grupo.
          </p>
        )}
      </section>
    </main>
  );
}
