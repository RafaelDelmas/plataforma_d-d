import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { requisitarApi } from '../../../infraestrutura/api';
import { exigirUsuario, obterTokenSessao } from '../../../infraestrutura/sessao';
import { FormularioExcluirSessao } from '../formulario-excluir-sessao';
import { FormularioSessao } from '../formulario-sessao';

export const metadata: Metadata = { title: 'Sessões | D&D' };

type ResumoSessao = {
  id: string;
  name: string;
  ownerId: string;
  ownerName: string;
  adventureId: string | null;
  adventureName: string | null;
  status: 'scheduled' | 'active' | 'finished';
  startsAt: string | null;
  createdAt: string;
  role: 'owner' | 'member';
};

type ResumoAventura = { id: string; name: string };

function rotuloStatus(status: ResumoSessao['status']) {
  if (status === 'active') return 'Em andamento';
  if (status === 'finished') return 'Encerrada';
  return 'Agendada';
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

export default async function PaginaSessoes() {
  const usuario = await exigirUsuario();
  const token = await obterTokenSessao();
  const resposta = await requisitarApi('/sessions', undefined, token).catch(() => null);
  if (resposta?.status === 401) redirect('/login');

  const sessoes: ResumoSessao[] | null = resposta?.ok ? await resposta.json() : null;
  const podeCriar = usuario.role === 'admin' || usuario.isMaster;

  let aventuras: ResumoAventura[] = [];
  if (podeCriar) {
    const respostaAventuras = await requisitarApi('/adventures', undefined, token).catch(() => null);
    if (respostaAventuras?.ok) {
      const lista = (await respostaAventuras.json()) as { id: string; name: string }[];
      aventuras = lista.map((aventura) => ({ id: aventura.id, name: aventura.name }));
    }
  }

  return (
    <main className="pagina-dnd">
      <header>
        <p className="rotulo-dnd">Mesa</p>
        <h1>Sessões</h1>
        <p className="introducao-dnd">
          {podeCriar
            ? 'Crie sessões vinculadas a uma aventura, defina o início previsto e convide os jogadores.'
            : 'Sessões das quais você participa. Peça a um mestre para te convidar.'}
        </p>
      </header>

      {podeCriar && (
        <section className="painel-dnd" aria-labelledby="titulo-nova-sessao">
          <h2 id="titulo-nova-sessao">Nova sessão</h2>
          <FormularioSessao aventuras={aventuras} />
        </section>
      )}

      <section className="painel-dnd" aria-labelledby="titulo-minhas-sessoes">
        <h2 id="titulo-minhas-sessoes">
          Minhas sessões
          {sessoes && <span className="contador-dnd">{sessoes.length}</span>}
        </h2>

        {sessoes ? (
          sessoes.length > 0 ? (
            <div className="lista-fichas">
              {sessoes.map((sessao) => (
                <div key={sessao.id} className="linha-ficha">
                  <span className="detalhes-ficha">
                    <strong>{sessao.name}</strong>
                    <small>
                      Aventura: {sessao.adventureName ?? 'sem vínculo'} · Mestre: {sessao.ownerName}
                      {sessao.startsAt
                        ? ` · início: ${formatarDataHora(sessao.startsAt)}`
                        : ` · criada em ${formatarData(sessao.createdAt)}`}
                    </small>
                  </span>
                  <span className={`chip-status ${sessao.status}`}>{rotuloStatus(sessao.status)}</span>
                  <span className="chip-ficha">
                    {sessao.role === 'owner' ? 'Você é mestre' : 'Participante'}
                  </span>
                  <Link href={`/dnd/sessoes/${sessao.id}`} className="botao-dnd">Abrir</Link>
                  {sessao.role === 'owner' && (
                    <FormularioExcluirSessao
                      sessaoId={sessao.id}
                      rotulo="Excluir"
                      className="botao-dnd-secundario perigo pequeno"
                      confirmacao={`Excluir a sessão "${sessao.name}" e tudo o que nela foi criado? Esta ação não pode ser desfeita.`}
                    />
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="estado-vazio">
              <strong>Nenhuma sessão por aqui.</strong>
              <span>{podeCriar ? 'Crie a primeira acima.' : 'Aguarde o convite de um mestre.'}</span>
            </div>
          )
        ) : (
          <p className="texto-dnd">Não foi possível carregar as sessões.</p>
        )}
      </section>
    </main>
  );
}
