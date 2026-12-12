'use client';

import { useActionState } from 'react';
import { entrar } from '../acoes-autenticacao';

export function FormularioLogin() {
  const [estado, acao, pendente] = useActionState(entrar, { mensagem: '' });

  return (
    <form className="formulario-vertical" action={acao}>
      <label htmlFor="email">E-mail</label>
      <input id="email" name="email" type="email" autoComplete="username" maxLength={254} required />
      <label htmlFor="senha">Senha</label>
      <input id="senha" name="senha" type="password" autoComplete="current-password" required />
      <button type="submit" disabled={pendente}>{pendente ? 'Entrando…' : 'Entrar'}</button>
      <p className="aviso erro" aria-live="polite">{estado.mensagem}</p>
    </form>
  );
}
