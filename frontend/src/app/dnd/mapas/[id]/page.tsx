import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { requisitarApi } from '../../../../infraestrutura/api';
import { exigirUsuario, obterTokenSessao } from '../../../../infraestrutura/sessao';
import { BotaoConfirmar } from '../../aventuras/[id]/botao-confirmar';
import type { MapaPessoal, PastaMapa } from '../../dados-mapas';
import { atualizarMapaPessoal, excluirMapaPessoal } from '../acoes-mapas';
import { EditorMapaPessoal } from './editor-mapa-pessoal';

export const metadata: Metadata = { title: 'Mapa | D&D' };

function formatarDataHora(iso: string) {
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) return 'data desconhecida';
  return data.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}

export default async function PaginaMapaPessoal({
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

  const [respostaMapa, respostaPastas] = await Promise.all([
    requisitarApi(`/maps/${encodeURIComponent(id)}`, undefined, token).catch(() => null),
    requisitarApi('/maps/folders', undefined, token).catch(() => null),
  ]);
  if (respostaMapa?.status === 401 || respostaPastas?.status === 401) redirect('/login');
  if (respostaMapa?.status === 404) notFound();
  if (!respostaMapa?.ok) {
    return (
      <main className="pagina-dnd">
        <header>
          <p className="rotulo-dnd">Biblioteca</p>
          <h1>Mapa indisponível</h1>
          <p className="introducao-dnd">Não foi possível carregar este mapa agora.</p>
        </header>
        <Link href="/dnd/mapas" className="botao-dnd-secundario">Voltar para os mapas</Link>
      </main>
    );
  }

  const mapa = await respostaMapa.json() as MapaPessoal;
  const pastas: PastaMapa[] = respostaPastas?.ok ? await respostaPastas.json() : [];
  const pastaDoMapa = pastas.find((pasta) => pasta.id === mapa.folderId) ?? null;

  return (
    <main className="pagina-dnd pagina-editor-mapa">
      <nav className="migalhas-dnd" aria-label="Você está aqui">
        <Link href="/dnd/mapas">Mapas</Link>
        <span aria-hidden="true">/</span>
        {pastaDoMapa ? (
          <>
            <Link href={`/dnd/mapas?pasta=${pastaDoMapa.id}`}>{pastaDoMapa.name}</Link>
            <span aria-hidden="true">/</span>
          </>
        ) : (
          <>
            <Link href="/dnd/mapas?pasta=sem-pasta">Sem pasta</Link>
            <span aria-hidden="true">/</span>
          </>
        )}
        <span aria-current="page">{mapa.name}</span>
      </nav>

      <header className="cabecalho-aventura">
        <div>
          <p className="rotulo-dnd">Mapa pessoal</p>
          <h1>{mapa.name}</h1>
          <p className="introducao-dnd">Atualizado em {formatarDataHora(mapa.updatedAt)}.</p>
        </div>
      </header>

      {erro && <p className="aviso erro" role="alert">{erro}</p>}

      <section className="painel-dnd" aria-labelledby="titulo-organizar-mapa">
        <h2 id="titulo-organizar-mapa">Nome e pasta</h2>
        <form action={atualizarMapaPessoal} className="formulario-simples formulario-inline">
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

      <EditorMapaPessoal mapa={mapa} />

      <section className="painel-dnd" aria-labelledby="titulo-excluir-mapa">
        <h2 id="titulo-excluir-mapa">Excluir mapa</h2>
        <p className="texto-dnd">Remove o mapa e todos os elementos dele. Não pode ser desfeito.</p>
        <form action={excluirMapaPessoal} className="formulario-simples">
          <input type="hidden" name="mapaId" value={mapa.id} />
          <div className="acoes-formulario">
            <BotaoConfirmar
              mensagem={`Excluir o mapa “${mapa.name}”? Essa ação não pode ser desfeita.`}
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
