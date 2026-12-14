import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { requisitarApi } from '../../../../../../infraestrutura/api';
import { exigirUsuario, obterTokenSessao } from '../../../../../../infraestrutura/sessao';
import type { Aventura, ItemTextoAventura } from '../../../../dados-aventuras';
import { criaturasBestiario } from '../../../../dados-bestiario';
import {
  catalogoLinksVazio,
  juntarCriaturasBase,
  resolverLinksDinamicos,
  type CatalogoLinksAventura,
} from '../../../links-aventura';
import { excluirItem } from '../../../acoes-aventuras';
import { BotaoConfirmar } from '../../botao-confirmar';
import { EditorAventura } from './editor-aventura';

export const metadata: Metadata = { title: 'Arquivo | D&D' };

export default async function PaginaArquivoAventura({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; itemId: string }>;
  searchParams: Promise<{ visualizar?: string }>;
}) {
  const usuario = await exigirUsuario();
  const { id, itemId } = await params;
  const { visualizar } = await searchParams;
  const token = await obterTokenSessao();

  const [respostaAventura, respostaItem, respostaLinks] = await Promise.all([
    requisitarApi(`/adventures/${encodeURIComponent(id)}`, undefined, token).catch(() => null),
    requisitarApi(`/adventures/${encodeURIComponent(id)}/items/${encodeURIComponent(itemId)}`, undefined, token).catch(() => null),
    requisitarApi(`/adventures/${encodeURIComponent(id)}/links`, undefined, token).catch(() => null),
  ]);
  if (respostaAventura?.status === 401 || respostaItem?.status === 401) redirect('/login');
  if (respostaAventura?.status === 404 || respostaItem?.status === 404) notFound();
  if (!respostaItem?.ok) notFound();

  const item = await respostaItem.json() as ItemTextoAventura;
  if (item.type !== 'text') redirect(`/dnd/aventuras/${id}`);

  const aventura = respostaAventura?.ok ? await respostaAventura.json() as Aventura : null;
  const catalogoApi = respostaLinks?.ok
    ? await respostaLinks.json() as CatalogoLinksAventura
    : catalogoLinksVazio();
  const catalogo = juntarCriaturasBase(catalogoApi, criaturasBestiario);
  const conteudoInicial = resolverLinksDinamicos(item.content ?? '', catalogo);

  return (
    <main className="pagina-dnd pagina-editor-texto">
      <nav className="migalhas-dnd" aria-label="Você está aqui">
        <Link href="/dnd/aventuras">Aventuras</Link>
        <span aria-hidden="true">/</span>
        <Link href={`/dnd/aventuras/${id}`}>{aventura?.name ?? 'Aventura'}</Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">{item.title}</span>
      </nav>

      <header>
        <p className="rotulo-dnd">Arquivo de texto</p>
        <h1>{item.title}</h1>
        <p className="introducao-dnd">
          Use a barra de formatação para títulos, listas, ênfases e links. O botão <strong>Link</strong> permite
          apontar para outro texto, imagem, mapa, NPC, criatura ou entidade. Links internos mostram sempre
          o nome atual do destino: se um NPC, mapa ou criatura for renomeado, o texto do link acompanha. Ao salvar,
          nomes de NPCs, criaturas, mapas e entidades citados no texto viram links automaticamente. Alterne para
          <strong>Visualizar</strong> para abrir os links e conferir o resultado.
        </p>
      </header>

      <section className="painel-dnd" aria-labelledby="titulo-editor">
        <h2 id="titulo-editor">Conteúdo</h2>
        <EditorAventura
          aventuraId={id}
          itemId={itemId}
          tituloInicial={item.title}
          conteudoInicial={conteudoInicial}
          catalogo={catalogo}
          podeMestre={usuario.role === 'admin' || usuario.isMaster}
          modoInicial={visualizar === '1' ? 'visualizar' : 'html'}
        />
      </section>

      <section className="painel-dnd perigo-painel" aria-labelledby="titulo-excluir-arquivo">
        <h2 id="titulo-excluir-arquivo">Excluir arquivo</h2>
        <p className="texto-dnd">O arquivo sai da aventura de vez. A pasta e os outros arquivos continuam.</p>
        <form action={excluirItem}>
          <input type="hidden" name="aventuraId" value={id} />
          <input type="hidden" name="itemId" value={itemId} />
          <BotaoConfirmar
            mensagem={`Excluir o arquivo “${item.title}”?`}
            className="botao-dnd-secundario perigo"
          >
            Excluir arquivo
          </BotaoConfirmar>
        </form>
      </section>
    </main>
  );
}
