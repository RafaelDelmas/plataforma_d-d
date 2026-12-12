'use client';

import { useEffect, useActionState, useRef, useState } from 'react';
import { enviarMensagem, type EstadoMesa } from './acoes-tempo-real';
import type { Mensagem } from './dados-ficha';
import { useSocketMesa, type EventoMensagem } from './tempo-real/conexao';

const estadoInicial: EstadoMesa = { situacao: 'inicial', mensagem: '' };

type Props = {
  sessaoId: string;
  usuarioId: string;
  mensagens: Mensagem[];
};

function horario(iso: string) {
  return new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

export function ChatMesa({ sessaoId, usuarioId, mensagens }: Props) {
  const socket = useSocketMesa();
  const [lista, setLista] = useState(mensagens);
  const [texto, setTexto] = useState('');
  const caixaRef = useRef<HTMLDivElement>(null);

  const enviarComLimpeza = async (estado: EstadoMesa, formData: FormData) => {
    const resultado = await enviarMensagem(estado, formData);
    if (resultado.situacao !== 'erro') setTexto('');
    return resultado;
  };

  const [estado, enviar, pendente] = useActionState(enviarComLimpeza, estadoInicial);

  useEffect(() => setLista(mensagens), [mensagens]);

  useEffect(() => {
    if (!socket) return;
    const aoMensagem = (evento: EventoMensagem) => {
      if (evento.sessaoId !== sessaoId) return;
      setLista((atual) => (
        atual.some((mensagem) => mensagem.id === evento.message.id)
          ? atual
          : [...atual, evento.message].slice(-50)
      ));
    };
    socket.on('mesa:mensagem', aoMensagem);
    return () => {
      socket.off('mesa:mensagem', aoMensagem);
    };
  }, [socket, sessaoId]);

  useEffect(() => {
    const caixa = caixaRef.current;
    if (caixa) caixa.scrollTop = caixa.scrollHeight;
  }, [lista]);

  return (
    <section className="painel-dnd" aria-labelledby="titulo-chat">
      <h2 id="titulo-chat">Chat da mesa</h2>
      <p className="texto-dnd">
        Recados rápidos entre os participantes. As mensagens ficam salvas e chegam em tempo real.
      </p>

      <div className="caixa-chat" ref={caixaRef} role="log" aria-live="polite">
        {lista.length === 0 && (
          <p className="texto-dnd sem-condicao">Nenhuma mensagem ainda.</p>
        )}
        {lista.map((mensagem) => (
          <p
            key={mensagem.id}
            className={mensagem.userId === usuarioId ? 'mensagem minha' : 'mensagem'}
          >
            <strong>{mensagem.name}</strong>
            <time dateTime={mensagem.createdAt} suppressHydrationWarning>
              {horario(mensagem.createdAt)}
            </time>
            <span>{mensagem.text}</span>
          </p>
        ))}
      </div>

      <form action={enviar} className="formulario-chat">
        <input type="hidden" name="sessaoId" value={sessaoId} />
        <label htmlFor="mensagem-chat">Mensagem</label>
        <input
          id="mensagem-chat"
          name="text"
          maxLength={500}
          placeholder="Escreva para a mesa…"
          required
          value={texto}
          onChange={(evento) => setTexto(evento.target.value)}
        />
        <button type="submit" className="botao-dnd" disabled={pendente}>
          Enviar
        </button>
      </form>
      {estado.mensagem && (
        <p className={`aviso ${estado.situacao}`} aria-live="polite">{estado.mensagem}</p>
      )}
    </section>
  );
}
