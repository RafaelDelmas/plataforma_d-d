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
        <span>Crie um mapa no formulário acima e escolha esta pasta.</span>
      </div>
    );
  }
  return (
    <div className="grade-aventuras">
      {mapas.map((mapa) => <CartaoMapa key={mapa.id} mapa={mapa} />)}
    </div>
  );
}

export default async function PaginaMapas({
  searchParams,
}: {
  searchParams: Promise<{ erro?: string }>;
}) {
  await exigirUsuario();
  const { erro } = await searchParams;
  const token = await obterTokenSessao();

  const [respostaMapas, respostaPastas] = await Promise.all([
    requisitarApi('/maps', undefined, token).catch(() => null),
    requisitarApi('/maps/folders', undefined, token).catch(() => null),
  ]);
  if (respostaMapas?.status === 401 || respostaPastas?.status === 401) redirect('/login');

  const mapas: ResumoMapaPessoal[] | null = respostaMapas?.ok ? await respostaMapas.json() : null;
  const pastas: PastaMapa[] | null = respostaPastas?.ok ? await respostaPastas.json() : null;
  const semPasta = (mapas ?? []).filter((mapa) => mapa.folderId === null);

  return (
    <main className="pagina-dnd">
      <header>
        <p className="rotulo-dnd">Biblioteca</p>
        <h1>Mapas</h1>
        <p className="introducao-dnd">
          Monte encontros, salas e cenários. Cada mapa é seu: organize em pastas e abra quando quiser.
        </p>
      </header>

      {erro && <p className="aviso erro" role="alert">{erro}</p>}

      <section className="painel-dnd" aria-labelledby="titulo-nova-pasta-mapa">
        <h2 id="titulo-nova-pasta-mapa">Nova pasta</h2>
        <form action={criarPastaMapa} className="formulario-simples formulario-inline">
          <label className="campo">
            <span>Nome da pasta</span>
            <input name="name" maxLength={120} placeholder="Ex.: Masmorra do norte" required />
          </label>
          <div className="acoes-formulario">
            <button type="submit" className="botao-dnd-secundario">Criar pasta</button>
          </div>
        </form>
      </section>

      <section className="painel-dnd" aria-labelledby="titulo-novo-mapa">
        <h2 id="titulo-novo-mapa">Novo mapa</h2>
        <form action={criarMapaPessoal} className="formulario-simples formulario-inline">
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
            <section key={pasta.id} className="painel-dnd" aria-labelledby={`pasta-${pasta.id}`}>
              <h2 id={`pasta-${pasta.id}`}>
                {pasta.name}
                <span className="contador-dnd">{mapasDaPasta.length}</span>
              </h2>

              <form
                action={renomearPastaMapa}
                className="formulario-simples formulario-inline"
                aria-label={`Renomear a pasta ${pasta.name}`}
              >
                <input type="hidden" name="folderId" value={pasta.id} />
                <label className="campo">
                  <span>Nome da pasta</span>
                  <input name="name" defaultValue={pasta.name} maxLength={120} required />
                </label>
                <div className="acoes-formulario">
                  <button type="submit" className="botao-dnd-secundario">Salvar nome</button>
                </div>
              </form>

              <GradeMapas mapas={mapasDaPasta} />

              <form action={excluirPastaMapa} className="formulario-simples">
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
        <section className="painel-dnd" aria-labelledby="titulo-sem-pasta">
          <h2 id="titulo-sem-pasta">
            Sem pasta
            {mapas && <span className="contador-dnd">{semPasta.length}</span>}
          </h2>
          {mapas ? (
            semPasta.length > 0 ? (
              <GradeMapas mapas={semPasta} />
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
