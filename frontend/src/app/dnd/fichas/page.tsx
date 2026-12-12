import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { requisitarApi } from '../../../infraestrutura/api';
import { exigirUsuario, obterTokenSessao } from '../../../infraestrutura/sessao';
import type { ResumoFicha } from '../dados-ficha';

export const metadata: Metadata = { title: 'Fichas da Mesa | D&D' };

function formatarData(iso: string | null) {
  if (!iso) return 'sem ficha';
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) return 'data desconhecida';
  return `atualizada em ${data.toLocaleDateString('pt-BR')}`;
}

export default async function PaginaFichas() {
  const usuario = await exigirUsuario();
  if (usuario.role !== 'admin' && !usuario.isMaster) redirect('/dnd');

  const token = await obterTokenSessao();
  const resposta = await requisitarApi('/admin/sheets', undefined, token).catch(() => null);
  if (resposta?.status === 401) redirect('/login');
  if (resposta?.status === 403) redirect('/dnd');
  const contas: ResumoFicha[] | null = resposta?.ok ? await resposta.json() : null;

  return (
    <main className="pagina-dnd">
      <header>
        <p className="rotulo-dnd">Área do mestre</p>
        <h1>Fichas da mesa</h1>
        <p className="introducao-dnd">Revise as edições pendentes, aprove e edite as fichas da mesa.</p>
      </header>

      <section className="painel-dnd" aria-labelledby="titulo-jogadores">
        <h2 id="titulo-jogadores">
          Jogadores
          {contas && <span className="contador-dnd">{contas.length}</span>}
        </h2>

        {contas ? (
          <div className="lista-fichas">
            {contas.map((conta) => (
              <div key={conta.userId} className="linha-ficha">
                <span className="detalhes-ficha">
                  <strong>{conta.name}</strong>
                  <small>{conta.email} · {formatarData(conta.updatedAt)}</small>
                </span>
                <span className={`chip-ficha${conta.hasSheet ? '' : ' chip-vazio'}`}>
                  {conta.hasSheet ? 'Ficha criada' : 'Sem ficha'}
                </span>
                {conta.pending && <span className="chip-pendente">Aguardando aprovação</span>}
                <Link href={`/dnd/fichas/${conta.userId}`} className="botao-dnd">
                  {conta.pending ? 'Revisar' : 'Editar'}
                </Link>
              </div>
            ))}
          </div>
        ) : (
          <p className="texto-dnd">Não foi possível carregar as contas.</p>
        )}
      </section>
    </main>
  );
}
