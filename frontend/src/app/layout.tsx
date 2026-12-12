import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './estilos-globais.css';

export const metadata: Metadata = {
  title: 'Plataforma Jogos',
  description: 'Plataforma de jogos com autenticação e área de D&D.',
};

export default function LayoutRaiz({ children: conteudo }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>{conteudo}</body>
    </html>
  );
}
