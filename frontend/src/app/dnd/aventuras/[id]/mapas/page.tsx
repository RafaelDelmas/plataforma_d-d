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

function IconePasta({ aberta = false }: { aberta?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 7a1 1 0 0 1 1-1h5l2 2h9a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V7Z" />
      {aberta && <path d="M3 10h18" />}
    </svg>
  );
}

function IconeCasa() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m3 11 9-8 9 8" />
      <path d="M5 10v10h14V10" />
      <path d="M10 20v-6h4v6" />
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
        <span>Use “Novo mapa” para criar o primeiro.</span>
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

function contagemMapas(total: number) {
  return total === 1 ? '1 mapa' : `${total} mapas`;
}

export default async function PaginaMapasAventura({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ erro?: string; pasta?: string }>;
}) {
  await exigirUsuario();
  const { id } = await params;
  const { erro, pasta } = await searchParams;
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

  const base = `/dnd/aventuras/${aventura.id}/mapas`;
  const pastasCarregadas = pastas ?? [];
  const mapasCarregados = mapas ?? [];
  const semPasta = mapasCarregados.filter((mapa) => mapa.folderId === null);

  const pastaSelecionada =
    pasta === 'sem-pasta'
      ? 'sem-pasta'
      : pasta && pastasCarregadas.some((item) => item.id === pasta)
        ? pasta
        : null;
  const pastaAtual =
    pastaSelecionada && pastaSelecionada !== 'sem-pasta'
      ? pastasCarregadas.find((item) => item.id === pastaSelecionada) ?? null
      : null;
  const mapasDaPasta =
    pastaSelecionada === 'sem-pasta'
      ? semPasta
      : pastaSelecionada
        ? mapasCarregados.filter((mapa) => mapa.folderId === pastaSelecionada)
        : [];

  const hrefPasta = (pastaId: string | null) => (pastaId ? `${base}?pasta=${pastaId}` : base);

  return (
    <main className="pagina-dnd pagina-explorador-mapas">
      <nav className="migalhas-dnd" aria-label="Você está aqui">
        <Link href="/dnd/aventuras">Aventuras</Link>
        <span aria-hidden="true">/</span>
        <Link href={`/dnd/aventuras/${aventura.id}`}>{aventura.name}</Link>
        <span aria-hidden="true">/</span>
        <Link href={base}>Mapas</Link>
        {pastaSelecionada !== null && (
          <>
            <span aria-hidden="true">/</span>
            <span aria-current="page">{pastaAtual?.name ?? 'Sem pasta'}</span>
          </>
        )}
      </nav>

      <header>
        <p className="rotulo-dnd">Criador de aventuras</p>
        <h1>Mapas da aventura</h1>
        <p className="introducao-dnd">
          Navegue pelas pastas como num explorador de arquivos. Organize masmorras, salas e cenários,
          ligue sprites ao bestiário ou às entidades e crie atalhos de um mapa para outro.
        </p>
      </header>

      {erro && <p className="aviso erro" role="alert">{erro}</p>}

      <div className="explorador-mapas">
        <aside className="explorador-lateral" aria-label="Pastas de mapas da aventura">
          <div className="explorador-lateral-topo">
            <span className="explorador-rotulo">Explorador</span>
          </div>

          <nav className="explorador-arvore" aria-label="Navegar entre pastas">
            <Link
              href={base}
              className={`explorador-link${pastaSelecionada === null ? ' ativo' : ''}`}
              aria-current={pastaSelecionada === null ? 'page' : undefined}
            >
              <span className="explorador-icone"><IconeCasa /></span>
              <span>Início</span>
              <span className="explorador-contador">{mapasCarregados.length}</span>
            </Link>

            <span className="explorador-grupo">Pastas</span>
            {pastasCarregadas.map((item) => (
              <Link
                key={item.id}
                href={hrefPasta(item.id)}
                className={`explorador-link${pastaSelecionada === item.id ? ' ativo' : ''}`}
                aria-current={pastaSelecionada === item.id ? 'page' : undefined}
              >
                <span className="explorador-icone"><IconePasta aberta={pastaSelecionada === item.id} /></span>
                <span className="explorador-nome">{item.name}</span>
                <span className="explorador-contador">{item.mapCount}</span>
              </Link>
            ))}
            {pastas === null && <span className="explorador-vazio">Não foi possível carregar as pastas.</span>}
            {pastas !== null && pastasCarregadas.length === 0 && (
              <span className="explorador-vazio">Nenhuma pasta ainda.</span>
            )}

            <Link
              href={`${base}?pasta=sem-pasta`}
              className={`explorador-link${pastaSelecionada === 'sem-pasta' ? ' ativo' : ''}`}
              aria-current={pastaSelecionada === 'sem-pasta' ? 'page' : undefined}
            >
              <span className="explorador-icone"><IconeMapa /></span>
              <span className="explorador-nome">Sem pasta</span>
              <span className="explorador-contador">{semPasta.length}</span>
            </Link>
          </nav>

          <details className="explorador-criar-pasta">
            <summary>+ Nova pasta</summary>
            <form action={criarPastaMapaAventura} className="formulario-simples explorador-form">
              <input type="hidden" name="aventuraId" value={aventura.id} />
              <label className="campo">
                <span>Nome da pasta</span>
                <input name="name" maxLength={120} placeholder="Ex.: Masmorra do norte" required />
              </label>
              <button type="submit" className="botao-dnd-secundario">Criar pasta</button>
            </form>
          </details>
        </aside>

        <section className="explorador-conteudo">
          <nav className="migalhas-dnd explorador-migalhas" aria-label="Você está aqui">
            <Link href={base}>Mapas</Link>
            <span aria-hidden="true">/</span>
            <span aria-current="page">
              {pastaSelecionada === null ? 'Início' : pastaAtual?.name ?? 'Sem pasta'}
            </span>
          </nav>

          <details className="explorador-criar-mapa">
            <summary>
              + {pastaSelecionada === null ? 'Novo mapa' : 'Novo mapa nesta pasta'}
            </summary>
            <form action={criarMapaAventura} className="formulario-simples formulario-inline explorador-form">
              <input type="hidden" name="aventuraId" value={aventura.id} />
              <label className="campo">
                <span>Nome do mapa</span>
                <input name="name" maxLength={120} placeholder="Ex.: Cripta dos ossos" required />
              </label>
              {pastaSelecionada === null ? (
                <label className="campo">
                  <span>Pasta</span>
                  <select name="folderId">
                    <option value="">Sem pasta</option>
                    {pastasCarregadas.map((item) => (
                      <option key={item.id} value={item.id}>{item.name}</option>
                    ))}
                  </select>
                </label>
              ) : (
                <input type="hidden" name="folderId" value={pastaAtual?.id ?? ''} />
              )}
              <button type="submit" className="botao-dnd">Criar mapa</button>
            </form>
          </details>

          {pastaSelecionada === null ? (
            <>
              <div className="explorador-secao-cabecalho">
                <h2>Pastas</h2>
                <span className="explorador-contagem">{pastasCarregadas.length} pasta(s)</span>
              </div>

              <div className="explorador-pastas">
                {pastasCarregadas.map((item) => (
                  <Link key={item.id} href={hrefPasta(item.id)} className="explorador-pasta">
                    <span className="explorador-pasta-icone" aria-hidden="true"><IconePasta /></span>
                    <span className="explorador-pasta-texto">
                      <strong>{item.name}</strong>
                      <small>{contagemMapas(item.mapCount)}</small>
                    </span>
                    <span className="explorador-seta" aria-hidden="true">›</span>
                  </Link>
                ))}
              </div>

              {pastas !== null && pastasCarregadas.length === 0 && (
                <div className="estado-vazio">
                  <strong>Nenhuma pasta criada.</strong>
                  <span>Crie uma pasta no explorador à esquerda para organizar os mapas.</span>
                </div>
              )}
              {pastas === null && (
                <p className="texto-dnd">Não foi possível carregar as pastas.</p>
              )}

              <div className="explorador-secao-cabecalho">
                <h2>Sem pasta</h2>
                <span className="explorador-contagem">{contagemMapas(semPasta.length)}</span>
              </div>
              {mapas ? (
                <GradeMapas aventuraId={aventura.id} mapas={semPasta} />
              ) : (
                <p className="texto-dnd">Não foi possível carregar os mapas.</p>
              )}
            </>
          ) : (
            <>
              <div className="explorador-cabecalho-pasta">
                <div className="explorador-pasta-titulo">
                  <span className="explorador-pasta-icone" aria-hidden="true">
                    {pastaSelecionada === 'sem-pasta' ? <IconeMapa /> : <IconePasta aberta />}
                  </span>
                  <div>
                    <h2>{pastaAtual?.name ?? 'Sem pasta'}</h2>
                    <span className="explorador-contagem">{contagemMapas(mapasDaPasta.length)}</span>
                  </div>
                </div>

                {pastaAtual && (
                  <div className="explorador-acoes-pasta">
                    <details className="explorador-acao">
                      <summary>Renomear pasta</summary>
                      <form
                        action={renomearPastaMapaAventura}
                        className="formulario-simples explorador-form"
                        aria-label={`Renomear a pasta ${pastaAtual.name}`}
                      >
                        <input type="hidden" name="aventuraId" value={aventura.id} />
                        <input type="hidden" name="folderId" value={pastaAtual.id} />
                        <input type="hidden" name="retorno" value={hrefPasta(pastaAtual.id)} />
                        <label className="campo">
                          <span>Novo nome</span>
                          <input name="name" defaultValue={pastaAtual.name} maxLength={120} required />
                        </label>
                        <button type="submit" className="botao-dnd-secundario">Salvar nome</button>
                      </form>
                    </details>

                    <form action={excluirPastaMapaAventura} className="formulario-simples">
                      <input type="hidden" name="aventuraId" value={aventura.id} />
                      <input type="hidden" name="folderId" value={pastaAtual.id} />
                      <BotaoConfirmar
                        mensagem={`Excluir a pasta “${pastaAtual.name}”? Os mapas dentro dela vão para “Sem pasta”.`}
                        className="botao-dnd-secundario perigo"
                      >
                        Excluir pasta
                      </BotaoConfirmar>
                    </form>
                  </div>
                )}
              </div>

              {mapas ? (
                <GradeMapas aventuraId={aventura.id} mapas={mapasDaPasta} />
              ) : (
                <p className="texto-dnd">Não foi possível carregar os mapas.</p>
              )}
            </>
          )}
        </section>
      </div>
    </main>
  );
}
