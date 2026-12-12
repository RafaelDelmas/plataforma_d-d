import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { requisitarApi } from '../../../infraestrutura/api';
import { exigirUsuario, obterTokenSessao } from '../../../infraestrutura/sessao';
import type { Npc } from '../dados-npcs';
import { BibliotecaNpcs } from './biblioteca-npcs';

export const metadata: Metadata = { title: 'NPCs e Aliados | D&D' };

export default async function PaginaNpcs({
  searchParams,
}: {
  searchParams: Promise<{ erro?: string }>;
}) {
  const usuario = await exigirUsuario();
  if (usuario.role !== 'admin' && !usuario.isMaster) redirect('/dnd');

  const { erro } = await searchParams;
  const token = await obterTokenSessao();
  const resposta = await requisitarApi('/npcs', undefined, token).catch(() => null);
  if (resposta?.status === 401) redirect('/login');
  if (resposta?.status === 403) redirect('/dnd');

  const npcs: Npc[] | null = resposta?.ok ? await resposta.json() : null;

  return (
    <main className="pagina-dnd">
      <header>
        <p className="rotulo-dnd">Área do mestre</p>
        <h1>NPCs e aliados</h1>
        <p className="introducao-dnd">
          Fichas completas para personagens do mestre. Crie uma vez, vincule a quantas aventuras quiser e
          duplique para reaproveitar a base com pequenas variações.
        </p>
      </header>

      {erro && <p className="aviso erro" role="alert">{erro}</p>}

      {npcs ? (
        <BibliotecaNpcs npcs={npcs} />
      ) : (
        <section className="painel-dnd">
          <p className="texto-dnd">Não foi possível carregar a biblioteca agora.</p>
        </section>
      )}
    </main>
  );
}
