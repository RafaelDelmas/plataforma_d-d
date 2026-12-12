'use client';

import { useActionState } from 'react';
import { salvarAnotacoes, type EstadoFicha } from './acoes-ficha';

export function FormularioAnotacoes({ notas }: { notas: string }) {
  const [estado, enviar, pendente] = useActionState<EstadoFicha, FormData>(salvarAnotacoes, {
    situacao: 'inicial',
    mensagem: '',
  });

  return (
    <form action={enviar} className="formulario-simples">
      <label className="campo">
        <span>Suas anotações</span>
        <textarea
          name="notes"
          rows={6}
          maxLength={4000}
          defaultValue={notas}
          placeholder="Condições, itens, lembretes, planos do próximo encontro…"
        />
      </label>
      <p className="texto-dnd">Editável a qualquer momento, mesmo fora de uma sessão.</p>
      <div className="acoes-formulario">
        <button type="submit" className="botao-dnd" disabled={pendente}>
          {pendente ? 'Salvando…' : 'Salvar anotações'}
        </button>
        <p className={`aviso ${estado.situacao}`} aria-live="polite">{estado.mensagem}</p>
      </div>
    </form>
  );
}
