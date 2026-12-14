'use client';

import { createContext, useContext, type ReactNode } from 'react';

const ContextoUrlTempoReal = createContext<string | undefined>(undefined);

/**
 * Entrega ao navegador a URL pública do Socket.IO definida no servidor
 * (SOCKET_URL ou NEXT_PUBLIC_SOCKET_URL), sem precisar embutir a variável no build.
 */
export function ProvedorTempoReal({ url, children }: { url?: string; children: ReactNode }) {
  return <ContextoUrlTempoReal.Provider value={url}>{children}</ContextoUrlTempoReal.Provider>;
}

export function useUrlTempoReal() {
  return useContext(ContextoUrlTempoReal);
}
