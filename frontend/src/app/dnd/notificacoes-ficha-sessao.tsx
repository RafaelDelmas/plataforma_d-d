'use client';

import { useEffect, useRef, useState } from 'react';
import {
  useSocketMesa,
  type CategoriaEdicaoFicha,
  type EventoFichaEditada,
} from './tempo-real/conexao';

type Notificacao = EventoFichaEditada & {
  id: string;
  expiraEm: number;
};

const DURACAO_NOTIFICACAO_MS = 20000;
const MAXIMO_NOTIFICACOES = 6;

const ICONES: Record<CategoriaEdicaoFicha, string> = {
  vida: '❤️',
  inventario: '🎒',
  moedas: '🪙',
  poder: '✨',
  anotacoes: '📝',
  ficha: '📜',
};

function formatarHora(iso: string) {
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) return '';
  return data.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

/**
 * Avisos no canto direito da sessão para o mestre: cada edição feita por um
 * jogador na própria ficha (vida, inventário, moedas, poderes, anotações ou
 * ficha completa) chega em tempo real com o resumo do que mudou.
 */
export function NotificacoesFichaSessao({ sessaoId }: { sessaoId: string }) {
  const socket = useSocketMesa();
  const [notificacoes, setNotificacoes] = useState<Notificacao[]>([]);
  const sequenciaRef = useRef(0);

  useEffect(() => {
    if (!socket) return;
    const aoEditarFicha = (evento: EventoFichaEditada) => {
      if (evento.sessaoId !== sessaoId) return;
      const agora = Date.now();
      setNotificacoes((atuais) => {
        // As anotações salvam sozinhas enquanto o jogador digita: agrupa em um único aviso.
        if (evento.categoria === 'anotacoes') {
          const indice = atuais.findIndex(
            (item) => item.usuarioId === evento.usuarioId && item.categoria === 'anotacoes',
          );
          if (indice >= 0) {
            const copia = [...atuais];
            copia[indice] = {
              ...copia[indice],
              ...evento,
              id: copia[indice].id,
              expiraEm: agora + DURACAO_NOTIFICACAO_MS,
            };
            return copia;
          }
        }
        sequenciaRef.current += 1;
        const nova: Notificacao = {
          ...evento,
          id: `${agora}-${sequenciaRef.current}`,
          expiraEm: agora + DURACAO_NOTIFICACAO_MS,
        };
        return [nova, ...atuais].slice(0, MAXIMO_NOTIFICACOES);
      });
    };

    socket.on('mesa:ficha-editada', aoEditarFicha);
    return () => {
      socket.off('mesa:ficha-editada', aoEditarFicha);
    };
  }, [socket, sessaoId]);

  useEffect(() => {
    if (notificacoes.length === 0) return;
    const temporizador = window.setInterval(() => {
      const agora = Date.now();
      setNotificacoes((atuais) => atuais.filter((item) => item.expiraEm > agora));
    }, 1000);
    return () => window.clearInterval(temporizador);
  }, [notificacoes.length]);

  function fechar(id: string) {
    setNotificacoes((atuais) => atuais.filter((item) => item.id !== id));
  }

  if (notificacoes.length === 0) return null;

  return (
    <aside
      className="notificacoes-ficha-sessao"
      aria-live="polite"
      aria-label="Edições dos jogadores na ficha"
    >
      {notificacoes.map((notificacao) => (
        <article
          key={notificacao.id}
          className={`notificacao-ficha notificacao-ficha-${notificacao.categoria}${notificacao.pendente ? ' pendente' : ''}`}
        >
          <header className="notificacao-ficha-topo">
            <span className="notificacao-ficha-icone" aria-hidden="true">
              {ICONES[notificacao.categoria] ?? '📜'}
            </span>
            <span className="notificacao-ficha-titulo">
              <strong>{notificacao.nome}</strong>
              <span>
                {notificacao.titulo}
                {notificacao.pendente ? ' · aguardando aprovação' : ''}
              </span>
            </span>
            <time className="notificacao-ficha-hora" dateTime={notificacao.criadoEm}>
              {formatarHora(notificacao.criadoEm)}
            </time>
            <button
              type="button"
              className="notificacao-ficha-fechar"
              aria-label={`Fechar notificação de ${notificacao.nome}`}
              title="Fechar"
              onClick={() => fechar(notificacao.id)}
            >
              ×
            </button>
          </header>
          {notificacao.alteracoes.length > 0 && (
            <ul className="notificacao-ficha-alteracoes">
              {notificacao.alteracoes.map((alteracao, indice) => (
                <li key={indice}>{alteracao}</li>
              ))}
            </ul>
          )}
        </article>
      ))}
    </aside>
  );
}
