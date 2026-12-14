'use client';

import type { MouseEvent } from 'react';

export type AtalhoFicha = {
  href: string;
  rotulo: string;
  /** Destaque visual (ex.: vida ao vivo durante a sessão). */
  destaque?: boolean;
  /** Quando definido, o atalho vira um botão que dispara este evento do window em vez de rolar. */
  evento?: string;
};

/**
 * Barra fixa de atalhos da ficha no celular. Os links apontam para âncoras
 * internas das sanfonas; repetir o mesmo hash dispara `hashchange` de novo
 * para a sanfona abrir e rolar até a seção mesmo que ela já estivesse fechada.
 */
export function AtalhosFicha({ atalhos }: { atalhos: AtalhoFicha[] }) {
  function aoClicar(evento: MouseEvent<HTMLAnchorElement>, href: string) {
    evento.preventDefault();
    const id = href.slice(1);
    if (window.location.hash !== href) {
      window.history.replaceState(null, '', href);
    }
    // Abre a sanfona que contém o destino (quando houver) e rola até o alvo.
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    window.setTimeout(() => {
      document.getElementById(id)?.scrollIntoView({ block: 'start' });
    }, 90);
  }

  return (
    <nav className="atalhos-sessao-mobile atalhos-ficha-mobile" aria-label="Ir para uma seção da ficha">
      {atalhos.map((atalho) => {
        const eventoAtalho = atalho.evento;
        if (eventoAtalho) {
          return (
            <button
              key={atalho.href}
              type="button"
              className={atalho.destaque ? 'atalho-ficha-destaque' : undefined}
              onClick={() => window.dispatchEvent(new CustomEvent(eventoAtalho))}
            >
              {atalho.rotulo}
            </button>
          );
        }
        return (
          <a
            key={atalho.href}
            href={atalho.href}
            className={atalho.destaque ? 'atalho-ficha-destaque' : undefined}
            onClick={(evento) => aoClicar(evento, atalho.href)}
          >
            {atalho.rotulo}
          </a>
        );
      })}
    </nav>
  );
}
