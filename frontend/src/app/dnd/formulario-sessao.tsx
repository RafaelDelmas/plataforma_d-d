'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { criarSessao, type EstadoConvite } from './acoes-sessoes';

type Aventura = { id: string; name: string };

export function FormularioSessao({ aventuras }: { aventuras: Aventura[] }) {
  const [estado, enviar, pendente] = useActionState<EstadoConvite, FormData>(criarSessao, {
    situacao: 'inicial',
    mensagem: '',
  });

  if (aventuras.length === 0) {
    return (
      <div className="estado-vazio">
        <strong>Nenhuma aventura disponível.</strong>
        <span>
          Toda sessão precisa estar vinculada a uma aventura. <Link href="/dnd/aventuras">Crie uma aventura</Link> primeiro.
        </span>
      </div>
    );
  }

  return (
    <form action={enviar} className="formulario-simples">
      <label className="campo">
        <span>Nome da sessão</span>
        <input name="nome" maxLength={120} placeholder="Ex.: A taverna do dragão" required />
      </label>
      <label className="campo">
        <span>Aventura vinculada</span>
        <select name="adventureId" defaultValue="" required>
          <option value="" disabled>Escolha uma aventura</option>
          {aventuras.map((aventura) => (
            <option key={aventura.id} value={aventura.id}>{aventura.name}</option>
          ))}
        </select>
      </label>
      <label className="campo">
        <span>Início previsto (opcional)</span>
        <input type="datetime-local" name="inicio" />
      </label>
      <div className="acoes-formulario">
        <button type="submit" className="botao-dnd" disabled={pendente}>
          {pendente ? 'Criando…' : 'Criar sessão'}
        </button>
        <p className={`aviso ${estado.situacao}`} aria-live="polite">{estado.mensagem}</p>
      </div>
    </form>
  );
}
