import type { ReactNode } from 'react';
import { requisitarApi } from '../../infraestrutura/api';
import { exigirUsuario, obterTokenSessao } from '../../infraestrutura/sessao';
import { NavegacaoDnd } from './navegacao-dnd';
import { TrilhoMestre } from './trilho-mestre';
import { ProvedorTempoReal } from './tempo-real/provedor-tempo-real';
import './estilos-dnd.css';

export default async function LayoutDnd({ children }: { children: ReactNode }) {
  const usuario = await exigirUsuario();

  let convitesPendentes = 0;
  try {
    const resposta = await requisitarApi('/invites/me', undefined, await obterTokenSessao());
    if (resposta.ok) convitesPendentes = (await resposta.json()).length;
  } catch {
    // Sem convites carregados, a navbar apenas fica sem o selo.
  }

  const urlTempoReal = process.env.SOCKET_URL
    ?? process.env.NEXT_PUBLIC_SOCKET_URL
    ?? undefined;

  return (
    <div className="area-dnd">
      <ProvedorTempoReal url={urlTempoReal}>
        <NavegacaoDnd usuario={usuario} convitesPendentes={convitesPendentes} />
        <div className="corpo-dnd">
          <TrilhoMestre admin={usuario.role === 'admin' || usuario.isMaster} />
          <div className="conteudo-dnd">{children}</div>
        </div>
        <footer className="rodape-dnd">
          <div className="rodape-dnd-interno">
            <span>Plataforma Jogos</span>
            <span>Área de jogo D&D</span>
          </div>
        </footer>
      </ProvedorTempoReal>
    </div>
  );
}
