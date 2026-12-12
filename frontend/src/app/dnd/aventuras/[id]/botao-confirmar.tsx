'use client';

import type { ReactNode } from 'react';

export function BotaoConfirmar({
  mensagem,
  className,
  children,
}: {
  mensagem: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <button
      type="submit"
      className={className}
      onClick={(evento) => {
        if (!window.confirm(mensagem)) evento.preventDefault();
      }}
    >
      {children}
    </button>
  );
}
