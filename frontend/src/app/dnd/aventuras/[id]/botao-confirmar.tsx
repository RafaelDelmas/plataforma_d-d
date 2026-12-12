'use client';

import type { ReactNode } from 'react';

export function BotaoConfirmar({
  mensagem,
  className,
  disabled,
  children,
}: {
  mensagem: string;
  className?: string;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="submit"
      className={className}
      disabled={disabled}
      onClick={(evento) => {
        if (!window.confirm(mensagem)) evento.preventDefault();
      }}
    >
      {children}
    </button>
  );
}
