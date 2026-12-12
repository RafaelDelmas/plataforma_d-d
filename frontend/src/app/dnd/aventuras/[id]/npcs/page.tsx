import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { requisitarApi } from '../../../../../infraestrutura/api';
import { exigirUsuario, obterTokenSessao } from '../../../../../infraestrutura/sessao';
import type { Aventura } from '../../../dados-aventuras';
import type { Npc } from '../../../dados-npcs';
import { NpcsAventura } from './npcs-aventura';

export const metadata: Metadata = { title: 'NPCs da Aventura | D&D' };

export default async function PaginaNpcsAventura({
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

  const resposta = await requisitarApi(`/adventures/${encodeURIComponent(id)}`, undefined, token).catch(() => null);
  if (resposta?.status === 401) redirect('/login');
  if (resposta?.status === 404) notFound();
  if (!resposta?.ok) {
    return (
      <main className="pagina-dnd">
        <header>
          <p className="rotulo-dnd">Aventura</p>
          <h1>Aventura indisponível</h1>
          <p className="introducao-dnd">Não foi possível carregar esta aventura agora.</p>
        </header>
        <Link href="/dnd/aventuras" className="botao-dnd-secundario">Voltar para as aventuras</Link>
      </main>
    );
  }

  const aventura = await resposta.json() as Aventura;

  const [respostaVinculados, respostaBiblioteca] = await Promise.all([
    requisitarApi(`/adventures/${encodeURIComponent(id)}/npcs`, undefined, token).catch(() => null),
    requisitarApi('/npcs', undefined, token).catch(() => null),
  ]);

  const vinculados: Npc[] = respostaVinculados?.ok ? await respostaVinculados.json() : [];
  const biblioteca: Npc[] = respostaBiblioteca?.ok ? await respostaBiblioteca.json() : [];
  const vinculadosIds = new Set(vinculados.map((npc) => npc.id));
  const disponiveis = biblioteca.filter((npc) => !vinculadosIds.has(npc.id));

  return (
    <main className="pagina-dnd">
      <nav className="migalhas-dnd" aria-label="Você está aqui">
        <Link href="/dnd/aventuras">Aventuras</Link>
        <span aria-hidden="true">/</span>
        <Link href={`/dnd/aventuras/${aventura.id}`}>{aventura.name}</Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">NPCs e aliados</span>
      </nav>

      <header>
        <p className="rotulo-dnd">Aventura · {aventura.name}</p>
        <h1>NPCs e aliados</h1>
        <p className="introducao-dnd">
          As fichas vivem na sua biblioteca do mestre e podem ser vinculadas a várias aventuras. Crie uma
          ficha aqui, importe da biblioteca ou duplique uma existente para fazer uma variação.
        </p>
      </header>

      {erro && <p className="aviso erro" role="alert">{erro}</p>}

      <NpcsAventura aventuraId={aventura.id} vinculados={vinculados} disponiveis={disponiveis} />
    </main>
  );
}
