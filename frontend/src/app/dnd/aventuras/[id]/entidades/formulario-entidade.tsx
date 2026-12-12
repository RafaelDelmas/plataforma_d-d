'use client';

import { useActionState, useEffect, useRef } from 'react';
import type { EntidadeAventura } from '../../../dados-aventuras';
import { salvarEntidade, type EstadoEntidade } from '../../acoes-entidades';

type Props = {
  aventuraId: string;
  /** Entidade sendo editada (null = modo criação). Remount pelo `key` do pai reseta os campos. */
  entidade: EntidadeAventura | null;
  aoConcluir: () => void;
};

export function FormularioEntidade({ aventuraId, entidade, aoConcluir }: Props) {
  const formRef = useRef<HTMLFormElement>(null);
  const [estado, enviar, pendente] = useActionState<EstadoEntidade, FormData>(salvarEntidade, {
    situacao: 'inicial',
    mensagem: '',
  });

  useEffect(() => {
    if (estado.situacao === 'sucesso') {
      formRef.current?.reset();
      aoConcluir();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [estado]);

  return (
    <form ref={formRef} action={enviar} className="formulario-simples">
      <input type="hidden" name="aventuraId" value={aventuraId} />
      <input type="hidden" name="id" value={entidade?.id ?? ''} />

      <div className="linha-filtros">
        <label className="campo">
          <span>Nome</span>
          <input
            name="name"
            defaultValue={entidade?.name ?? ''}
            maxLength={120}
            placeholder="Ex.: Mira, a Mercadora"
            required
          />
        </label>
        <label className="campo">
          <span>Tipo</span>
          <input
            name="category"
            defaultValue={entidade?.category ?? ''}
            maxLength={40}
            placeholder="NPC, Criatura, Organização…"
            required
          />
        </label>
      </div>

      <div className="linha-filtros">
        <label className="campo">
          <span>CR (opcional)</span>
          <input name="cr" defaultValue={entidade?.cr != null ? String(entidade.cr) : ''} placeholder="0.25" />
        </label>
        <label className="campo">
          <span>CA (opcional)</span>
          <input
            name="ca"
            defaultValue={entidade?.ca != null ? String(entidade.ca) : ''}
            inputMode="numeric"
            placeholder="12"
          />
        </label>
        <label className="campo">
          <span>Vida (opcional)</span>
          <input
            name="hp"
            defaultValue={entidade?.hp ?? ''}
            maxLength={60}
            placeholder="22 (4d8+4)"
          />
        </label>
      </div>

      <label className="campo">
        <span>Ataque (opcional)</span>
        <input
          name="attack"
          defaultValue={entidade?.attack ?? ''}
          maxLength={120}
          placeholder="Cimitarra +4 (1d6+2)"
        />
      </label>

      <label className="campo">
        <span>Descrição e notas</span>
        <textarea
          name="note"
          defaultValue={entidade?.note ?? ''}
          maxLength={2000}
          rows={4}
          placeholder="Aparência, motivações, segredos, conexões…"
        />
      </label>

      <div className="acoes-formulario">
        <button type="submit" className="botao-dnd" disabled={pendente}>
          {pendente ? 'Salvando…' : entidade ? 'Salvar alterações' : 'Criar entidade'}
        </button>
        {entidade && (
          <button type="button" className="botao-dnd-secundario" onClick={aoConcluir}>
            Cancelar
          </button>
        )}
        {estado.situacao === 'erro' && <p className="aviso erro" role="alert">{estado.mensagem}</p>}
        {estado.situacao === 'sucesso' && <p className="texto-dnd">{estado.mensagem}</p>}
      </div>
    </form>
  );
}
