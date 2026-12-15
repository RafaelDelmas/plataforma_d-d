import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { requisitarApi } from '../../../infraestrutura/api';
import { exigirUsuario, obterTokenSessao } from '../../../infraestrutura/sessao';
import type { ResumoAventura } from '../dados-aventuras';
import { EstrelaFavorito } from '../estrela-favorito';
import { alternarFavoritoAventura, criarAventura } from './acoes-aventuras';

export const metadata: Metadata = { title: 'Aventuras | D&D' };

function formatarData(iso: string) {
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) return 'data desconhecida';
  return data.toLocaleDateString('pt-BR');
}

function IconeLivro() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5z" />
      <path d="M4 5.5v16M20 19H6.5" />
      <path d="M8 7h8M8 11h6" />
    </svg>
  );
}

function CartaoAventura({ aventura }: { aventura: ResumoAventura }) {
  return (
    <div className="envoltorio-cartao">
      <Link href={`/dnd/aventuras/${aventura.id}`} className="cartao-aventura">
        <span className="icone-aventura"><IconeLivro /></span>
        <strong>{aventura.name}</strong>
        <small>
          {aventura.textCount === 1 ? '1 texto' : `${aventura.textCount} textos`}
          {' · '}
          {aventura.imageCount === 1 ? '1 imagem' : `${aventura.imageCount} imagens`}
        </small>
        <span className="meta-aventura">Atualizada em {formatarData(aventura.updatedAt)}</span>
      </Link>
      <form action={alternarFavoritoAventura} className="formulario-favorito">
        <input type="hidden" name="aventuraId" value={aventura.id} />
        <input type="hidden" name="favorite" value={String(aventura.favorite)} />
        <button
          type="submit"
          aria-pressed={aventura.favorite}
          aria-label={aventura.favorite ? `Remover “${aventura.name}” dos favoritos` : `Marcar “${aventura.name}” como favorito`}
          title={aventura.favorite ? 'Remover dos favoritos' : 'Marcar como favorito'}
        >
          <EstrelaFavorito cheia={aventura.favorite} />
        </button>
      </form>
    </div>
  );
}

export default async function PaginaAventuras({
  searchParams,
}: {
  searchParams: Promise<{ erro?: string }>;
}) {
  await exigirUsuario();
  const { erro } = await searchParams;
  const token = await obterTokenSessao();
  const resposta = await requisitarApi('/adventures', undefined, token).catch(() => null);
  if (resposta?.status === 401) redirect('/login');

  const aventuras: ResumoAventura[] | null = resposta?.ok ? await resposta.json() : null;

  return (
    <main className="pagina-dnd">
      <header>
        <p className="rotulo-dnd">Biblioteca</p>
        <h1>Aventuras</h1>
        <p className="introducao-dnd">
          Cada aventura é uma pasta pessoal com arquivos de texto e imagens. Só você vê o que guarda aqui.
        </p>
      </header>

      {erro && <p className="aviso erro" role="alert">{erro}</p>}

      <section className="painel-dnd" aria-labelledby="titulo-nova-aventura">
        <h2 id="titulo-nova-aventura">Nova aventura</h2>
        <form action={criarAventura} className="formulario-simples">
          <label className="campo">
            <span>Nome da pasta</span>
            <input name="name" maxLength={120} placeholder="Ex.: A maldição de Ravenloft" required />
          </label>
          <div className="acoes-formulario">
            <button type="submit" className="botao-dnd">Criar aventura</button>
          </div>
        </form>
      </section>

      <section className="painel-dnd" aria-labelledby="titulo-importar-aventura">
        <h2 id="titulo-importar-aventura">Importar aventura</h2>
        <p className="texto-dnd">
          Envie o arquivo .zip gerado por <strong>Baixar aventura (.zip)</strong> para recriar a aventura
          com pastas, textos, mapas, imagens, entidades, catálogo de itens e NPCs vinculados.
          A importação cria uma aventura nova e não altera as existentes.
        </p>
        <form
          action="/api/aventuras/importar"
          method="post"
          encType="multipart/form-data"
          className="formulario-simples formulario-inline formulario-upload"
        >
          <label className="campo">
            <span>Arquivo .zip da aventura</span>
            <input type="file" name="file" accept=".zip,application/zip" required />
          </label>
          <div className="acoes-formulario">
            <button type="submit" className="botao-dnd">Importar aventura</button>
          </div>
        </form>
      </section>

      <section className="painel-dnd" aria-labelledby="titulo-minhas-aventuras">
        <h2 id="titulo-minhas-aventuras">
          Minhas aventuras
          {aventuras && <span className="contador-dnd">{aventuras.length}</span>}
        </h2>

        {aventuras ? (
          aventuras.length > 0 ? (
            <div className="grade-aventuras">
              {aventuras.map((aventura) => (
                <CartaoAventura key={aventura.id} aventura={aventura} />
              ))}
            </div>
          ) : (
            <div className="estado-vazio">
              <strong>Nenhuma aventura por aqui.</strong>
              <span>Crie a primeira pasta acima e comece a escrever.</span>
            </div>
          )
        ) : (
          <p className="texto-dnd">Não foi possível carregar as aventuras.</p>
        )}
      </section>
    </main>
  );
}
