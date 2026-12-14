'use client';

import Link from 'next/link';
import { useActionState, useRef, useState, type ReactNode } from 'react';
import { EditorContent, useEditor, type Editor } from '@tiptap/react';
import type { Mark } from '@tiptap/pm/model';
import StarterKit from '@tiptap/starter-kit';
import { salvarItemTexto, type EstadoAventura } from '../../../acoes-aventuras';
import { htmlParaMarkdown, markdownParaHtml } from '../../../markdown';
import {
  descreverLink,
  montarHrefLink,
  resolverLinksDinamicos,
  rotulosTipoLink,
  vincularNomesAutomaticamente,
  type AlvoLinkAventura,
  type CatalogoLinksAventura,
  type TipoLinkAventura,
  type TipoLinkInterno,
} from '../../../links-aventura';

const estadoInicial: EstadoAventura = { situacao: 'inicial', mensagem: '' };

const rotulosTipoNpc: Record<string, string> = {
  npc: 'NPC',
  aliado: 'Aliado',
  vilao: 'Vilão',
};

type ModoEditor = 'html' | 'markdown' | 'visualizar';

function agruparPorCategoria<T extends { category: string }>(lista: T[]) {
  const grupos = new Map<string, T[]>();
  for (const item of lista) {
    const categoria = item.category.trim() || 'Outros';
    const grupo = grupos.get(categoria);
    if (grupo) grupo.push(item);
    else grupos.set(categoria, [item]);
  }
  return [...grupos.entries()].sort(([a], [b]) => a.localeCompare(b, 'pt-BR'));
}

/**
 * Troca todas as ocorrências de um termo no documento por links para o alvo.
 *
 * A busca ignora maiúsculas/minúsculas e respeita limites de palavra (então
 * "Kutur" não casa dentro de "Kuturinho"), pula trechos que já são links e
 * blocos de código, e preserva as demais marcas (negrito, itálico etc.).
 */
function substituirOcorrencias(editor: Editor, termo: string, href: string, texto: string) {
  const linkType = editor.schema.marks.link;
  const buscado = termo.trim();
  if (!linkType || !buscado) return 0;
  const escapado = buscado.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  let regex: RegExp;
  try {
    regex = new RegExp(`(?<![\\p{L}\\p{N}])${escapado}(?![\\p{L}\\p{N}])`, 'giu');
  } catch {
    return 0;
  }

  const alvos: { from: number; to: number; marks: readonly Mark[] }[] = [];
  editor.state.doc.descendants((node, pos, parent) => {
    if (!node.isText || !node.text) return;
    if (parent?.type.name === 'codeBlock') return;
    if (node.marks.some((mark) => mark.type.name === 'link' || mark.type.name === 'code')) return;
    regex.lastIndex = 0;
    let encontro: RegExpExecArray | null;
    while ((encontro = regex.exec(node.text)) !== null) {
      if (encontro[0].length === 0) {
        regex.lastIndex += 1;
        continue;
      }
      alvos.push({
        from: pos + encontro.index,
        to: pos + encontro.index + encontro[0].length,
        marks: node.marks.filter((mark) => mark.type.name !== 'link'),
      });
    }
  });
  if (alvos.length === 0) return 0;

  const tr = editor.state.tr;
  // De trás para frente para que as posições anteriores continuem válidas.
  for (let indice = alvos.length - 1; indice >= 0; indice -= 1) {
    const alvo = alvos[indice];
    const marcaLink = linkType.create({ href });
    tr.replaceWith(alvo.from, alvo.to, editor.schema.text(texto, [...alvo.marks, marcaLink]));
  }
  editor.view.dispatch(tr);
  return alvos.length;
}

function BotaoEditor({
  rotulo,
  titulo,
  ativo,
  desabilitado,
  onClick,
}: {
  rotulo: ReactNode;
  titulo: string;
  ativo?: boolean;
  desabilitado?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={`botao-editor${ativo ? ' ativo' : ''}`}
      title={titulo}
      aria-label={titulo}
      aria-pressed={ativo}
      disabled={desabilitado}
      onClick={onClick}
    >
      {rotulo}
    </button>
  );
}

export function EditorAventura({
  aventuraId,
  itemId,
  tituloInicial,
  conteudoInicial,
  catalogo,
  podeMestre,
  modoInicial = 'html',
}: {
  aventuraId: string;
  itemId: string;
  tituloInicial: string;
  conteudoInicial: string;
  catalogo: CatalogoLinksAventura;
  podeMestre: boolean;
  modoInicial?: ModoEditor;
}) {
  const [titulo, setTitulo] = useState(tituloInicial);
  const [html, setHtml] = useState(() => resolverLinksDinamicos(conteudoInicial, catalogo));
  const [modo, setModo] = useState<ModoEditor>(modoInicial);
  const [markdown, setMarkdown] = useState('');
  const [mostrarLink, setMostrarLink] = useState(false);
  const [tipoLink, setTipoLink] = useState<TipoLinkAventura>('texto');
  const [alvoLink, setAlvoLink] = useState('');
  const [urlExterna, setUrlExterna] = useState('');
  const [hrefAtual, setHrefAtual] = useState('');
  const [erroLink, setErroLink] = useState('');
  const [termoSubstituir, setTermoSubstituir] = useState('');
  const [mensagemSubstituir, setMensagemSubstituir] = useState('');
  const campoConteudo = useRef<HTMLInputElement>(null);
  const [estado, enviar, pendente] = useActionState<EstadoAventura, FormData>(salvarItemTexto, estadoInicial);

  const editor = useEditor({
    extensions: [StarterKit],
    content: html,
    immediatelyRender: false,
    editorProps: {
      attributes: {
        class: 'conteudo-editor',
        'aria-label': 'Conteúdo do arquivo',
      },
    },
    onUpdate: ({ editor: atual }) => setHtml(atual.getHTML()),
    onSelectionUpdate: ({ editor: atual }) => {
      const href = (atual.getAttributes('link').href as string | undefined) ?? '';
      setHrefAtual((anterior) => (anterior === href ? anterior : href));
    },
  });

  const semEditor = !editor;
  const linkAtual = hrefAtual ? descreverLink(hrefAtual, catalogo) : null;
  const itensTextos = catalogo.items.filter((item) => item.type === 'text' && item.id !== itemId);
  const itensImagens = catalogo.items.filter((item) => item.type === 'image');
  const gruposCriaturas = agruparPorCategoria(catalogo.creatures);
  const gruposEntidades = agruparPorCategoria(catalogo.entities);

  function trocarParaMarkdown() {
    if (modo === 'markdown') return;
    setMarkdown(htmlParaMarkdown(resolverLinksDinamicos(html, catalogo)));
    setModo('markdown');
  }

  function trocarParaRico() {
    if (modo === 'html') return;
    const convertido = modo === 'markdown'
      ? resolverLinksDinamicos(markdownParaHtml(markdown), catalogo)
      : html;
    setHtml(convertido);
    setModo('html');
    if (editor) editor.commands.setContent(convertido);
  }

  function trocarParaVisualizacao() {
    if (modo === 'visualizar') return;
    const atual = modo === 'markdown' ? markdownParaHtml(markdown) : html;
    setHtml(resolverLinksDinamicos(atual, catalogo));
    setModo('visualizar');
    setMostrarLink(false);
  }

  // O conteúdo enviado é sempre HTML: no modo Markdown ele é convertido e os
  // links dinâmicos recebem o nome atual do destino antes de salvar. Nomes de
  // NPCs, criaturas, mapas e entidades citados no texto viram links
  // automaticamente (o servidor repete a etapa ao salvar).
  function prepararEnvio() {
    if (!campoConteudo.current) return;
    const atual = modo === 'markdown' ? markdownParaHtml(markdown) : html;
    const resolvido = resolverLinksDinamicos(atual, catalogo);
    const { html: vinculado, total } = vincularNomesAutomaticamente(
      resolvido,
      aventuraId,
      catalogo,
      itemId,
    );
    campoConteudo.current.value = vinculado;
    if (total > 0) {
      setHtml(vinculado);
      if (modo === 'html' && editor) editor.commands.setContent(vinculado);
    }
  }

  function limparPainelLink() {
    setAlvoLink('');
    setUrlExterna('');
    setErroLink('');
    setTermoSubstituir('');
    setMensagemSubstituir('');
  }

  function prepararPainelLink(href: string) {
    const alvo = href ? descreverLink(href, catalogo) : null;
    if (alvo) {
      setTipoLink(alvo.tipo);
      setAlvoLink(alvo.id);
      setUrlExterna('');
      setTermoSubstituir(alvo.nome);
    } else if (href) {
      setTipoLink('externo');
      setAlvoLink('');
      setUrlExterna(href);
      setTermoSubstituir('');
    } else {
      setTipoLink('texto');
      setAlvoLink('');
      setUrlExterna('');
      setTermoSubstituir('');
    }
    setErroLink('');
    setMensagemSubstituir('');
  }

  function escolherAlvo(id: string) {
    setAlvoLink(id);
    setMensagemSubstituir('');
    const alvo = id && tipoLink !== 'externo' ? alvoDoCatalogo(tipoLink, id) : null;
    setTermoSubstituir(alvo?.nome ?? '');
  }

  function substituirTodos() {
    if (!editor || tipoLink === 'externo') return;
    const alvo = alvoDoCatalogo(tipoLink, alvoLink);
    const termo = termoSubstituir.trim();
    if (!alvo) {
      setErroLink('Escolha o destino do link.');
      return;
    }
    if (!termo) {
      setMensagemSubstituir('Digite o texto que deve ser substituído.');
      return;
    }
    const href = montarHrefLink(aventuraId, tipoLink, alvo);
    const total = substituirOcorrencias(editor, termo, href, alvo.nome);
    setErroLink('');
    setMensagemSubstituir(
      total > 0
        ? `${total} ${total === 1 ? 'ocorrência substituída' : 'ocorrências substituídas'} por link para ${alvo.nome}.`
        : `Nenhuma ocorrência de “${termo}” encontrada fora de links e blocos de código.`,
    );
  }

  function alternarPainelLink() {
    if (mostrarLink) {
      setMostrarLink(false);
      return;
    }
    const href = (editor?.getAttributes('link').href as string | undefined) ?? '';
    if (href) setHrefAtual(href);
    prepararPainelLink(href);
    setMostrarLink(true);
  }

  function trocarTipoLink(tipo: TipoLinkAventura) {
    setTipoLink(tipo);
    limparPainelLink();
  }

  function alvoDoCatalogo(tipo: TipoLinkInterno, id: string): AlvoLinkAventura | null {
    if (!id) return null;
    if (tipo === 'texto' || tipo === 'imagem') {
      const esperado = tipo === 'texto' ? 'text' : 'image';
      const item = catalogo.items.find(
        (candidato) => candidato.id === id && candidato.type === esperado,
      );
      return item ? { tipo, id: item.id, nome: item.title } : null;
    }
    if (tipo === 'mapa') {
      const mapa = catalogo.maps.find((candidato) => candidato.id === id);
      return mapa ? { tipo, id: mapa.id, nome: mapa.name } : null;
    }
    if (tipo === 'npc') {
      const npc = catalogo.npcs.find((candidato) => candidato.id === id);
      return npc ? { tipo, id: npc.id, nome: npc.name } : null;
    }
    if (tipo === 'criatura') {
      const criatura = catalogo.creatures.find((candidato) => candidato.id === id);
      return criatura ? { tipo, id: criatura.id, nome: criatura.name } : null;
    }
    const entidade = catalogo.entities.find((candidato) => candidato.id === id);
    return entidade ? { tipo, id: entidade.id, nome: entidade.name } : null;
  }

  /**
   * Cria um link com texto controlado por nós. Quando o cursor está dentro de
   * um link existente, o trecho inteiro é substituído em vez de aninhar outro.
   */
  function aplicarLink(href: string, texto: string, preservarSelecao = false) {
    if (!editor) return;
    if (preservarSelecao && !editor.state.selection.empty) {
      editor.chain().focus().extendMarkRange('link').setLink({ href }).run();
      setHrefAtual(href);
      return;
    }
    const cadeia = editor.chain().focus();
    if (editor.state.selection.empty && editor.isActive('link')) {
      cadeia.extendMarkRange('link');
    }
    cadeia.insertContent({
      type: 'text',
      text: texto,
      marks: [{ type: 'link', attrs: { href } }],
    }).run();
    setHrefAtual(href);
  }

  function inserirLink() {
    if (!editor) return;

    if (tipoLink === 'externo') {
      const url = urlExterna.trim();
      if (!/^(https?:\/\/|mailto:|\/)/i.test(url)) {
        setErroLink('Use um endereço http(s), mailto ou um caminho interno começando com /.');
        return;
      }
      aplicarLink(url, url, true);
      setMostrarLink(false);
      return;
    }

    const alvo = alvoDoCatalogo(tipoLink, alvoLink);
    if (!alvo) {
      setErroLink('Escolha o destino do link.');
      return;
    }
    // Links internos sempre exibem o nome do destino, então o texto é o nome
    // atual do alvo (não a seleção), e acompanha renomeações futuras.
    aplicarLink(montarHrefLink(aventuraId, tipoLink, alvo), alvo.nome);
    setMostrarLink(false);
  }

  function removerLink() {
    if (!editor) return;
    editor.chain().focus().extendMarkRange('link').unsetLink().run();
    setHrefAtual('');
    setMostrarLink(false);
  }

  return (
    <form action={enviar} className="formulario-editor" onSubmit={prepararEnvio}>
      <input type="hidden" name="aventuraId" value={aventuraId} />
      <input type="hidden" name="itemId" value={itemId} />
      <input ref={campoConteudo} type="hidden" name="content" defaultValue={html} />

      <label className="campo campo-titulo-editor">
        <span>Título do arquivo</span>
        <input
          name="title"
          value={titulo}
          onChange={(evento) => setTitulo(evento.target.value)}
          maxLength={120}
          required
        />
      </label>

      <div className="modos-editor" role="group" aria-label="Modo de edição do texto">
        <button
          type="button"
          className={`botao-modo${modo === 'html' ? ' ativo' : ''}`}
          aria-pressed={modo === 'html'}
          onClick={trocarParaRico}
        >
          Editor rico
        </button>
        <button
          type="button"
          className={`botao-modo${modo === 'markdown' ? ' ativo' : ''}`}
          aria-pressed={modo === 'markdown'}
          onClick={trocarParaMarkdown}
        >
          Markdown
        </button>
        <button
          type="button"
          className={`botao-modo${modo === 'visualizar' ? ' ativo' : ''}`}
          aria-pressed={modo === 'visualizar'}
          onClick={trocarParaVisualizacao}
        >
          Visualizar
        </button>
      </div>

      {modo === 'visualizar' ? (
        <div className="editor-aventura visualizacao-aventura">
          <div className="barra-editor barra-visualizacao">
            <span className="selo-modo">Prévia</span>
            <span className="dica-markdown">
              Os links abrem em outra aba. Clique em “Editor rico” para voltar a editar.
            </span>
          </div>
          {html.trim() ? (
            <div
              className="conteudo-editor conteudo-visualizacao"
              dangerouslySetInnerHTML={{ __html: html }}
            />
          ) : (
            <p className="texto-dnd sem-condicao">Este arquivo ainda está vazio.</p>
          )}
        </div>
      ) : modo === 'markdown' ? (
        <div className="editor-aventura editor-markdown">
          <div className="barra-editor barra-markdown">
            <span className="selo-modo">Markdown</span>
            <span className="dica-markdown"># título · **negrito** · *itálico* · - lista · &gt; citação · [texto](url)</span>
          </div>
          <textarea
            className="campo-markdown"
            value={markdown}
            onChange={(evento) => setMarkdown(evento.target.value)}
            aria-label="Conteúdo do arquivo em Markdown"
            placeholder={'# Título da cena\n\nTexto com **negrito**, *itálico*, listas e links.\n\n> Uma citação do vilão.'}
            spellCheck
          />
        </div>
      ) : (
        <div className="editor-aventura">
          <div className="barra-editor" role="toolbar" aria-label="Formatação do texto">
            <BotaoEditor rotulo="B" titulo="Negrito" ativo={editor?.isActive('bold')} desabilitado={semEditor} onClick={() => editor?.chain().focus().toggleBold().run()} />
            <BotaoEditor rotulo="I" titulo="Itálico" ativo={editor?.isActive('italic')} desabilitado={semEditor} onClick={() => editor?.chain().focus().toggleItalic().run()} />
            <BotaoEditor rotulo="U" titulo="Sublinhado" ativo={editor?.isActive('underline')} desabilitado={semEditor} onClick={() => editor?.chain().focus().toggleUnderline().run()} />
            <BotaoEditor rotulo="S" titulo="Riscado" ativo={editor?.isActive('strike')} desabilitado={semEditor} onClick={() => editor?.chain().focus().toggleStrike().run()} />
            <span className="divisor-editor" aria-hidden="true" />
            <BotaoEditor rotulo="H1" titulo="Título 1" ativo={editor?.isActive('heading', { level: 1 })} desabilitado={semEditor} onClick={() => editor?.chain().focus().toggleHeading({ level: 1 }).run()} />
            <BotaoEditor rotulo="H2" titulo="Título 2" ativo={editor?.isActive('heading', { level: 2 })} desabilitado={semEditor} onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()} />
            <BotaoEditor rotulo="H3" titulo="Título 3" ativo={editor?.isActive('heading', { level: 3 })} desabilitado={semEditor} onClick={() => editor?.chain().focus().toggleHeading({ level: 3 }).run()} />
            <span className="divisor-editor" aria-hidden="true" />
            <BotaoEditor rotulo="•" titulo="Lista com marcadores" ativo={editor?.isActive('bulletList')} desabilitado={semEditor} onClick={() => editor?.chain().focus().toggleBulletList().run()} />
            <BotaoEditor rotulo="1." titulo="Lista numerada" ativo={editor?.isActive('orderedList')} desabilitado={semEditor} onClick={() => editor?.chain().focus().toggleOrderedList().run()} />
            <BotaoEditor rotulo="❝" titulo="Citação" ativo={editor?.isActive('blockquote')} desabilitado={semEditor} onClick={() => editor?.chain().focus().toggleBlockquote().run()} />
            <BotaoEditor
              rotulo="Link"
              titulo="Inserir link para texto, imagem, NPC, criatura, entidade ou site"
              ativo={editor?.isActive('link') || mostrarLink}
              desabilitado={semEditor}
              onClick={alternarPainelLink}
            />
            <span className="divisor-editor" aria-hidden="true" />
            <BotaoEditor rotulo="↶" titulo="Desfazer" desabilitado={semEditor || !editor?.can().undo()} onClick={() => editor?.chain().focus().undo().run()} />
            <BotaoEditor rotulo="↷" titulo="Refazer" desabilitado={semEditor || !editor?.can().redo()} onClick={() => editor?.chain().focus().redo().run()} />
          </div>

          {mostrarLink && (
            <div className="painel-link-editor">
              <div className="painel-link-topo">
                <strong>Inserir link</strong>
                {hrefAtual && (
                  <span className="link-atual">
                    Link atual: {linkAtual
                      ? `${rotulosTipoLink[linkAtual.tipo]} · ${linkAtual.nome}`
                      : hrefAtual}
                  </span>
                )}
              </div>

              <p className="dica-link">
                Links internos exibem o nome atual do destino. Renomear um NPC, criatura, entidade,
                mapa ou arquivo atualiza o texto do link automaticamente.
              </p>

              <div className="chips-categoria" role="group" aria-label="Tipo de link">
                <button type="button" aria-pressed={tipoLink === 'texto'} onClick={() => trocarTipoLink('texto')}>
                  📄 Texto
                </button>
                <button type="button" aria-pressed={tipoLink === 'imagem'} onClick={() => trocarTipoLink('imagem')}>
                  🖼️ Imagem
                </button>
                <button type="button" aria-pressed={tipoLink === 'mapa'} onClick={() => trocarTipoLink('mapa')}>
                  🗺️ Mapa
                </button>
                {podeMestre && (
                  <button type="button" aria-pressed={tipoLink === 'npc'} onClick={() => trocarTipoLink('npc')}>
                    🧙 NPC
                  </button>
                )}
                <button type="button" aria-pressed={tipoLink === 'criatura'} onClick={() => trocarTipoLink('criatura')}>
                  🐉 Criatura
                </button>
                <button type="button" aria-pressed={tipoLink === 'entidade'} onClick={() => trocarTipoLink('entidade')}>
                  🗂️ Entidade
                </button>
                <button type="button" aria-pressed={tipoLink === 'externo'} onClick={() => trocarTipoLink('externo')}>
                  🌐 Externo
                </button>
              </div>

              <div className="painel-link-destino">
                {tipoLink === 'texto' || tipoLink === 'imagem' ? (
                  <label className="campo">
                    <span>{tipoLink === 'texto' ? 'Texto da aventura' : 'Imagem da aventura'}</span>
                    <select value={alvoLink} onChange={(evento) => escolherAlvo(evento.target.value)}>
                      <option value="">Escolha o destino…</option>
                      {(tipoLink === 'texto' ? itensTextos : itensImagens).map((item) => (
                        <option key={item.id} value={item.id}>{item.title}</option>
                      ))}
                    </select>
                  </label>
                ) : tipoLink === 'mapa' ? (
                  <label className="campo">
                    <span>Mapa da aventura</span>
                    <select value={alvoLink} onChange={(evento) => escolherAlvo(evento.target.value)}>
                      <option value="">Escolha o destino…</option>
                      {catalogo.maps.map((mapa) => (
                        <option key={mapa.id} value={mapa.id}>{mapa.name}</option>
                      ))}
                    </select>
                  </label>
                ) : tipoLink === 'npc' ? (
                  <label className="campo">
                    <span>NPC ou aliado</span>
                    <select value={alvoLink} onChange={(evento) => escolherAlvo(evento.target.value)}>
                      <option value="">Escolha o destino…</option>
                      {catalogo.npcs.map((npc) => (
                        <option key={npc.id} value={npc.id}>
                          {npc.name} · {rotulosTipoNpc[npc.kind] ?? 'NPC'}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : tipoLink === 'criatura' ? (
                  <label className="campo">
                    <span>Criatura do bestiário</span>
                    <select value={alvoLink} onChange={(evento) => escolherAlvo(evento.target.value)}>
                      <option value="">Escolha o destino…</option>
                      {gruposCriaturas.map(([categoria, criaturas]) => (
                        <optgroup key={categoria} label={categoria}>
                          {criaturas.map((criatura) => (
                            <option key={criatura.id} value={criatura.id}>{criatura.name}</option>
                          ))}
                        </optgroup>
                      ))}
                    </select>
                  </label>
                ) : tipoLink === 'entidade' ? (
                  <label className="campo">
                    <span>Entidade da aventura</span>
                    <select value={alvoLink} onChange={(evento) => escolherAlvo(evento.target.value)}>
                      <option value="">Escolha o destino…</option>
                      {gruposEntidades.map(([categoria, entidades]) => (
                        <optgroup key={categoria} label={categoria}>
                          {entidades.map((entidade) => (
                            <option key={entidade.id} value={entidade.id}>{entidade.name}</option>
                          ))}
                        </optgroup>
                      ))}
                    </select>
                  </label>
                ) : (
                  <label className="campo">
                    <span>Endereço do link</span>
                    <input
                      value={urlExterna}
                      onChange={(evento) => setUrlExterna(evento.target.value)}
                      placeholder="https://… ou /dnd/…"
                      inputMode="url"
                    />
                  </label>
                )}

                <div className="acoes-formulario">
                  <button
                    type="button"
                    className="botao-dnd"
                    onClick={inserirLink}
                    disabled={tipoLink === 'externo' ? !urlExterna.trim() : !alvoLink}
                  >
                    Inserir link
                  </button>
                  <button
                    type="button"
                    className="botao-dnd-secundario"
                    onClick={removerLink}
                    disabled={!hrefAtual}
                  >
                    Remover link
                  </button>
                  <button
                    type="button"
                    className="botao-dnd-secundario"
                    onClick={() => setMostrarLink(false)}
                  >
                    Cancelar
                  </button>
                </div>
              </div>

              {erroLink && <p className="aviso erro" role="alert">{erroLink}</p>}

              {tipoLink !== 'externo' && (
                <div className="painel-substituir-link">
                  <label className="campo">
                    <span>Substituir no texto todo</span>
                    <input
                      value={termoSubstituir}
                      onChange={(evento) => {
                        setTermoSubstituir(evento.target.value);
                        setMensagemSubstituir('');
                      }}
                      placeholder="Texto a procurar, ex.: Kutur"
                      maxLength={120}
                    />
                  </label>
                  <button
                    type="button"
                    className="botao-dnd-secundario"
                    onClick={substituirTodos}
                    disabled={semEditor || !alvoLink || !termoSubstituir.trim()}
                    title="Troca todas as ocorrências do termo por links para o destino escolhido"
                  >
                    Substituir todas por link
                  </button>
                </div>
              )}
              {mensagemSubstituir && (
                <p className="dica-link" role="status">{mensagemSubstituir}</p>
              )}

              {tipoLink === 'texto' && itensTextos.length === 0 && (
                <p className="dica-link">Nenhum outro texto nesta aventura.</p>
              )}
              {tipoLink === 'imagem' && itensImagens.length === 0 && (
                <p className="dica-link">Nenhuma imagem nesta aventura.</p>
              )}
              {tipoLink === 'mapa' && catalogo.maps.length === 0 && (
                <p className="dica-link">
                  Nenhum mapa nesta aventura.{' '}
                  <Link href={`/dnd/aventuras/${aventuraId}/mapas`}>Abrir mapas da aventura</Link>.
                </p>
              )}
              {tipoLink === 'npc' && catalogo.npcs.length === 0 && (
                <p className="dica-link">
                  Nenhum NPC na biblioteca ainda. <Link href="/dnd/npcs">Criar NPC ou aliado</Link>.
                </p>
              )}
              {tipoLink === 'entidade' && catalogo.entities.length === 0 && (
                <p className="dica-link">
                  Nenhuma entidade no catálogo.{' '}
                  <Link href={`/dnd/aventuras/${aventuraId}/entidades`}>Abrir catálogo de entidades</Link>.
                </p>
              )}
            </div>
          )}

          <EditorContent editor={editor} />
        </div>
      )}

      <p className="dica-editor">
        No modo Markdown, o texto é convertido para o formato da aventura ao salvar. Ao salvar, nomes de NPCs,
        criaturas, mapas e entidades citados no texto viram links automáticos. Alterne para “Editor rico” para ver
        a prévia formatada.
      </p>

      <div className="acoes-formulario">
        <button type="submit" className="botao-dnd" disabled={pendente || !titulo.trim()}>
          {pendente ? 'Salvando…' : 'Salvar arquivo'}
        </button>
        <Link href={`/dnd/aventuras/${aventuraId}`} className="botao-dnd-secundario">Voltar</Link>
        <a
          href={`/api/aventuras/${aventuraId}/itens/${itemId}/download?formato=html`}
          className="botao-dnd-secundario"
          download
        >
          Baixar HTML
        </a>
        <a
          href={`/api/aventuras/${aventuraId}/itens/${itemId}/download?formato=md`}
          className="botao-dnd-secundario"
          download
        >
          Baixar Markdown
        </a>
        <p className={`aviso ${estado.situacao}`} aria-live="polite">{estado.mensagem}</p>
      </div>
    </form>
  );
}
