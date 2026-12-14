import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { requisitarApi } from '../../../../../infraestrutura/api';
import { exigirUsuario, obterTokenSessao } from '../../../../../infraestrutura/sessao';
import { criaturasBestiario, mapearCriaturasApi, type CriaturaBestiarioApi } from '../../../dados-bestiario';
import type { Aventura, EntidadeAventura } from '../../../dados-aventuras';
import { CatalogoEntidades } from './catalogo-entidades';

export const metadata: Metadata = { title: 'Entidades | D&D' };

export default async function PaginaEntidades({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ erro?: string }>;
}) {
  await exigirUsuario();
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
          <p className="rotulo-dnd">Catálogo</p>
          <h1>Aventura indisponível</h1>
          <p className="introducao-dnd">Não foi possível carregar esta aventura agora.</p>
        </header>
        <Link href="/dnd/aventuras" className="botao-dnd-secundario">Voltar para as aventuras</Link>
      </main>
    );
  }

  const aventura = await resposta.json() as Aventura;

  const [respostaEntidades, respostaCriaturas] = await Promise.all([
    requisitarApi(`/adventures/${encodeURIComponent(id)}/entities`, undefined, token).catch(() => null),
    requisitarApi('/bestiary', undefined, token).catch(() => null),
  ]);

  const entidades: EntidadeAventura[] = respostaEntidades?.ok ? await respostaEntidades.json() : [];
  const criaturas = respostaCriaturas?.ok
    ? [...criaturasBestiario, ...mapearCriaturasApi(await respostaCriaturas.json() as CriaturaBestiarioApi[])]
    : criaturasBestiario;

  return (
    <main className="pagina-dnd">
      <nav className="migalhas-dnd" aria-label="Você está aqui">
        <Link href="/dnd/aventuras">Aventuras</Link>
        <span aria-hidden="true">/</span>
        <Link href={`/dnd/aventuras/${aventura.id}`}>{aventura.name}</Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">Entidades</span>
      </nav>

      <header>
        <p className="rotulo-dnd">Catálogo</p>
        <h1>Entidades</h1>
        <p className="introducao-dnd">
          NPCs, criaturas, organizações e tudo mais que exista nesta aventura. Importe do bestiário ou crie do zero.
        </p>
      </header>

      {erro && <p className="aviso erro" role="alert">{erro}</p>}

      <CatalogoEntidades aventuraId={aventura.id} entidades={entidades} criaturas={criaturas} />
    </main>
  );
}
