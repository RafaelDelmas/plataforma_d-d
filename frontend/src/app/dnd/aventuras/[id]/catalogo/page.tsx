import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { requisitarApi } from '../../../../../infraestrutura/api';
import { exigirUsuario, obterTokenSessao } from '../../../../../infraestrutura/sessao';
import type { Aventura } from '../../../dados-aventuras';
import type { ItemCatalogoAventura } from '../../../dados-itens';
import { CatalogoItens } from './catalogo-itens';

export const metadata: Metadata = { title: 'Catálogo de itens | D&D' };

export default async function PaginaCatalogoItens({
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
  const respostaItens = await requisitarApi(
    `/adventures/${encodeURIComponent(id)}/catalog`,
    undefined,
    token,
  ).catch(() => null);
  const itens: ItemCatalogoAventura[] = respostaItens?.ok ? await respostaItens.json() : [];

  return (
    <main className="pagina-dnd">
      <nav className="migalhas-dnd" aria-label="Você está aqui">
        <Link href="/dnd/aventuras">Aventuras</Link>
        <span aria-hidden="true">/</span>
        <Link href={`/dnd/aventuras/${aventura.id}`}>{aventura.name}</Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">Itens</span>
      </nav>

      <header>
        <p className="rotulo-dnd">Catálogo</p>
        <h1>Itens e loot</h1>
        <p className="introducao-dnd">
          Armas, armaduras, escudos, poções, moedas e qualquer outro item desta aventura. O catálogo
          alimenta o loot dos mapas e o inventário das fichas durante as sessões.
        </p>
      </header>

      {erro && <p className="aviso erro" role="alert">{erro}</p>}

      <CatalogoItens aventuraId={aventura.id} itens={itens} />
    </main>
  );
}
