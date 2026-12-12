'use client';

import { useActionState } from 'react';
import { excluirSessao, type EstadoExclusao } from './acoes-sessoes';
import { BotaoConfirmar } from './aventuras/[id]/botao-confirmar';

const estadoInicial: EstadoExclusao = { situacao: 'inicial', mensagem: '' };

type Props = {
  sessaoId: string;
  rotulo?: string;
  className?: string;
  confirmacao?: string;
};

export function FormularioExcluirSessao({
  sessaoId,
  rotulo = 'Excluir sessão',
  className = 'botao-dnd-secundario perigo',
  confirmacao = 'Excluir esta sessão e tudo o que nela foi criado (convites, condições, XP, rolagens, chat, notas e mapa de combate)? Esta ação não pode ser desfeita.',
}: Props) {
  const [estado, enviar, pendente] = useActionState(excluirSessao, estadoInicial);

  return (
    <form action={enviar} className="formulario-excluir-sessao">
      <input type="hidden" name="sessaoId" value={sessaoId} />
      <BotaoConfirmar mensagem={confirmacao} className={className} disabled={pendente}>
        {rotulo}
      </BotaoConfirmar>
      {estado.mensagem && (
        <p className={`aviso ${estado.situacao}`} role="alert">
          {estado.mensagem}
        </p>
      )}
    </form>
  );
}
