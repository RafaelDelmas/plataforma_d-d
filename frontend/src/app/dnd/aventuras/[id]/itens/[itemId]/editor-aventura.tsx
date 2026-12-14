'use client';

import Link from 'next/link';
import { useActionState, useRef, useState, type ReactNode } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { salvarItemTexto, type EstadoAventura } from '../../../acoes-aventuras';
import { htmlParaMarkdown, markdownParaHtml } from '../../../markdown';
import type { TipoItemAventura } from '../../../../dados-aventuras';

const estadoInicial: EstadoAventura = { situacao: 'inicial', mensagem: '' };

type ModoEditor = 'html' | 'markdown' | 'visualizar';

export type AlvoLinkAventura = {
  id: string;
  title: string;
  type: TipoItemAventura;
};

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
  alvos,
  modoInicial = 'html',
}: {
  aventuraId: string;
  itemId: string;
  tituloInicial: string;
  conteudoInicial: string;
  alvos: AlvoLinkAventura[];
  modoInicial?: ModoEditor;
}) {
  const [titulo, setTitulo] = useState(tituloInicial);
  const [html, setHtml] = useState(conteudoInicial);
  const [modo, setModo] = useState<ModoEditor>(modoInicial);
  const [markdown, setMarkdown] = useState('');
  const [mostrarLink, setMostrarLink] = useState(false);
  const [alvoSelecionado, setAlvoSelecionado] = useState('');
  const campoConteudo = useRef<HTMLInputElement>(null);
  const [estado, enviar, pendente] = useActionState<EstadoAventura, FormData>(salvarItemTexto, estadoInicial);

  const editor = useEditor({
    extensions: [StarterKit],
    content: conteudoInicial,
    immediatelyRender: false,
    editorProps: {
      attributes: {
        class: 'conteudo-editor',
        'aria-label': 'Conteúdo do arquivo',
      },
    },
    onUpdate: ({ editor: atual }) => setHtml(atual.getHTML()),
  });

  const semEditor = !editor;

  function trocarParaMarkdown() {
    if (modo === 'markdown') return;
    setMarkdown(htmlParaMarkdown(html));
    setModo('markdown');
  }

  function trocarParaRico() {
    if (modo === 'html') return;
    const convertido = modo === 'markdown' ? markdownParaHtml(markdown) : html;
    setHtml(convertido);
    setModo('html');
    if (editor) editor.commands.setContent(convertido);
  }

  function trocarParaVisualizacao() {
    if (modo === 'visualizar') return;
    if (modo === 'markdown') setHtml(markdownParaHtml(markdown));
    setModo('visualizar');
    setMostrarLink(false);
  }

  // O conteúdo enviado é sempre HTML: no modo Markdown ele é convertido na hora do envio.
  function prepararEnvio() {
    if (!campoConteudo.current) return;
    campoConteudo.current.value = modo === 'markdown' ? markdownParaHtml(markdown) : html;
  }

  function inserirLinkInterno() {
    if (!editor || !alvoSelecionado) return;
    const alvo = alvos.find((item) => item.id === alvoSelecionado);
    if (!alvo) return;
    const href = alvo.type === 'text'
      ? `/dnd/aventuras/${aventuraId}/itens/${alvo.id}?visualizar=1`
      : `/api/aventuras/${aventuraId}/itens/${alvo.id}/imagem`;
    editor.chain().focus().extendMarkRange('link').setLink({ href }).run();
    setMostrarLink(false);
    setAlvoSelecionado('');
  }

  function inserirLinkExterno() {
    if (!editor) return;
    const url = window.prompt('Endereço do link (https://…)');
    if (!url) return;
    if (!/^(https?:\/\/|mailto:|\/)/i.test(url.trim())) {
      window.alert('Use um endereço http(s), mailto ou um caminho interno começando com /.');
      return;
    }
    editor.chain().focus().extendMarkRange('link').setLink({ href: url.trim() }).run();
    setMostrarLink(false);
  }

  function removerLink() {
    if (!editor) return;
    editor.chain().focus().extendMarkRange('link').unsetLink().run();
    setMostrarLink(false);
  }

  return (
    <form action={enviar} className="formulario-editor" onSubmit={prepararEnvio}>
      <input type="hidden" name="aventuraId" value={aventuraId} />
      <input type="hidden" name="itemId" value={itemId} />
      <input ref={campoConteudo} type="hidden" name="content" defaultValue={conteudoInicial} />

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
            <BotaoEditor rotulo="Link" titulo="Inserir link para texto, imagem ou site" ativo={editor?.isActive('link') || mostrarLink} desabilitado={semEditor} onClick={() => setMostrarLink((aberto) => !aberto)} />
            <span className="divisor-editor" aria-hidden="true" />
            <BotaoEditor rotulo="↶" titulo="Desfazer" desabilitado={semEditor || !editor?.can().undo()} onClick={() => editor?.chain().focus().undo().run()} />
            <BotaoEditor rotulo="↷" titulo="Refazer" desabilitado={semEditor || !editor?.can().redo()} onClick={() => editor?.chain().focus().redo().run()} />
          </div>

          {mostrarLink && (
            <div className="painel-link-editor">
              <label className="campo">
                <span>Texto ou imagem desta aventura</span>
                <select
                  value={alvoSelecionado}
                  onChange={(evento) => setAlvoSelecionado(evento.target.value)}
                >
                  <option value="">Escolha o destino…</option>
                  {alvos.filter((alvo) => alvo.id !== itemId).map((alvo) => (
                    <option key={alvo.id} value={alvo.id}>
                      {alvo.type === 'text' ? '📄' : '🖼️'} {alvo.title}
                    </option>
                  ))}
                </select>
              </label>
              <div className="acoes-formulario">
                <button
                  type="button"
                  className="botao-dnd"
                  disabled={!alvoSelecionado}
                  onClick={inserirLinkInterno}
                >
                  Inserir link interno
                </button>
                <button type="button" className="botao-dnd-secundario" onClick={inserirLinkExterno}>
                  Link externo…
                </button>
                <button type="button" className="botao-dnd-secundario" onClick={removerLink}>
                  Remover link
                </button>
              </div>
            </div>
          )}

          <EditorContent editor={editor} />
        </div>
      )}

      <p className="dica-editor">
        No modo Markdown, o texto é convertido para o formato da aventura ao salvar. Alterne para “Editor rico” para ver a prévia formatada.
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
