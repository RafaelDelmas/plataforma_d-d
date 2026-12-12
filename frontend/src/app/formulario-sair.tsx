'use client';

import { useActionState } from 'react';
import { sair } from './acoes-autenticacao';

export function FormularioSair() {
  const [estado, acao, pendente] = useActionState(sair, { mensagem: '' });

  return (
    <form action={acao}>
      <button className="botao-secundario" type="submit" disabled={pendente}>{pendente ? 'Saindo…' : 'Sair'}</button>
      {estado.mensagem && <p className="aviso erro" role="alert">{estado.mensagem}</p>}
    </form>
  );
}
