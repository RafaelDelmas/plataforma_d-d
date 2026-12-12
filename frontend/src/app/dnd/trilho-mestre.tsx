'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';

function IconeLivro() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5z" />
      <path d="M4 5.5v16M20 19H6.5" /><path d="M8 7h8M8 11h6" />
    </svg>
  );
}

function IconeMapa() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2Z" /><path d="M9 4v14M15 6v14" />
    </svg>
  );
}

function IconePessoas() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="9" cy="8" r="3.2" /><path d="M3.5 20a5.5 5.5 0 0 1 11 0" />
      <path d="M16 5.6a3.2 3.2 0 0 1 0 6" /><path d="M17.6 14.6A5.5 5.5 0 0 1 20.5 20" />
    </svg>
  );
}

function IconeDado() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3.5 20 8v8l-8 4.5L4 16V8Z" /><path d="M4 8l8 4.5L20 8M12 12.5V21" />
    </svg>
  );
}

function IconeEstrela() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3.5 14.6 9l6 .9-4.3 4.2 1 6-5.3-2.8L6.7 20l1-6L3.4 9.9l6-.9Z" />
    </svg>
  );
}

type ItemTrilho = {
  href: string;
  rotulo: string;
  descricao: string;
  admin?: boolean;
  icone: ReactNode;
};

const grupos: { rotulo: string; itens: ItemTrilho[] }[] = [
  {
    rotulo: 'Mesas',
    itens: [
      { href: '/dnd/sessoes', rotulo: 'Sessões', descricao: 'Mesas e convites', icone: <IconePessoas /> },
      { href: '/dnd/fichas', rotulo: 'Fichas', descricao: 'Aprovar e editar', admin: true, icone: <IconeEstrela /> },
    ],
  },
  {
    rotulo: 'Criação',
    itens: [
      { href: '/dnd/aventuras', rotulo: 'Aventuras', descricao: 'Textos, imagens e entidades', icone: <IconeLivro /> },
      { href: '/dnd/npcs', rotulo: 'NPCs e aliados', descricao: 'Fichas reaproveitáveis', admin: true, icone: <IconePessoas /> },
      { href: '/dnd/mapas', rotulo: 'Mapas', descricao: 'Quadro infinito e sprites', icone: <IconeMapa /> },
    ],
  },
  {
    rotulo: 'Configuração',
    itens: [
      { href: '/dnd/pericias', rotulo: 'Perícias', descricao: 'Perícias personalizadas', admin: true, icone: <IconeDado /> },
    ],
  },
];

function mostrarTrilho(caminho: string) {
  if (caminho === '/dnd' || caminho === '/dnd/login') return false;
  if (caminho === '/dnd/aventuras') return true;
  if (caminho.startsWith('/dnd/aventuras/')) {
    const resto = caminho.slice('/dnd/aventuras/'.length).split('/').filter(Boolean);
    if (resto.length === 1) return true;
    if (resto.length === 2 && (resto[1] === 'entidades' || resto[1] === 'mapas')) return true;
    return false;
  }
  if (caminho === '/dnd/mapas') return true;
  if (caminho === '/dnd/npcs' || caminho.startsWith('/dnd/npcs/')) return true;
  if (caminho === '/dnd/pericias') return true;
  if (caminho === '/dnd/fichas' || caminho.startsWith('/dnd/fichas/')) return true;
  return false;
}

export function TrilhoMestre({ admin }: { admin: boolean }) {
  const caminho = usePathname();
  if (!mostrarTrilho(caminho)) return null;

  return (
    <aside className="trilho-mestre" aria-label="Área do mestre">
      <div className="trilho-mestre-cabecalho">
        <span className="trilho-mestre-simbolo" aria-hidden="true">✦</span>
        <div>
          <strong>Mesa do mestre</strong>
          <small>Ferramentas de criação</small>
        </div>
      </div>

      {grupos.map((grupo) => {
        const itens = grupo.itens.filter((item) => !item.admin || admin);
        if (itens.length === 0) return null;
        return (
          <div key={grupo.rotulo} className="trilho-mestre-grupo">
            <p className="trilho-mestre-rotulo">{grupo.rotulo}</p>
            {itens.map((item) => {
              const ativo = caminho === item.href || caminho.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`trilho-mestre-item${ativo ? ' ativo' : ''}`}
                  aria-current={ativo ? 'page' : undefined}
                >
                  <span className="trilho-mestre-icone">{item.icone}</span>
                  <span className="trilho-mestre-texto">
                    <strong>{item.rotulo}</strong>
                    <small>{item.descricao}</small>
                  </span>
                </Link>
              );
            })}
          </div>
        );
      })}

      <Link href="/dnd" className="trilho-mestre-voltar">
        ← Voltar à área do jogador
      </Link>
    </aside>
  );
}
