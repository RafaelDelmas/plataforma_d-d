'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import type { Usuario } from '../../infraestrutura/sessao';
import { DadoRapido } from './dado-rapido';
import { FormularioSair } from '../formulario-sair';
import { MarcaDado } from '../marca-dado';

type LinkNav = {
  href: string;
  rotulo: string;
  exato: boolean;
  admin?: boolean;
  selo?: boolean;
};

const linksJogador: LinkNav[] = [
  { href: '/dnd', rotulo: 'Home', exato: true },
  { href: '/dnd/sessoes', rotulo: 'Sessões', exato: false },
  { href: '/dnd/minha-ficha', rotulo: 'Minha Ficha', exato: false },
  { href: '/dnd/bestiario', rotulo: 'Bestiário', exato: false },
  { href: '/dnd/convites', rotulo: 'Convites', exato: false, selo: true },
];

const linksMestre: LinkNav[] = [
  { href: '/dnd/aventuras', rotulo: 'Aventuras', exato: false },
  { href: '/dnd/npcs', rotulo: 'NPCs e aliados', exato: false },
  { href: '/dnd/mapas', rotulo: 'Mapas', exato: false },
  { href: '/dnd/fichas', rotulo: 'Fichas da mesa', exato: false, admin: true },
  { href: '/dnd/pericias', rotulo: 'Perícias', exato: false, admin: true },
];

function iniciais(nome: string) {
  return nome
    .trim()
    .split(/\s+/)
    .map((parte) => parte[0] ?? '')
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

function IconeHome() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /><polyline points="9 22 9 12 15 12 15 22" />
    </svg>
  );
}

function IconeSessoes() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" />
      <path d="M23 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  );
}

function IconeFicha() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" /><line x1="16" y1="13" x2="8" y2="13" /><line x1="16" y1="17" x2="8" y2="17" />
    </svg>
  );
}

function IconeConvites() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" />
    </svg>
  );
}

function IconeMais() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="4" y="4" width="6" height="6" rx="1.2" /><rect x="14" y="4" width="6" height="6" rx="1.2" />
      <rect x="4" y="14" width="6" height="6" rx="1.2" /><rect x="14" y="14" width="6" height="6" rx="1.2" />
    </svg>
  );
}

export function NavegacaoDnd({ usuario, convitesPendentes = 0 }: { usuario: Usuario; convitesPendentes?: number }) {
  const caminho = usePathname();
  const [menuMestre, setMenuMestre] = useState(false);
  const [maisAberto, setMaisAberto] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const podeMestre = usuario.role === 'admin' || usuario.isMaster;
  const mestreAtivo = ['/dnd/aventuras', '/dnd/npcs', '/dnd/mapas', '/dnd/fichas', '/dnd/pericias'].some(
    (base) => caminho === base || caminho.startsWith(`${base}/`),
  );

  useEffect(() => {
    setMenuMestre(false);
    setMaisAberto(false);
  }, [caminho]);

  useEffect(() => {
    if (!menuMestre) return;
    const aoClicarFora = (evento: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(evento.target as Node)) {
        setMenuMestre(false);
      }
    };
    document.addEventListener('pointerdown', aoClicarFora);
    return () => document.removeEventListener('pointerdown', aoClicarFora);
  }, [menuMestre]);

  const ehAtivo = (link: LinkNav) => (link.exato ? caminho === link.href : caminho.startsWith(link.href));

  return (
    <>
      <header className="navbar-dnd">
        <div className="navbar-dnd-interno">
          <Link href="/dnd" className="marca-dnd">
            <MarcaDado />
            <span className="marca-dnd-texto">
              D&amp;D
              <small>Mesa de jogo</small>
            </span>
          </Link>

          <nav className="links-dnd" aria-label="Navegação do D&D">
            {linksJogador.map((link) => (
              <Link key={link.href} href={link.href} aria-current={ehAtivo(link) ? 'page' : undefined}>
                {link.rotulo}
                {link.selo && convitesPendentes > 0 && (
                  <span className="selo-convites" aria-label={`${convitesPendentes} convites pendentes`}>
                    {convitesPendentes}
                  </span>
                )}
              </Link>
            ))}

            {podeMestre && (
              <div className="menu-mestre" ref={menuRef}>
                <button
                  type="button"
                  className={`menu-mestre-botao${mestreAtivo ? ' ativo' : ''}`}
                  aria-expanded={menuMestre}
                  aria-haspopup="menu"
                  onClick={() => setMenuMestre((aberto) => !aberto)}
                >
                  Mestre
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="m6 9 6 6 6-6" />
                  </svg>
                </button>
                {menuMestre && (
                  <div className="menu-mestre-painel" role="menu">
                    <p className="menu-mestre-rotulo">Mesa do mestre</p>
                    {linksMestre
                      .filter((link) => !link.admin || podeMestre)
                      .map((link) => (
                        <Link
                          key={link.href}
                          href={link.href}
                          role="menuitem"
                          aria-current={ehAtivo(link) ? 'page' : undefined}
                          onClick={() => setMenuMestre(false)}
                        >
                          {link.rotulo}
                          <span aria-hidden="true">→</span>
                        </Link>
                      ))}
                  </div>
                )}
              </div>
            )}
          </nav>

          <div className="usuario-dnd">
            <span className="avatar-dnd" aria-hidden="true">{iniciais(usuario.name)}</span>
            <span className="nome-dnd">{usuario.name}</span>
            <FormularioSair />
          </div>
        </div>
      </header>

      {/* Barra inferior — foco no jogador em celular */}
      <nav className="mobile-bottom-nav" aria-label="Navegação rápida mobile">
        <Link href="/dnd" className="mobile-nav-item" aria-current={caminho === '/dnd' ? 'page' : undefined}>
          <IconeHome />
          <span>Início</span>
        </Link>
        <Link href="/dnd/sessoes" className="mobile-nav-item" aria-current={caminho.startsWith('/dnd/sessoes') ? 'page' : undefined}>
          <IconeSessoes />
          <span>Sessões</span>
        </Link>
        <Link href="/dnd/minha-ficha" className="mobile-nav-item" aria-current={caminho.startsWith('/dnd/minha-ficha') ? 'page' : undefined}>
          <IconeFicha />
          <span>Ficha</span>
        </Link>
        <Link href="/dnd/convites" className="mobile-nav-item" aria-current={caminho.startsWith('/dnd/convites') ? 'page' : undefined}>
          <IconeConvites />
          <span>Convites</span>
          {convitesPendentes > 0 && <span className="mobile-nav-selo">{convitesPendentes}</span>}
        </Link>
        <button
          type="button"
          className="mobile-nav-item mobile-nav-mais"
          aria-expanded={maisAberto}
          onClick={() => setMaisAberto(true)}
        >
          <IconeMais />
          <span>Mais</span>
        </button>
      </nav>

      {maisAberto && (
        <>
          <div className="mobile-sheet-fundo" onClick={() => setMaisAberto(false)} aria-hidden="true" />
          <div className="mobile-sheet" role="dialog" aria-modal="true" aria-label="Mais seções">
            <div className="mobile-sheet-alca" aria-hidden="true" />
            <div className="mobile-sheet-cabecalho">
              <strong>Mais seções</strong>
              <button type="button" onClick={() => setMaisAberto(false)} aria-label="Fechar">×</button>
            </div>
            <div className="mobile-sheet-links">
              <Link href="/dnd/aventuras" onClick={() => setMaisAberto(false)}>
                <span>Aventuras</span><small>Textos, imagens e entidades</small>
              </Link>
              {podeMestre && (
                <Link href="/dnd/npcs" onClick={() => setMaisAberto(false)}>
                  <span>NPCs e aliados</span><small>Fichas reaproveitáveis do mestre</small>
                </Link>
              )}
              <Link href="/dnd/mapas" onClick={() => setMaisAberto(false)}>
                <span>Mapas</span><small>Quadro infinito e sprites</small>
              </Link>
              <Link href="/dnd/bestiario" onClick={() => setMaisAberto(false)}>
                <span>Bestiário</span><small>Criaturas e encontros</small>
              </Link>
              {podeMestre && (
                <Link href="/dnd/fichas" onClick={() => setMaisAberto(false)}>
                  <span>Fichas da mesa</span><small>Aprovar e editar jogadores</small>
                </Link>
              )}
              {podeMestre && (
                <Link href="/dnd/pericias" onClick={() => setMaisAberto(false)}>
                  <span>Perícias</span><small>Criar perícias da mesa</small>
                </Link>
              )}
            </div>
          </div>
        </>
      )}

      <DadoRapido />
    </>
  );
}
