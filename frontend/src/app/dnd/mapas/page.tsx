import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { requisitarApi } from '../../../infraestrutura/api';
import { exigirUsuario, obterTokenSessao } from '../../../infraestrutura/sessao';
import { BotaoConfirmar } from '../aventuras/[id]/botao-confirmar';
import type { PastaMapa, ResumoMapaPessoal } from '../dados-mapas';
import { EstrelaFavorito } from '../estrela-favorito';
import {
  alternarFavoritoMapa,
  criarMapaPessoal,
  criarPastaMapa,
  excluirPastaMapa,
  renomearPastaMapa,
} from './acoes-mapas';

export const metadata: Metadata = { title: 'Mapas | D&D' };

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

function CartaoMapa({ mapa }: { mapa: ResumoMapaPessoal }) {
  return (
    <div className="envoltorio-cartao">
      <Link href={`/dnd/mapas/${mapa.id}`} className="cartao-aventura">
        <span className="icone-aventura"><IconeMapa /></span>
        <strong>{mapa.name}</strong>
        <small>
          {mapa.elementCount === 1 ? '1 elemento' : `${mapa.elementCount} elementos`}
        </small>
        <span className="meta-aventura">Atualizado em {formatarData(mapa.updatedAt)}</span>
      </Link>
      <form action={alternarFavoritoMapa} className="formulario-favorito">
        <input type="hidden" name="mapaId" value={mapa.id} />
        <input type="hidden" name="favorite" value={String(mapa.favorite)} />
        <button
          type="submit"
          aria-pressed={mapa.favorite}
          aria-label={mapa.favorite ? `Remover “${mapa.name}” dos favoritos` : `Marcar “${mapa.name}” como favorito`}
          title={mapa.favorite ? 'Remover dos favoritos' : 'Marcar como favorito'}
        >
          <EstrelaFavorito cheia={mapa.favorite} />
        </button>
      </form>
    </div>
  );
}

function GradeMapas({ mapas }: { mapas: ResumoMapaPessoal[] }) {
  if (mapas.length === 0) {
    return (
      <div className="estado-vazio">
        <strong>Nenhum mapa nesta pasta.</strong>
        <span>Use “Novo mapa” para criar o primeiro.</span>
      </div>
    );
  }
  return (
    <div className="grade-aventuras">
      {mapas.map((mapa) => <CartaoMapa key={mapa.id} mapa={mapa} />)}
    </div>
  );
}

function contagemMapas(total: number) {
  return total === 1 ? '1 mapa' : `${total} mapas`;
}

export default async function PaginaMapas({
  searchParams,
}: {
  searchParams: Promise<{ erro?: string; pasta?: string }>;
}) {
  await exigirUsuario();
  const { erro, pasta } = await searchParams;
  const token = await obterTokenSessao();

  const [respostaMapas, respostaPastas] = await Promise.all([
    requisitarApi('/maps', undefined, token).catch(() => null),
    requisitarApi('/maps/folders', undefined, token).catch(() => null),
  ]);
  if (respostaMapas?.status === 401 || respostaPastas?.status === 401) redirect('/login');

  const mapas: ResumoMapaPessoal[] | null = respostaMapas?.ok ? await respostaMapas.json() : null;
  const pastas: PastaMapa[] | null = respostaPastas?.ok ? await respostaPastas.json() : null;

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

  const hrefPasta = (id: string | null) => (id ? `/dnd/mapas?pasta=${id}` : '/dnd/mapas');

  return (
    <main className="pagina-dnd pagina-explorador-mapas">
      <header>
        <p className="rotulo-dnd">Biblioteca</p>
        <h1>Mapas</h1>
        <p className="introducao-dnd">
          Navegue pelas pastas como num explorador de arquivos. Cada mapa é seu: organize os cenários
          e abra quando quiser.
        </p>
      </header>

      {erro && <p className="aviso erro" role="alert">{erro}</p>}

      <div className="explorador-mapas">
        <aside className="explorador-lateral" aria-label="Pastas de mapas">
          <div className="explorador-lateral-topo">
            <span className="explorador-rotulo">Explorador</span>
          </div>

          <nav className="explorador-arvore" aria-label="Navegar entre pastas">
            <Link
              href="/dnd/mapas"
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
              href="/dnd/mapas?pasta=sem-pasta"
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
            <form action={criarPastaMapa} className="formulario-simples explorador-form">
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
            <Link href="/dnd/mapas">Mapas</Link>
            <span aria-hidden="true">/</span>
            <span aria-current="page">
              {pastaSelecionada === null ? 'Início' : pastaAtual?.name ?? 'Sem pasta'}
            </span>
          </nav>

          <details className="explorador-criar-mapa">
            <summary>
              + {pastaSelecionada === null ? 'Novo mapa' : 'Novo mapa nesta pasta'}
            </summary>
            <form action={criarMapaPessoal} className="formulario-simples formulario-inline explorador-form">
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
                <GradeMapas mapas={semPasta} />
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
                        action={renomearPastaMapa}
                        className="formulario-simples explorador-form"
                        aria-label={`Renomear a pasta ${pastaAtual.name}`}
                      >
                        <input type="hidden" name="folderId" value={pastaAtual.id} />
                        <input type="hidden" name="retorno" value={hrefPasta(pastaAtual.id)} />
                        <label className="campo">
                          <span>Novo nome</span>
                          <input name="name" defaultValue={pastaAtual.name} maxLength={120} required />
                        </label>
                        <button type="submit" className="botao-dnd-secundario">Salvar nome</button>
                      </form>
                    </details>

                    <form action={excluirPastaMapa} className="formulario-simples">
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
                <GradeMapas mapas={mapasDaPasta} />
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
