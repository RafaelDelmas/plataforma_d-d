'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';

export type AbaFicha = {
  id: string;
  rotulo: string;
  icone?: ReactNode;
  /** Resumo curto exibido ao lado do rótulo (ex.: "3 poderes"). */
  resumo?: string;
  conteudo: ReactNode;
};

type Props = {
  abas: AbaFicha[];
  /** Aba aberta ao entrar na página; padrão é a primeira. */
  inicial?: string;
};

/**
 * Menus da ficha: mantém uma seção visível por vez e permite que qualquer
 * âncora da página (ex.: #poderes) abra automaticamente a aba correspondente.
 * Na impressão o CSS libera todos os painéis.
 */
export function AbasFicha({ abas, inicial }: Props) {
  const [ativa, setAtiva] = useState(inicial ?? abas[0]?.id ?? '');
  const container = useRef<HTMLDivElement>(null);
  const abasAtuais = useRef(abas);

  useEffect(() => {
    abasAtuais.current = abas;
  }, [abas]);

  useEffect(() => {
    function aplicarHash() {
      const lista = abasAtuais.current;
      const hash = decodeURIComponent(window.location.hash.replace(/^#/, ''));
      if (!hash) return;

      const abaDireta = lista.find((aba) => aba.id === hash);
      if (abaDireta) {
        setAtiva(abaDireta.id);
        window.setTimeout(() => {
          container.current?.scrollIntoView({ block: 'start' });
        }, 0);
        return;
      }

      const alvo = document.getElementById(hash);
      const painel = alvo?.closest<HTMLElement>('[data-aba-id]');
      const abaId = painel?.dataset.abaId;
      if (!abaId || !lista.some((aba) => aba.id === abaId)) return;

      setAtiva(abaId);
      // O elemento estava escondido quando o navegador tentou rolar.
      window.setTimeout(() => {
        document.getElementById(hash)?.scrollIntoView({ block: 'start' });
      }, 0);
    }

    const inicializacao = window.setTimeout(aplicarHash, 0);
    window.addEventListener('hashchange', aplicarHash);
    return () => {
      window.clearTimeout(inicializacao);
      window.removeEventListener('hashchange', aplicarHash);
    };
  }, []);

  function abrir(id: string, rolar = false) {
    setAtiva(id);
    window.history.replaceState(null, '', `#${id}`);
    if (rolar) {
      container.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  return (
    <div className="abas-ficha" ref={container}>
      <nav className="abas-ficha-nav" role="tablist" aria-label="Seções da ficha">
        {abas.map((aba) => {
          const selecionada = aba.id === ativa;
          return (
            <button
              key={aba.id}
              type="button"
              role="tab"
              id={`aba-${aba.id}`}
              aria-selected={selecionada}
              aria-controls={`aba-painel-${aba.id}`}
              className="aba-ficha-botao"
              onClick={() => abrir(aba.id, true)}
            >
              {aba.icone && <span className="aba-ficha-icone" aria-hidden="true">{aba.icone}</span>}
              <span className="aba-ficha-rotulo">{aba.rotulo}</span>
              {aba.resumo && <small>{aba.resumo}</small>}
            </button>
          );
        })}
      </nav>

      {abas.map((aba) => (
        <div
          key={aba.id}
          id={`aba-painel-${aba.id}`}
          data-aba-id={aba.id}
          role="tabpanel"
          aria-labelledby={`aba-${aba.id}`}
          hidden={aba.id !== ativa}
          className="aba-ficha-painel"
        >
          {aba.conteudo}
        </div>
      ))}
    </div>
  );
}
