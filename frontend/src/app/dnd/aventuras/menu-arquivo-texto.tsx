'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { moverItemTexto } from './acoes-aventuras';

type Props = {
  aventuraId: string;
  itemId: string;
  titulo: string;
  folderId: string | null;
  pastas: { id: string; name: string }[];
};

function IconePasta({ aberta = false }: { aberta?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {aberta ? (
        <path d="M4 20h13.5a2 2 0 0 0 1.94-1.5L22 11H8.5a2 2 0 0 0-1.94 1.5L4 20zM4 20V6a2 2 0 0 1 2-2h3.6a2 2 0 0 1 1.6.8L13 7h5a2 2 0 0 1 2 2v2" />
      ) : (
        <path d="M3 7a2 2 0 0 1 2-2h3.6a2 2 0 0 1 1.6.8L12 8h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
      )}
    </svg>
  );
}

/**
 * Menu de três pontos do arquivo de texto. Abre um modal com a ação de mover
 * o arquivo entre as pastas da aventura, sem ocupar espaço no card.
 */
export function MenuArquivoTexto({ aventuraId, itemId, titulo, folderId, pastas }: Props) {
  const [aberto, setAberto] = useState(false);
  const [selecionada, setSelecionada] = useState<string | null>(folderId);
  const [enviando, setEnviando] = useState(false);
  const caixa = useRef<HTMLDivElement>(null);
  const gatilho = useRef<HTMLButtonElement>(null);

  function abrir() {
    setSelecionada(folderId);
    setEnviando(false);
    setAberto(true);
  }

  function fechar() {
    setAberto(false);
    gatilho.current?.focus();
  }

  useEffect(() => {
    if (!aberto) return;
    const overflowAnterior = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focoInicial = window.setTimeout(() => {
      const marcado = caixa.current?.querySelector<HTMLElement>('input:checked');
      (marcado ?? caixa.current)?.focus();
    }, 0);

    const aoTecla = (evento: KeyboardEvent) => {
      if (evento.key === 'Escape') {
        evento.preventDefault();
        setAberto(false);
        gatilho.current?.focus();
        return;
      }
      if (evento.key !== 'Tab' || !caixa.current) return;
      const focaveis = Array.from(
        caixa.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), a[href], input:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((elemento) => elemento.offsetParent !== null);
      if (focaveis.length === 0) return;
      const primeiro = focaveis[0];
      const ultimo = focaveis[focaveis.length - 1];
      if (evento.shiftKey && document.activeElement === primeiro) {
        evento.preventDefault();
        ultimo.focus();
      } else if (!evento.shiftKey && document.activeElement === ultimo) {
        evento.preventDefault();
        primeiro.focus();
      }
    };

    window.addEventListener('keydown', aoTecla);
    return () => {
      window.clearTimeout(focoInicial);
      document.body.style.overflow = overflowAnterior;
      window.removeEventListener('keydown', aoTecla);
    };
  }, [aberto]);

  const mesmaPasta = selecionada === folderId;
  const nomeDestino = selecionada === null
    ? 'Sem pasta'
    : pastas.find((pasta) => pasta.id === selecionada)?.name ?? 'Sem pasta';

  async function moverArquivo() {
    if (enviando || mesmaPasta) return;
    setEnviando(true);
    const dados = new FormData();
    dados.set('aventuraId', aventuraId);
    dados.set('itemId', itemId);
    dados.set('folderId', selecionada ?? '');
    try {
      await moverItemTexto(dados);
      setAberto(false);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <>
      <button
        ref={gatilho}
        type="button"
        className="menu-arquivo-botao"
        aria-label={`Opções do arquivo ${titulo}`}
        aria-haspopup="dialog"
        aria-expanded={aberto}
        title="Opções do arquivo"
        onClick={abrir}
      >
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <circle cx="5" cy="12" r="1.9" />
          <circle cx="12" cy="12" r="1.9" />
          <circle cx="19" cy="12" r="1.9" />
        </svg>
      </button>

      {aberto && typeof document !== 'undefined' && createPortal(
        <div
          className="modal-arquivo-fundo"
          role="presentation"
          onMouseDown={(evento) => {
            if (evento.target === evento.currentTarget) fechar();
          }}
        >
          <div
            ref={caixa}
            className="modal-arquivo"
            role="dialog"
            aria-modal="true"
            aria-labelledby={`titulo-opcoes-arquivo-${itemId}`}
            tabIndex={-1}
          >
            <header className="modal-arquivo-topo">
              <span className="modal-arquivo-icone" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                  <polyline points="14 2 14 8 20 8" />
                  <path d="M16 13H8M16 17H8M10 9H8" />
                </svg>
              </span>
              <div className="modal-arquivo-titulos">
                <p className="modal-arquivo-rotulo">Arquivo de texto</p>
                <h2 id={`titulo-opcoes-arquivo-${itemId}`}>{titulo}</h2>
                <p className="modal-arquivo-descricao">Escolha a pasta de destino deste arquivo.</p>
              </div>
              <button
                type="button"
                className="modal-arquivo-fechar"
                aria-label="Fechar"
                onClick={fechar}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            </header>

            <div className="modal-arquivo-pastas">
              <div className="modal-arquivo-pastas-topo">
                <span>Pasta de destino</span>
                <span className="modal-arquivo-contagem">
                  {pastas.length + 1} {pastas.length === 0 ? 'opção' : 'opções'}
                </span>
              </div>

              <div className="modal-arquivo-lista" role="radiogroup" aria-label="Pasta de destino">
                <label className={`modal-arquivo-opcao${selecionada === null ? ' selecionada' : ''}`}>
                  <input
                    type="radio"
                    name={`pasta-destino-${itemId}`}
                    value=""
                    checked={selecionada === null}
                    onChange={() => setSelecionada(null)}
                  />
                  <span className="modal-arquivo-pasta-icone" aria-hidden="true">
                    <IconePasta aberta={selecionada === null} />
                  </span>
                  <span className="modal-arquivo-pasta-texto">
                    <strong>Sem pasta</strong>
                    <small>Arquivos soltos na aventura</small>
                  </span>
                  {folderId === null && <span className="modal-arquivo-atual">Atual</span>}
                  <span className="modal-arquivo-marca" aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  </span>
                </label>

                {pastas.map((pasta) => {
                  const ativa = selecionada === pasta.id;
                  return (
                    <label key={pasta.id} className={`modal-arquivo-opcao${ativa ? ' selecionada' : ''}`}>
                      <input
                        type="radio"
                        name={`pasta-destino-${itemId}`}
                        value={pasta.id}
                        checked={ativa}
                        onChange={() => setSelecionada(pasta.id)}
                      />
                      <span className="modal-arquivo-pasta-icone" aria-hidden="true">
                        <IconePasta aberta={ativa} />
                      </span>
                      <span className="modal-arquivo-pasta-texto">
                        <strong>{pasta.name}</strong>
                      </span>
                      {folderId === pasta.id && <span className="modal-arquivo-atual">Atual</span>}
                      <span className="modal-arquivo-marca" aria-hidden="true">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                          <polyline points="20 6 9 17 4 12" />
                        </svg>
                      </span>
                    </label>
                  );
                })}
              </div>

              {pastas.length === 0 && (
                <p className="modal-arquivo-vazio">
                  Esta aventura ainda não tem pastas. Crie pastas na página da aventura para
                  organizar os textos.
                </p>
              )}
            </div>

            <footer className="modal-arquivo-acoes">
              <div className="modal-arquivo-links">
                <Link
                  href={`/dnd/aventuras/${aventuraId}/itens/${itemId}?visualizar=1`}
                  className="modal-arquivo-abrir"
                  target="_blank"
                  rel="noreferrer"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                    <path d="M15 3h6v6M10 14 21 3" />
                  </svg>
                  Abrir arquivo
                </Link>
                <a
                  href={`/api/aventuras/${aventuraId}/itens/${itemId}/download?formato=html`}
                  className="modal-arquivo-baixar"
                  download
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M12 3v12M7 10l5 5 5-5" />
                    <path d="M5 21h14" />
                  </svg>
                  HTML
                </a>
                <a
                  href={`/api/aventuras/${aventuraId}/itens/${itemId}/download?formato=md`}
                  className="modal-arquivo-baixar"
                  download
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M12 3v12M7 10l5 5 5-5" />
                    <path d="M5 21h14" />
                  </svg>
                  Markdown
                </a>
              </div>

              <div className="modal-arquivo-botoes">
                <button type="button" className="modal-arquivo-cancelar" onClick={fechar}>
                  Cancelar
                </button>
                <button
                  type="button"
                  className="modal-arquivo-mover"
                  onClick={moverArquivo}
                  disabled={enviando || mesmaPasta}
                  title={mesmaPasta ? 'O arquivo já está nesta pasta' : undefined}
                >
                  {enviando
                    ? 'Movendo…'
                    : mesmaPasta
                      ? 'Já está aqui'
                      : `Mover para ${nomeDestino}`}
                </button>
              </div>
            </footer>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
