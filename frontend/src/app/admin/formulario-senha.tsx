'use client';

import { useActionState } from 'react';
import { alterarSenhaUsuario, type EstadoFormularioUsuario } from './acoes';

export function FormularioSenhaUsuario({ usuarioId, nome }: { usuarioId: string; nome: string }) {
  const [estado, acao, pendente] = useActionState<EstadoFormularioUsuario, FormData>(
    alterarSenhaUsuario.bind(null, usuarioId),
    { situacao: 'inicial', mensagem: '' },
  );

  return (
    <details className="alterar-senha">
      <summary>Alterar senha</summary>
      <form action={acao} className="formulario-vertical formulario-senha-admin">
        <label htmlFor={`senha-${usuarioId}`}>Nova senha de {nome}</label>
        <input
          id={`senha-${usuarioId}`}
          name="senha"
          type="password"
          autoComplete="new-password"
          minLength={6}
          maxLength={128}
          aria-describedby={`ajuda-senha-${usuarioId}`}
          required
        />
        <p className="ajuda-campo" id={`ajuda-senha-${usuarioId}`}>
          De 6 a 128 caracteres. O usuário passa a entrar com a nova senha.
        </p>
        <button type="submit" className="botao-secundario" disabled={pendente}>
          {pendente ? 'Salvando…' : 'Salvar senha'}
        </button>
        {estado.mensagem && (
          <p className={`aviso ${estado.situacao}`} aria-live="polite">{estado.mensagem}</p>
        )}
      </form>
    </details>
  );
}
