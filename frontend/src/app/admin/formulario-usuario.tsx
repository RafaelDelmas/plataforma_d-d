'use client';

import { useActionState } from 'react';
import { criarUsuario, type EstadoFormularioUsuario } from './acoes';

export function FormularioUsuario() {
  const [estado, acao, pendente] = useActionState<EstadoFormularioUsuario, FormData>(criarUsuario, {
    situacao: 'inicial', mensagem: '',
  });

  return (
    <form className="formulario-vertical" action={acao}>
      <label htmlFor="novo-nome">Nome</label>
      <input id="novo-nome" name="nome" maxLength={100} required />
      <label htmlFor="novo-email">E-mail</label>
      <input id="novo-email" name="email" type="email" maxLength={254} required />
      <label htmlFor="nova-senha">Senha inicial</label>
      <input id="nova-senha" name="senha" type="password" autoComplete="new-password" aria-describedby="ajuda-senha" required />
      <p className="ajuda-campo" id="ajuda-senha">De 15 a 128 caracteres. A senha não ficará visível depois da criação.</p>
      <button type="submit" disabled={pendente}>{pendente ? 'Criando…' : 'Criar usuário'}</button>
      <p className={`aviso ${estado.situacao}`} aria-live="polite">{estado.mensagem}</p>
    </form>
  );
}
