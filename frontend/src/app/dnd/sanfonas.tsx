'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';

export type SecaoSanfona = {
  id: string;
  rotulo: string;
  icone?: ReactNode;
  /** Resumo curto exibido sempre, com a sanfona fechada. */
  resumo?: string;
  conteudo: ReactNode;
};

type Props = {
  secoes: SecaoSanfona[];
};

/**
 * Sanfonas de conteúdo: cada seção abre e fecha pelo cabeçalho com seta.
 * Âncoras internas (ex.: #notas, #poderes) abrem a sanfona correspondente
 * e rolam até o conteúdo; a impressão libera todas as seções.
 */
export function Sanfonas({ secoes }: Props) {
  const [abertas, setAbertas] = useState<string[]>([]);
  const container = useRef<HTMLDivElement>(null);
  const secoesAtuais = useRef(secoes);

  useEffect(() => {
    secoesAtuais.current = secoes;
  }, [secoes]);

  useEffect(() => {
    function aplicarHash() {
      const lista = secoesAtuais.current;
      const hash = decodeURIComponent(window.location.hash.replace(/^#/, ''));
      if (!hash) return;

      const alvo = document.getElementById(hash);
      const secao = alvo?.closest<HTMLElement>('[data-sanfona-id]');
      const secaoId = secao?.dataset.sanfonaId;
      const idDireto = lista.some((item) => item.id === hash) ? hash : null;
      const abrirId = secaoId ?? idDireto;
      if (!abrirId || !lista.some((item) => item.id === abrirId)) return;

      setAbertas((atuais) => (atuais.includes(abrirId) ? atuais : [...atuais, abrirId]));
      window.setTimeout(() => {
        if (idDireto === abrirId) container.current?.scrollIntoView({ block: 'start' });
        else document.getElementById(hash)?.scrollIntoView({ block: 'start' });
      }, 0);
    }

    const inicializacao = window.setTimeout(aplicarHash, 0);
    window.addEventListener('hashchange', aplicarHash);
    return () => {
      window.clearTimeout(inicializacao);
      window.removeEventListener('hashchange', aplicarHash);
    };
  }, []);

  const todasAbertas = secoes.length > 0 && secoes.every((secao) => abertas.includes(secao.id));
  const algumaAberta = secoes.some((secao) => abertas.includes(secao.id));

  function alternar(id: string) {
    setAbertas((atuais) => (
      atuais.includes(id) ? atuais.filter((outra) => outra !== id) : [...atuais, id]
    ));
  }

  return (
    <div className="sanfonas-ficha" ref={container}>
      {secoes.length > 1 && (
        <div className="sanfonas-controle">
          <button
            type="button"
            className="sanfonas-alternar"
            onClick={() => setAbertas(secoes.map((secao) => secao.id))}
            disabled={todasAbertas}
          >
            Abrir tudo
          </button>
          <button
            type="button"
            className="sanfonas-alternar"
            onClick={() => setAbertas([])}
            disabled={!algumaAberta}
          >
            Fechar tudo
          </button>
        </div>
      )}

      {secoes.map((secao) => {
        const aberta = abertas.includes(secao.id);
        return (
          <section
            key={secao.id}
            id={`sanfona-${secao.id}`}
            data-sanfona-id={secao.id}
            className={`sanfona-ficha${aberta ? ' aberta' : ''}`}
          >
            <h2 className="sanfona-titulo">
              <button
                type="button"
                className="sanfona-cabecalho"
                aria-expanded={aberta}
                aria-controls={`sanfona-conteudo-${secao.id}`}
                onClick={() => alternar(secao.id)}
              >
                {secao.icone && <span className="sanfona-icone" aria-hidden="true">{secao.icone}</span>}
                <span className="sanfona-rotulo">
                  <strong>{secao.rotulo}</strong>
                  {secao.resumo && <small>{secao.resumo}</small>}
                </span>
                <span className="sanfona-seta" aria-hidden="true" />
              </button>
            </h2>
            <div
              id={`sanfona-conteudo-${secao.id}`}
              className="sanfona-conteudo"
              hidden={!aberta}
            >
              {secao.conteudo}
            </div>
          </section>
        );
      })}
    </div>
  );
}
