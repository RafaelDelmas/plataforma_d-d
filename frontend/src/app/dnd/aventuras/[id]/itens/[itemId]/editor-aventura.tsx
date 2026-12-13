'use client';

import Link from 'next/link';
import { useActionState, useRef, useState, type ReactNode } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { salvarItemTexto, type EstadoAventura } from '../../../acoes-aventuras';
import { htmlParaMarkdown, markdownParaHtml } from '../../../markdown';

const estadoInicial: EstadoAventura = { situacao: 'inicial', mensagem: '' };

type ModoEditor = 'html' | 'markdown';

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
}: {
  aventuraId: string;
  itemId: string;
  tituloInicial: string;
  conteudoInicial: string;
}) {
  const [titulo, setTitulo] = useState(tituloInicial);
  const [html, setHtml] = useState(conteudoInicial);
  const [modo, setModo] = useState<ModoEditor>('html');
  const [markdown, setMarkdown] = useState('');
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
    const convertido = markdownParaHtml(markdown);
    setHtml(convertido);
    setModo('html');
    if (editor) editor.commands.setContent(convertido);
  }

  // O conteúdo enviado é sempre HTML: no modo Markdown ele é convertido na hora do envio.
  function prepararEnvio() {
    if (!campoConteudo.current) return;
    campoConteudo.current.value = modo === 'markdown' ? markdownParaHtml(markdown) : html;
  }

  function inserirLink() {
    if (!editor) return;
    const url = window.prompt('Endereço do link (https://…)');
    if (!url) return;
    editor.chain().focus().extendMarkRange('link').setLink({ href: url }).run();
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
      </div>

      {modo === 'markdown' ? (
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
            <BotaoEditor rotulo="Link" titulo="Inserir link" ativo={editor?.isActive('link')} desabilitado={semEditor} onClick={inserirLink} />
            <span className="divisor-editor" aria-hidden="true" />
            <BotaoEditor rotulo="↶" titulo="Desfazer" desabilitado={semEditor || !editor?.can().undo()} onClick={() => editor?.chain().focus().undo().run()} />
            <BotaoEditor rotulo="↷" titulo="Refazer" desabilitado={semEditor || !editor?.can().redo()} onClick={() => editor?.chain().focus().redo().run()} />
          </div>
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
        <p className={`aviso ${estado.situacao}`} aria-live="polite">{estado.mensagem}</p>
      </div>
    </form>
  );
}
