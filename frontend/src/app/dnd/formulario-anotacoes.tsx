'use client';

import { useEffect, useRef, useState, useActionState } from 'react';
import { salvarAnotacoes, type EstadoFicha } from './acoes-ficha';

const estadoInicial: EstadoFicha = { situacao: 'inicial', mensagem: '' };

/**
 * Anotações do jogador com salvamento automático (debounce de 1s), salvamento
 * ao sair do campo e botão manual. Pensado para edição rápida no celular
 * durante a sessão, sem precisar procurar o botão de salvar.
 */
export function FormularioAnotacoes({ notas }: { notas: string }) {
  const [texto, setTexto] = useState(notas);
  const [estado, enviar, pendente] = useActionState<EstadoFicha, FormData>(salvarAnotacoes, estadoInicial);
  const formRef = useRef<HTMLFormElement>(null);
  const textoRef = useRef(notas);
  const salvoRef = useRef(notas);
  const enviandoRef = useRef<string | null>(null);

  // Após o envio, registra qual texto foi salvo com sucesso (ou libera em caso de erro).
  useEffect(() => {
    if (pendente) return;
    if (estado.situacao === 'sucesso' && enviandoRef.current !== null) {
      salvoRef.current = enviandoRef.current;
      enviandoRef.current = null;
    } else if (estado.situacao === 'erro') {
      enviandoRef.current = null;
    }
  }, [estado, pendente]);

  // Salvamento automático: agenda o envio 1s depois da última digitação.
  useEffect(() => {
    if (estado.situacao === 'erro') return;
    if (pendente) return;
    if (texto === salvoRef.current) return;
    const temporizador = window.setTimeout(() => {
      if (textoRef.current === salvoRef.current) return;
      formRef.current?.requestSubmit();
    }, 1000);
    return () => window.clearTimeout(temporizador);
  }, [texto, pendente, estado.situacao]);

  function alterar(valor: string) {
    textoRef.current = valor;
    setTexto(valor);
  }

  function aoSubmeter() {
    enviandoRef.current = textoRef.current;
  }

  function salvarAoSair() {
    if (pendente || estado.situacao === 'erro') return;
    if (textoRef.current === salvoRef.current) return;
    formRef.current?.requestSubmit();
  }

  return (
    <form ref={formRef} action={enviar} onSubmit={aoSubmeter} className="formulario-simples formulario-anotacoes">
      <label className="campo">
        <span className="rotulo-campo-anotacoes">
          Suas anotações
          <small>{texto.length}/4000</small>
        </span>
        <textarea
          name="notes"
          rows={8}
          maxLength={4000}
          value={texto}
          onChange={(evento) => alterar(evento.target.value)}
          onBlur={salvarAoSair}
          placeholder="Condições, itens, lembretes, planos do próximo encontro…"
        />
      </label>
      <p className="texto-dnd">
        Edição rápida durante a sessão: o texto é salvo sozinho enquanto você digita, mesmo fora de uma sessão.
      </p>
      <div className="acoes-formulario acoes-anotacoes">
        <button type="submit" className="botao-dnd" disabled={pendente}>
          {pendente ? 'Salvando…' : 'Salvar anotações'}
        </button>
        <p className={`aviso ${estado.situacao}`} aria-live="polite">
          {pendente ? 'Salvando…' : estado.mensagem || 'Salvamento automático ativo.'}
        </p>
      </div>
    </form>
  );
}
