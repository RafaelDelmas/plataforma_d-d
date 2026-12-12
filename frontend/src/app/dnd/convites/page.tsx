import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { requisitarApi } from '../../../infraestrutura/api';
import { exigirUsuario, obterTokenSessao } from '../../../infraestrutura/sessao';
import { aceitarConvite, recusarConvite } from '../acoes-sessoes';

export const metadata: Metadata = { title: 'Convites | D&D' };

type ConvitePendente = {
  id: string;
  sessionId: string;
  sessionName: string;
  status: 'scheduled' | 'active' | 'finished';
  invitedByName: string;
  createdAt: string;
};

function rotuloStatus(status: ConvitePendente['status']) {
  if (status === 'active') return 'em andamento';
  if (status === 'finished') return 'encerrada';
  return 'agendada';
}

function formatarData(iso: string) {
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) return 'data desconhecida';
  return data.toLocaleDateString('pt-BR');
}

export default async function PaginaConvites() {
  await exigirUsuario();
  const token = await obterTokenSessao();
  const resposta = await requisitarApi('/invites/me', undefined, token).catch(() => null);
  if (resposta?.status === 401) redirect('/login');

  const convites: ConvitePendente[] | null = resposta?.ok ? await resposta.json() : null;

  return (
    <main className="pagina-dnd">
      <header>
        <p className="rotulo-dnd">Mesa</p>
        <h1>Convites</h1>
        <p className="introducao-dnd">Convites de sessão esperando a sua resposta.</p>
      </header>

      <section className="painel-dnd" aria-labelledby="titulo-convites">
        <h2 id="titulo-convites">
          Pendentes
          {convites && <span className="contador-dnd">{convites.length}</span>}
        </h2>

        {convites ? (
          convites.length > 0 ? (
            <div className="lista-fichas">
              {convites.map((convite) => (
                <div key={convite.id} className="linha-ficha">
                  <span className="detalhes-ficha">
                    <strong>{convite.sessionName}</strong>
                    <small>
                      Convidado por {convite.invitedByName} · {formatarData(convite.createdAt)} · sessão{' '}
                      {rotuloStatus(convite.status)}
                    </small>
                  </span>
                  <form action={aceitarConvite}>
                    <input type="hidden" name="conviteId" value={convite.id} />
                    <button type="submit" className="botao-dnd">Aceitar</button>
                  </form>
                  <form action={recusarConvite}>
                    <input type="hidden" name="conviteId" value={convite.id} />
                    <button type="submit" className="botao-dnd-secundario">Recusar</button>
                  </form>
                </div>
              ))}
            </div>
          ) : (
            <div className="estado-vazio">
              <strong>Nenhum convite pendente.</strong>
              <span>Quando um mestre te convidar, o convite aparece aqui.</span>
            </div>
          )
        ) : (
          <p className="texto-dnd">Não foi possível carregar os convites.</p>
        )}
      </section>
    </main>
  );
}
