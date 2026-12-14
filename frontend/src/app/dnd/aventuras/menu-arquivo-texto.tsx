'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { moverItemTexto } from './acoes-aventuras';

type Props = {
  aventuraId: string;
  itemId: string;
  titulo: string;
  folderId: string | null;
  pastas: { id: string; name: string }[];
};

/**
 * Menu de três pontos do arquivo de texto. Abre um modal com a ação de mover
 * o arquivo entre as pastas da aventura, sem ocupar espaço no card.
 */
export function MenuArquivoTexto({ aventuraId, itemId, titulo, folderId, pastas }: Props) {
  const [aberto, setAberto] = useState(false);

  useEffect(() => {
    if (!aberto) return;
    const overflowAnterior = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const aoTecla = (evento: KeyboardEvent) => {
      if (evento.key === 'Escape') setAberto(false);
    };
    window.addEventListener('keydown', aoTecla);
    return () => {
      document.body.style.overflow = overflowAnterior;
      window.removeEventListener('keydown', aoTecla);
    };
  }, [aberto]);

  return (
    <>
      <button
        type="button"
        className="menu-arquivo-botao"
        aria-label={`Opções do arquivo ${titulo}`}
        aria-haspopup="dialog"
        aria-expanded={aberto}
        title="Opções do arquivo"
        onClick={() => setAberto(true)}
      >
        <span aria-hidden="true">⋯</span>
      </button>

      {aberto && typeof document !== 'undefined' && createPortal(
        <div
          className="modal-arquivo-fundo"
          role="presentation"
          onClick={(evento) => {
            if (evento.target === evento.currentTarget) setAberto(false);
          }}
        >
          <div
            className="modal-arquivo"
            role="dialog"
            aria-modal="true"
            aria-labelledby={`titulo-opcoes-arquivo-${itemId}`}
          >
            <header className="modal-arquivo-topo">
              <div>
                <p className="rotulo-dnd">Arquivo de texto</p>
                <h2 id={`titulo-opcoes-arquivo-${itemId}`}>{titulo}</h2>
              </div>
              <button
                type="button"
                className="modal-arquivo-fechar"
                aria-label="Fechar"
                onClick={() => setAberto(false)}
              >
                ×
              </button>
            </header>

            <form action={moverItemTexto} className="modal-arquivo-form">
              <input type="hidden" name="aventuraId" value={aventuraId} />
              <input type="hidden" name="itemId" value={itemId} />

              <fieldset className="modal-arquivo-pastas">
                <legend>Mover para</legend>
                <label className={folderId === null ? 'atual' : undefined}>
                  <input type="radio" name="folderId" value="" defaultChecked={folderId === null} />
                  <span>Sem pasta</span>
                </label>
                {pastas.map((pasta) => (
                  <label key={pasta.id} className={folderId === pasta.id ? 'atual' : undefined}>
                    <input
                      type="radio"
                      name="folderId"
                      value={pasta.id}
                      defaultChecked={folderId === pasta.id}
                    />
                    <span>{pasta.name}</span>
                  </label>
                ))}
              </fieldset>

              <div className="modal-arquivo-acoes">
                <button type="submit" className="botao-dnd">Mover arquivo</button>
                <Link
                  href={`/dnd/aventuras/${aventuraId}/itens/${itemId}?visualizar=1`}
                  className="botao-dnd-secundario"
                  target="_blank"
                  rel="noreferrer"
                >
                  Abrir arquivo ↗
                </Link>
                <button type="button" className="botao-dnd-secundario" onClick={() => setAberto(false)}>
                  Cancelar
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
