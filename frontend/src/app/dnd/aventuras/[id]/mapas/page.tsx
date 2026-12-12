import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { requisitarApi } from '../../../../../infraestrutura/api';
import { exigirUsuario, obterTokenSessao } from '../../../../../infraestrutura/sessao';
import type { Aventura } from '../../../dados-aventuras';
import type { PastaMapaAventura, ResumoMapaAventura } from '../../../dados-mapas';
import {
  criarMapaAventura,
  criarPastaMapaAventura,
  excluirPastaMapaAventura,
  renomearPastaMapaAventura,
} from '../../acoes-mapas';
import { BotaoConfirmar } from '../botao-confirmar';

export const metadata: Metadata = { title: 'Mapas da aventura | D&D' };

function formatarData(iso: string) {
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) return 'data desconhecida';
  return data.toLocaleDateString('pt-BR');
}

function IconeMapa() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2Z" />
      <path d="M9 4v14M15 6v14" />
    </svg>
  );
}

function CartaoMapa({ aventuraId, mapa }: { aventuraId: string; mapa: ResumoMapaAventura }) {
  return (
    <Link href={`/dnd/aventuras/${aventuraId}/mapas/${mapa.id}`} className="cartao-mapa-aventura">
      <span className="icone-aventura"><IconeMapa /></span>
      <strong>{mapa.name}</strong>
      <small>
        {mapa.elementCount === 1 ? '1 elemento' : `${mapa.elementCount} elementos`}
      </small>
      <span className="meta-mapa">Atualizado em {formatarData(mapa.updatedAt)}</span>
    </Link>
  );
}

function GradeMapas({ aventuraId, mapas }: { aventuraId: string; mapas: ResumoMapaAventura[] }) {
  if (mapas.length === 0) {
    return (
      <div className="estado-vazio">
        <strong>Nenhum mapa nesta pasta.</strong>
        <span>Crie um mapa no formulário acima e escolha esta pasta.</span>
      </div>
    );
  }
  return (
    <div className="grade-mapas-aventura">
      {mapas.map((mapa) => (
        <CartaoMapa key={mapa.id} aventuraId={aventuraId} mapa={mapa} />
      ))}
    </div>
  );
}

export default async function PaginaMapasAventura({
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
          <p className="rotulo-dnd">Mapas</p>
          <h1>Aventura indisponível</h1>
          <p className="introducao-dnd">Não foi possível carregar esta aventura agora.</p>
        </header>
        <Link href="/dnd/aventuras" className="botao-dnd-secundario">Voltar para as aventuras</Link>
      </main>
    );
  }

  const aventura = await resposta.json() as Aventura;

  const [respostaMapas, respostaPastas] = await Promise.all([
    requisitarApi(`/adventures/${encodeURIComponent(id)}/maps`, undefined, token).catch(() => null),
    requisitarApi(`/adventures/${encodeURIComponent(id)}/map-folders`, undefined, token).catch(() => null),
  ]);

  const mapas: ResumoMapaAventura[] | null = respostaMapas?.ok ? await respostaMapas.json() : null;
  const pastas: PastaMapaAventura[] | null = respostaPastas?.ok ? await respostaPastas.json() : null;
  const semPasta = (mapas ?? []).filter((mapa) => mapa.folderId === null);

  return (
    <main className="pagina-dnd">
      <nav className="migalhas-dnd" aria-label="Você está aqui">
        <Link href="/dnd/aventuras">Aventuras</Link>
        <span aria-hidden="true">/</span>
        <Link href={`/dnd/aventuras/${aventura.id}`}>{aventura.name}</Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">Mapas</span>
      </nav>

      <header>
        <p className="rotulo-dnd">Criador de aventuras</p>
        <h1>Mapas da aventura</h1>
        <p className="introducao-dnd">
          Masmorras, salas e cenários desta aventura. Organize em pastas, ligue sprites ao bestiário
          ou às entidades e crie atalhos de um mapa para outro.
        </p>
      </header>

      {erro && <p className="aviso erro" role="alert">{erro}</p>}

      <section className="painel-dnd" aria-labelledby="titulo-nova-pasta-mapa-aventura">
        <h2 id="titulo-nova-pasta-mapa-aventura">Nova pasta</h2>
        <form action={criarPastaMapaAventura} className="formulario-simples formulario-inline">
          <input type="hidden" name="aventuraId" value={aventura.id} />
          <label className="campo">
            <span>Nome da pasta</span>
            <input name="name" maxLength={120} placeholder="Ex.: Masmorra do norte" required />
          </label>
          <div className="acoes-formulario">
            <button type="submit" className="botao-dnd-secundario">Criar pasta</button>
          </div>
        </form>
      </section>

      <section className="painel-dnd" aria-labelledby="titulo-novo-mapa-aventura">
        <h2 id="titulo-novo-mapa-aventura">Novo mapa</h2>
        <form action={criarMapaAventura} className="formulario-simples formulario-inline">
          <input type="hidden" name="aventuraId" value={aventura.id} />
          <label className="campo">
            <span>Nome do mapa</span>
            <input name="name" maxLength={120} placeholder="Ex.: Cripta dos ossos" required />
          </label>
          <label className="campo">
            <span>Pasta</span>
            <select name="folderId">
              <option value="">Sem pasta</option>
              {(pastas ?? []).map((pasta) => (
                <option key={pasta.id} value={pasta.id}>{pasta.name}</option>
              ))}
            </select>
          </label>
          <div className="acoes-formulario">
            <button type="submit" className="botao-dnd">Criar mapa</button>
          </div>
        </form>
      </section>

      {pastas ? (
        pastas.map((pasta) => {
          const mapasDaPasta = (mapas ?? []).filter((mapa) => mapa.folderId === pasta.id);
          return (
            <section key={pasta.id} className="pasta-map-aventura" aria-labelledby={`pasta-${pasta.id}`}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
                <h2 id={`pasta-${pasta.id}`} style={{ margin: 0, fontSize: '1.1rem', fontFamily: 'Georgia, serif' }}>
                  {pasta.name}
                </h2>
                <span className="contador-dnd">{mapasDaPasta.length}</span>
              </div>

              <form
                action={renomearPastaMapaAventura}
                className="formulario-simples formulario-inline"
                aria-label={`Renomear a pasta ${pasta.name}`}
                style={{ marginBottom: '0.75rem' }}
              >
                <input type="hidden" name="aventuraId" value={aventura.id} />
                <input type="hidden" name="folderId" value={pasta.id} />
                <label className="campo">
                  <span>Nome da pasta</span>
                  <input name="name" defaultValue={pasta.name} maxLength={120} required />
                </label>
                <div className="acoes-formulario">
                  <button type="submit" className="botao-dnd-secundario">Salvar nome</button>
                </div>
              </form>

              <GradeMapas aventuraId={aventura.id} mapas={mapasDaPasta} />

              <form action={excluirPastaMapaAventura} className="formulario-simples" style={{ marginTop: 1 }}>
                <input type="hidden" name="aventuraId" value={aventura.id} />
                <input type="hidden" name="folderId" value={pasta.id} />
                <div className="acoes-formulario">
                  <BotaoConfirmar
                    mensagem={`Excluir a pasta “${pasta.name}”? Os mapas dentro dela vão para “Sem pasta”.`}
                    className="botao-dnd-secundario perigo"
                  >
                    Excluir pasta
                  </BotaoConfirmar>
                </div>
              </form>
            </section>
          );
        })
      ) : (
        <p className="texto-dnd">Não foi possível carregar as pastas.</p>
      )}

      {(mapas === null || semPasta.length > 0 || (pastas?.length ?? 0) === 0) && (
        <section className="painel-dnd" aria-labelledby="titulo-sem-pasta-mapa-aventura">
          <h2 id="titulo-sem-pasta-mapa-aventura">
            Sem pasta
            {mapas && <span className="contador-dnd">{semPasta.length}</span>}
          </h2>
          {mapas ? (
            semPasta.length > 0 ? (
              <GradeMapas aventuraId={aventura.id} mapas={semPasta} />
            ) : (
              <div className="estado-vazio">
                <strong>Nenhum mapa por aqui.</strong>
                <span>Crie o primeiro mapa acima e comece a montar o cenário.</span>
              </div>
            )
          ) : (
            <p className="texto-dnd">Não foi possível carregar os mapas.</p>
          )}
        </section>
      )}
    </main>
  );
}
