'use client';

import { useActionState } from 'react';
import { convidarUsuario, type EstadoConvite } from './acoes-sessoes';

type Props = {
  sessaoId: string;
  usuarios: { id: string; name: string; email: string }[];
};

export function FormularioConvite({ sessaoId, usuarios }: Props) {
  const [estado, enviar, pendente] = useActionState<EstadoConvite, FormData>(convidarUsuario, {
    situacao: 'inicial',
    mensagem: '',
  });

  return (
    <form action={enviar} className="formulario-simples">
      <input type="hidden" name="sessaoId" value={sessaoId} />
      <label className="campo">
        <span>Convidar usuário</span>
        <select name="usuarioId" defaultValue="" required disabled={usuarios.length === 0}>
          <option value="" disabled>
            {usuarios.length ? 'Escolha um usuário…' : 'Nenhum usuário disponível'}
          </option>
          {usuarios.map((conta) => (
            <option key={conta.id} value={conta.id}>
              {conta.name} — {conta.email}
            </option>
          ))}
        </select>
      </label>
      <div className="acoes-formulario">
        <button type="submit" className="botao-dnd" disabled={pendente || usuarios.length === 0}>
          {pendente ? 'Enviando…' : 'Enviar convite'}
        </button>
        <p className={`aviso ${estado.situacao}`} aria-live="polite">{estado.mensagem}</p>
      </div>
    </form>
  );
}
