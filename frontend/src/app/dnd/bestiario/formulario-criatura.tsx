'use client';

import { useActionState, useEffect, useRef } from 'react';
import { categoriasBestiario, type CriaturaBestiario } from '../dados-bestiario';
import { salvarCriatura, type EstadoBestiario } from './acoes-bestiario';

type Props = {
  /** Criatura sendo editada (null = modo criação). Remount pelo `key` do pai reseta os campos. */
  criatura: CriaturaBestiario | null;
  aoConcluir: () => void;
};

export function FormularioCriatura({ criatura, aoConcluir }: Props) {
  const formRef = useRef<HTMLFormElement>(null);
  const [estado, enviar, pendente] = useActionState<EstadoBestiario, FormData>(salvarCriatura, {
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
      <input type="hidden" name="id" value={criatura?.id ?? ''} />

      <div className="linha-filtros">
        <label className="campo">
          <span>Nome</span>
          <input
            name="name"
            defaultValue={criatura?.nome ?? ''}
            maxLength={120}
            placeholder="Ex.: Espectro das Marés"
            required
          />
        </label>
        <label className="campo">
          <span>Categoria</span>
          <select name="category" defaultValue={criatura?.categoria ?? categoriasBestiario[0]}>
            {categoriasBestiario.map((categoria) => (
              <option key={categoria} value={categoria}>{categoria}</option>
            ))}
          </select>
        </label>
      </div>

      <div className="linha-filtros">
        <label className="campo">
          <span>CR</span>
          <input name="cr" defaultValue={criatura ? String(criatura.cr) : ''} placeholder="0.25" required />
        </label>
        <label className="campo">
          <span>CA</span>
          <input name="ca" defaultValue={criatura ? String(criatura.ca) : ''} inputMode="numeric" required />
        </label>
        <label className="campo">
          <span>Vida</span>
          <input name="hp" defaultValue={criatura?.hp ?? ''} maxLength={60} placeholder="22 (4d8+4)" required />
        </label>
      </div>

      <label className="campo">
        <span>Ataque</span>
        <input
          name="attack"
          defaultValue={criatura?.ataque ?? ''}
          maxLength={120}
          placeholder="Mordida +5 (1d8+3)"
          required
        />
      </label>

      <label className="campo">
        <span>Nota</span>
        <input
          name="note"
          defaultValue={criatura?.nota ?? ''}
          maxLength={300}
          placeholder="Comportamento, táticas, fraquezas…"
        />
      </label>

      <div className="acoes-formulario">
        <button type="submit" className="botao-dnd" disabled={pendente}>
          {pendente ? 'Salvando…' : criatura ? 'Salvar alterações' : 'Adicionar criatura'}
        </button>
        {criatura && (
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
