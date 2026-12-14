import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { requisitarApi } from '../../../../../../infraestrutura/api';
import { exigirUsuario, obterTokenSessao } from '../../../../../../infraestrutura/sessao';
import type { Aventura, EntidadeAventura } from '../../../../dados-aventuras';
import type { ItemCatalogoAventura } from '../../../../dados-itens';
import {
  criaturasBestiario,
  mapearCriaturasApi,
  type CriaturaBestiarioApi,
} from '../../../../dados-bestiario';
import type { MapaAventura, PastaMapaAventura, ResumoMapaAventura } from '../../../../dados-mapas';
import type { Npc } from '../../../../dados-npcs';
import { EditorMapaPessoal } from '../../../../mapas/[id]/editor-mapa-pessoal';
import { atualizarMapaAventura, excluirMapaAventura } from '../../../acoes-mapas';
import { BotaoConfirmar } from '../../botao-confirmar';

export const metadata: Metadata = { title: 'Mapa da aventura | D&D' };

export default async function PaginaMapaAventura({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; mapaId: string }>;
  searchParams: Promise<{ erro?: string }>;
}) {
  await exigirUsuario();
  const { id, mapaId } = await params;
  const { erro } = await searchParams;
  const token = await obterTokenSessao();

  const respostaAventura = await requisitarApi(
    `/adventures/${encodeURIComponent(id)}`,
    undefined,
    token,
  ).catch(() => null);
  if (respostaAventura?.status === 401) redirect('/login');
  if (respostaAventura?.status === 404) notFound();
  if (!respostaAventura?.ok) {
    return (
      <main className="pagina-dnd">
        <header>
          <p className="rotulo-dnd">Mapa</p>
          <h1>Aventura indisponível</h1>
          <p className="introducao-dnd">Não foi possível carregar esta aventura agora.</p>
        </header>
        <Link href="/dnd/aventuras" className="botao-dnd-secundario">Voltar para as aventuras</Link>
      </main>
    );
  }

  const aventura = await respostaAventura.json() as Aventura;

  const respostaMapa = await requisitarApi(
    `/adventures/${encodeURIComponent(id)}/maps/${encodeURIComponent(mapaId)}`,
    undefined,
    token,
  ).catch(() => null);
  if (respostaMapa?.status === 401) redirect('/login');
  if (respostaMapa?.status === 404) notFound();
  if (!respostaMapa?.ok) {
    return (
      <main className="pagina-dnd">
        <header>
          <p className="rotulo-dnd">Mapa</p>
          <h1>Mapa indisponível</h1>
          <p className="introducao-dnd">Não foi possível carregar este mapa agora.</p>
        </header>
        <Link href={`/dnd/aventuras/${aventura.id}/mapas`} className="botao-dnd-secundario">
          Voltar para os mapas da aventura
        </Link>
      </main>
    );
  }

  const [respostaPastas, respostaMapas, respostaEntidades, respostaCriaturas, respostaItens, respostaNpcs] = await Promise.all([
    requisitarApi(`/adventures/${encodeURIComponent(id)}/map-folders`, undefined, token).catch(() => null),
    requisitarApi(`/adventures/${encodeURIComponent(id)}/maps`, undefined, token).catch(() => null),
    requisitarApi(`/adventures/${encodeURIComponent(id)}/entities`, undefined, token).catch(() => null),
    requisitarApi('/bestiary', undefined, token).catch(() => null),
    requisitarApi(`/adventures/${encodeURIComponent(id)}/catalog`, undefined, token).catch(() => null),
    requisitarApi(`/adventures/${encodeURIComponent(id)}/npcs`, undefined, token).catch(() => null),
  ]);

  const mapa = await respostaMapa.json() as MapaAventura;
  const pastas: PastaMapaAventura[] = respostaPastas?.ok ? await respostaPastas.json() : [];
  const pastaDoMapa = pastas.find((pasta) => pasta.id === mapa.folderId) ?? null;
  const mapas: ResumoMapaAventura[] = respostaMapas?.ok ? await respostaMapas.json() : [];
  const entidades: EntidadeAventura[] = respostaEntidades?.ok ? await respostaEntidades.json() : [];
  const itens = respostaItens?.ok ? await respostaItens.json() as ItemCatalogoAventura[] : [];
  const npcs: Npc[] = respostaNpcs?.ok ? await respostaNpcs.json() : [];
  const criaturas = respostaCriaturas?.ok
    ? [...criaturasBestiario, ...mapearCriaturasApi(await respostaCriaturas.json() as CriaturaBestiarioApi[])]
    : criaturasBestiario;

  return (
    <main className="pagina-dnd pagina-editor-mapa">
      <nav className="migalhas-dnd" aria-label="Você está aqui">
        <Link href="/dnd/aventuras">Aventuras</Link>
        <span aria-hidden="true">/</span>
        <Link href={`/dnd/aventuras/${aventura.id}`}>{aventura.name}</Link>
        <span aria-hidden="true">/</span>
        <Link href={`/dnd/aventuras/${aventura.id}/mapas`}>Mapas</Link>
        <span aria-hidden="true">/</span>
        {pastaDoMapa ? (
          <>
            <Link href={`/dnd/aventuras/${aventura.id}/mapas?pasta=${pastaDoMapa.id}`}>
              {pastaDoMapa.name}
            </Link>
            <span aria-hidden="true">/</span>
          </>
        ) : (
          <>
            <Link href={`/dnd/aventuras/${aventura.id}/mapas?pasta=sem-pasta`}>Sem pasta</Link>
            <span aria-hidden="true">/</span>
          </>
        )}
        <span aria-current="page">{mapa.name}</span>
      </nav>

      <header>
        <p className="rotulo-dnd">Mapa da aventura</p>
        <h1>{mapa.name}</h1>
        <p className="introducao-dnd">
          Quadro infinito com camada de chão, sprites e títulos. Ligue os elementos ao bestiário ou às
          entidades da aventura e crie atalhos para outros mapas.
        </p>
      </header>

      {erro && <p className="aviso erro" role="alert">{erro}</p>}

      <section className="painel-dnd" aria-labelledby="titulo-config-mapa-aventura">
        <h2 id="titulo-config-mapa-aventura">Nome e pasta</h2>
        <form action={atualizarMapaAventura} className="formulario-simples formulario-inline">
          <input type="hidden" name="aventuraId" value={aventura.id} />
          <input type="hidden" name="mapaId" value={mapa.id} />
          <label className="campo">
            <span>Nome do mapa</span>
            <input name="name" defaultValue={mapa.name} maxLength={120} required />
          </label>
          <label className="campo">
            <span>Pasta</span>
            <select name="folderId" defaultValue={mapa.folderId ?? ''}>
              <option value="">Sem pasta</option>
              {pastas.map((pasta) => (
                <option key={pasta.id} value={pasta.id}>{pasta.name}</option>
              ))}
            </select>
          </label>
          <div className="acoes-formulario">
            <button type="submit" className="botao-dnd-secundario">Salvar</button>
          </div>
        </form>
      </section>

      <div className="container-editor-mapa">
        <EditorMapaPessoal
          mapa={mapa}
          aventura={{
            aventuraId: aventura.id,
            entidades: entidades.map((entidade) => ({ id: entidade.id, name: entidade.name })),
            criaturas,
            npcs: npcs.map((npc) => ({ id: npc.id, name: npc.name })),
            mapas: mapas.map((item) => ({ id: item.id, name: item.name })),
            textos: aventura.items
              .filter((item) => item.type === 'text')
              .map((item) => ({ id: item.id, name: item.title })),
            itens,
          }}
        />
      </div>

      <section className="painel-dnd" aria-labelledby="titulo-excluir-mapa-aventura">
        <h2 id="titulo-excluir-mapa-aventura">Excluir mapa</h2>
        <p className="texto-dnd">O mapa e o arquivo em disco são removidos. Não há como desfazer.</p>
        <form action={excluirMapaAventura} className="formulario-simples">
          <input type="hidden" name="aventuraId" value={aventura.id} />
          <input type="hidden" name="mapaId" value={mapa.id} />
          <div className="acoes-formulario">
            <BotaoConfirmar
              mensagem={`Excluir o mapa “${mapa.name}”? Esta ação não pode ser desfeita.`}
              className="botao-dnd-secundario perigo"
            >
              Excluir mapa
            </BotaoConfirmar>
          </div>
        </form>
      </section>
    </main>
  );
}
