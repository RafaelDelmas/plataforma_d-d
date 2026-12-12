import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { requisitarApi } from '../../../../infraestrutura/api';
import { exigirUsuario, obterTokenSessao } from '../../../../infraestrutura/sessao';
import type { Aventura } from '../../dados-aventuras';
import type { Npc } from '../../dados-npcs';
import {
  criarItemTexto,
  duplicarAventura,
  excluirAventura,
  excluirItem,
  renomearAventura,
} from '../acoes-aventuras';
import { BotaoConfirmar } from './botao-confirmar';

export const metadata: Metadata = { title: 'Aventura | D&D' };

function formatarDataHora(iso: string) {
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) return 'data desconhecida';
  return data.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}

function formatarTamanho(bytes: number | null) {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default async function PaginaAventura({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ erro?: string }>;
}) {
  const usuario = await exigirUsuario();
  const podeMestre = usuario.role === 'admin' || usuario.isMaster;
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
          <p className="rotulo-dnd">Biblioteca</p>
          <h1>Aventura indisponível</h1>
          <p className="introducao-dnd">Não foi possível carregar esta aventura agora.</p>
        </header>
        <Link href="/dnd/aventuras" className="botao-dnd-secundario">Voltar para as aventuras</Link>
      </main>
    );
  }

  const aventura = await resposta.json() as Aventura;
  const respostaNpcs = podeMestre
    ? await requisitarApi(`/adventures/${encodeURIComponent(id)}/npcs`, undefined, token).catch(() => null)
    : null;
  const npcs: Npc[] = respostaNpcs?.ok ? await respostaNpcs.json() : [];
  const textos = aventura.items.filter((item) => item.type === 'text');
  const imagens = aventura.items.filter((item) => item.type === 'image');

  return (
    <main className="pagina-dnd">
      <nav className="migalhas-dnd" aria-label="Você está aqui">
        <Link href="/dnd/aventuras">Aventuras</Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">{aventura.name}</span>
      </nav>

      <header className="cabecalho-aventura">
        <div style={{ minWidth: 0 }}>
          <p className="rotulo-dnd">Pasta pessoal</p>
          <h1 style={{ margin: '.35rem 0 .2rem' }}>{aventura.name}</h1>
          <p className="introducao-dnd">Atualizada em {formatarDataHora(aventura.updatedAt)}.</p>
        </div>
        <div className="acoes-editor">
          <form action={duplicarAventura}>
            <input type="hidden" name="aventuraId" value={aventura.id} />
            <button
              type="submit"
              className="botao-dnd-secundario"
              title="Cria uma cópia desta aventura com textos, entidades, NPCs vinculados e mapas para usar como ponto de partida."
            >
              Duplicar aventura
            </button>
          </form>
          <form action={excluirAventura}>
            <input type="hidden" name="aventuraId" value={aventura.id} />
            <BotaoConfirmar
              mensagem="Excluir esta aventura e todos os arquivos dela? Essa ação não pode ser desfeita."
              className="botao-dnd-secundario perigo"
            >
              Excluir aventura
            </BotaoConfirmar>
          </form>
        </div>
      </header>

      {erro && <p className="aviso erro" role="alert">{erro}</p>}

      <div className="barra-aventura">
        <form action={renomearAventura} className="formulario-simples formulario-inline">
          <input type="hidden" name="aventuraId" value={aventura.id} />
          <label className="campo">
            <span>Nome da pasta</span>
            <input name="name" defaultValue={aventura.name} maxLength={120} required />
          </label>
          <div className="acoes-formulario">
            <button type="submit" className="botao-dnd-secundario">Salvar nome</button>
          </div>
        </form>
      </div>

      <div className="grade-lateral">
        <div>
          {podeMestre && (
            <section className="painel-dnd" aria-labelledby="titulo-npcs-aventura">
              <h2 id="titulo-npcs-aventura">
                NPCs e aliados
                <span className="contador-dnd">{npcs.length}</span>
              </h2>
              <p className="texto-dnd">
                Fichas completas de personagens do mestre. Vincule da sua biblioteca ou crie uma ficha que
                nasce nesta aventura; as fichas podem ser duplicadas para reaproveitar a base.
              </p>
              {npcs.length > 0 && (
                <ul className="chips-ficha">
                  {npcs.slice(0, 6).map((npc) => (
                    <li key={npc.id} className="chip-ficha">{npc.name}</li>
                  ))}
                  {npcs.length > 6 && <li className="chip-ficha">+{npcs.length - 6}</li>}
                </ul>
              )}
              <div className="acoes-formulario">
                <Link href={`/dnd/aventuras/${aventura.id}/npcs`} className="botao-dnd">
                  Abrir NPCs e aliados
                </Link>
              </div>
            </section>
          )}

          <section className="painel-dnd" aria-labelledby="titulo-entidades">
            <h2 id="titulo-entidades">Catálogo de entidades</h2>
            <p className="texto-dnd">
              NPCs, criaturas, organizações e qualquer coisa que exista nesta aventura. Importe criaturas
              do bestiário ou crie do zero.
            </p>
            <div className="acoes-formulario">
              <Link href={`/dnd/aventuras/${aventura.id}/entidades`} className="botao-dnd">
                Abrir catálogo de entidades
              </Link>
            </div>
          </section>

          <section className="painel-dnd" aria-labelledby="titulo-catalogo-itens">
            <h2 id="titulo-catalogo-itens">Catálogo de itens e loot</h2>
            <p className="texto-dnd">
              Armas, armaduras, escudos, poções, moedas e tesouros desta aventura. Use os itens no loot
              dos baús e criaturas dos mapas e no inventário das fichas durante a sessão.
            </p>
            <div className="acoes-formulario">
              <Link href={`/dnd/aventuras/${aventura.id}/catalogo`} className="botao-dnd">
                Abrir catálogo de itens
              </Link>
            </div>
          </section>

          <section className="painel-dnd" aria-labelledby="titulo-mapas-aventura">
            <h2 id="titulo-mapas-aventura">Mapas da aventura</h2>
            <p className="texto-dnd">
              Masmorras, salas e cenários em pastas próprias. Ligue sprites e títulos ao bestiário ou às
              entidades e crie atalhos de um mapa para outro.
            </p>
            <div className="acoes-formulario">
              <Link href={`/dnd/aventuras/${aventura.id}/mapas`} className="botao-dnd">
                Abrir mapas da aventura
              </Link>
            </div>
          </section>
        </div>

        <aside className="coluna-lateral">
          <section className="painel-dnd" aria-labelledby="titulo-textos">
            <h2 id="titulo-textos">
              Arquivos de texto
              <span className="contador-dnd">{textos.length}</span>
            </h2>
            <p className="texto-dnd">
              Escreva capítulos, diálogos, pistas e ideias. O editor guarda o texto formatado.
            </p>

            <form action={criarItemTexto} className="formulario-simples formulario-inline">
              <input type="hidden" name="aventuraId" value={aventura.id} />
              <label className="campo">
                <span>Título do novo arquivo</span>
                <input name="title" maxLength={120} placeholder="Ex.: Capítulo 1 — O convite" required />
              </label>
              <div className="acoes-formulario">
                <button type="submit" className="botao-dnd">Criar arquivo</button>
              </div>
            </form>

            {textos.length > 0 ? (
              <div className="lista-fichas" style={{ marginTop: '0.75rem' }}>
                {textos.map((item) => (
                  <Link
                    key={item.id}
                    href={`/dnd/aventuras/${aventura.id}/itens/${item.id}`}
                    className="cartao-texto-aventura"
                  >
                    <span className="icone-txt" aria-hidden="true">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                        <polyline points="14 2 14 8 20 8" />
                        <path d="M16 13H8M16 17H8M10 9H8" />
                      </svg>
                    </span>
                    <div style={{ minWidth: 0 }}>
                      <strong style={{ display: 'block', overflowWrap: 'anywhere' }}>{item.title}</strong>
                      <small>Atualizado em {formatarDataHora(item.updatedAt)}</small>
                    </div>
                    <span className="seta-cartao" aria-hidden="true">↗</span>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="estado-vazio" style={{ marginTop: '0.75rem' }}>
                <strong>Nenhum texto ainda.</strong>
                <span>Crie o primeiro arquivo acima.</span>
              </div>
            )}
          </section>

          <section className="painel-dnd" aria-labelledby="titulo-imagens">
            <h2 id="titulo-imagens">
              Imagens
              <span className="contador-dnd">{imagens.length}</span>
            </h2>
            <p className="texto-dnd">
              Mapas desenhados, retratos e referências. Cada imagem tem no máximo 4 MB (PNG, JPEG, WEBP ou GIF).
            </p>

            <form
              action={`/api/aventuras/${aventura.id}/imagens`}
              method="post"
              encType="multipart/form-data"
              className="formulario-simples formulario-inline formulario-upload"
            >
              <label className="campo">
                <span>Adicionar imagem</span>
                <input type="file" name="file" accept="image/png,image/jpeg,image/webp,image/gif" required />
              </label>
              <div className="acoes-formulario">
                <button type="submit" className="botao-dnd">Enviar imagem</button>
              </div>
            </form>

            {imagens.length > 0 ? (
              <div className="grade-imagens" style={{ marginTop: '.75rem' }}>
                {imagens.map((item) => {
                  const endereco = `/api/aventuras/${aventura.id}/itens/${item.id}/imagem`;
                  return (
                    <li key={item.id} className="cartao-imagem">
                      <a href={endereco} target="_blank" rel="noreferrer" className="miniatura-imagem">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={endereco} alt={item.title} loading="lazy" />
                      </a>
                      <div className="info-imagem">
                        <strong>{item.title}</strong>
                        <small>{formatarTamanho(item.size)}</small>
                      </div>
                      <form action={excluirItem}>
                        <input type="hidden" name="aventuraId" value={aventura.id} />
                        <input type="hidden" name="itemId" value={item.id} />
                        <BotaoConfirmar
                          mensagem={`Excluir a imagem “${item.title}”?`}
                          className="botao-dnd-secundario perigo"
                        >
                          Excluir
                        </BotaoConfirmar>
                      </form>
                    </li>
                  );
                })}
              </div>
            ) : (
              <div className="estado-vazio" style={{ marginTop: '0.75rem' }}>
                <strong>Nenhuma imagem ainda.</strong>
                <span>Envie a primeira acima.</span>
              </div>
            )}
          </section>
        </aside>
      </div>
    </main>
  );
}
