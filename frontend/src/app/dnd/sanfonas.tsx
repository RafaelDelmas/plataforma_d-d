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
  /** Modo controlado: ids abertos. Sem esta prop, o componente guarda o estado sozinho. */
  abertas?: string[];
  aoMudarAbertas?: (abertas: string[]) => void;
};

type EstadoSanfonas = {
  abertas: string[];
  aoMudarAbertas?: (abertas: string[]) => void;
  controlado: boolean;
};

/**
 * Sanfonas de conteúdo: cada seção abre e fecha pelo cabeçalho com seta.
 * Âncoras internas (ex.: #notas, #poderes) abrem a sanfona correspondente
 * e rolam até o conteúdo; a impressão libera todas as seções.
 *
 * Pode ser usada de forma controlada (`abertas` + `aoMudarAbertas`) para que
 * a página abra uma seção por código, como o formulário de edição.
 */
export function Sanfonas({ secoes, abertas: abertasControladas, aoMudarAbertas }: Props) {
  const [abertasLocais, setAbertasLocais] = useState<string[]>([]);
  const abertas = abertasControladas ?? abertasLocais;
  const secoesAtuais = useRef(secoes);
  /** Guarda o estado mais recente para o efeito de âncora (montado uma única vez). */
  const estadoRef = useRef<EstadoSanfonas>({
    abertas,
    aoMudarAbertas,
    controlado: abertasControladas !== undefined,
  });

  useEffect(() => {
    secoesAtuais.current = secoes;
    estadoRef.current = {
      abertas,
      aoMudarAbertas,
      controlado: abertasControladas !== undefined,
    };
  });

  /** Abre/fecha a partir do estado atual do componente (usado nos cliques). */
  function definirAbas(calcular: (anteriores: string[]) => string[]) {
    const novas = calcular(abertas);
    if (abertasControladas === undefined) setAbertasLocais(novas);
    aoMudarAbertas?.(novas);
  }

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

      const estado = estadoRef.current;
      const novas = estado.abertas.includes(abrirId) ? estado.abertas : [...estado.abertas, abrirId];
      estadoRef.current = { ...estado, abertas: novas };
      if (!estado.controlado) setAbertasLocais(novas);
      estado.aoMudarAbertas?.(novas);

      window.setTimeout(() => {
        const destino = document.getElementById(hash) ?? document.getElementById(`sanfona-${abrirId}`);
        destino?.scrollIntoView({ block: 'start' });
      }, 80);
    }

    function aoClicarAncora(evento: MouseEvent) {
      if (evento.defaultPrevented) return;
      const link = (evento.target as Element | null)?.closest?.('a[href^="#"]');
      if (!link) return;
      const href = link.getAttribute('href');
      if (!href || href === '#') return;
      // Links para o mesmo hash não disparam `hashchange`: reaplica manualmente.
      if (window.location.hash === href) window.setTimeout(aplicarHash, 0);
    }

    const inicializacao = window.setTimeout(aplicarHash, 0);
    window.addEventListener('hashchange', aplicarHash);
    document.addEventListener('click', aoClicarAncora);
    return () => {
      window.clearTimeout(inicializacao);
      window.removeEventListener('hashchange', aplicarHash);
      document.removeEventListener('click', aoClicarAncora);
    };
  }, []);

  const todasAbertas = secoes.length > 0 && secoes.every((secao) => abertas.includes(secao.id));
  const algumaAberta = secoes.some((secao) => abertas.includes(secao.id));

  function alternar(id: string) {
    definirAbas((atuais) => (
      atuais.includes(id) ? atuais.filter((outra) => outra !== id) : [...atuais, id]
    ));
  }

  return (
    <div className="sanfonas-ficha">
      {secoes.length > 1 && (
        <div className="sanfonas-controle">
          <button
            type="button"
            className="sanfonas-alternar"
            onClick={() => definirAbas(() => secoes.map((secao) => secao.id))}
            disabled={todasAbertas}
          >
            Abrir tudo
          </button>
          <button
            type="button"
            className="sanfonas-alternar"
            onClick={() => definirAbas(() => [])}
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
