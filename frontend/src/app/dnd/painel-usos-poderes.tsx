'use client';

import { useEffect, useState, useActionState } from 'react';
import { usarPoder, type EstadoFicha } from './acoes-ficha';
import type { ConteudoFicha } from './dados-ficha';

const estadoInicial: EstadoFicha = { situacao: 'inicial', mensagem: '' };

type Poder = ConteudoFicha['powers'][number];

/**
 * Registro rápido de uso de magias/poderes com limite controlado
 * (`usesMax`/`usesLeft`). "Usar" reduz um uso; "+1" devolve um uso clicado
 * por engano. O descanso do mestre restaura todos os usos.
 */
export function PainelUsosPoderes({ poderes }: { poderes: Poder[] }) {
  const [lista, setLista] = useState(poderes);
  const [estado, enviar, pendente] = useActionState<EstadoFicha, FormData>(usarPoder, estadoInicial);

  // Sincroniza com o estado vindo do servidor (ação, polling ou descanso).
  // eslint-disable-next-line react-hooks/set-state-in-effect -- sincroniza com o estado vindo do servidor
  useEffect(() => setLista(poderes), [poderes]);

  const limitados = lista
    .map((poder, indice) => ({ poder, indice }))
    .filter(({ poder }) => poder.usesMax !== null && poder.usesMax > 0);

  if (limitados.length === 0) {
    return (
      <p className="texto-dnd">
        Nenhuma magia ou poder com limite de usos registrado. Edite a ficha e preencha
        “Usos por descanso (nº)” em uma magia/poder para controlar o limite aqui.
      </p>
    );
  }

  return (
    <div className="usos-poderes">
      {limitados.map(({ poder, indice }) => {
        const maximo = poder.usesMax ?? 0;
        const restantes = poder.usesLeft ?? maximo;
        const esgotado = restantes <= 0;
        return (
          <div key={indice} className={`uso-poder${esgotado ? ' esgotado' : ''}`}>
            <div className="uso-poder-info">
              <strong>
                {poder.name.trim() || 'Sem nome'}
                {poder.level !== null && <span className="poder-nivel">Nível {poder.level}</span>}
              </strong>
              <small>
                {poder.uses.trim() || `${maximo} ${maximo === 1 ? 'uso' : 'usos'} por descanso`}
              </small>
            </div>
            <span className="uso-poder-contagem" aria-label={`${restantes} de ${maximo} usos restantes`}>
              {restantes}/{maximo}
            </span>
            <div className="uso-poder-acoes">
              <form action={enviar}>
                <input type="hidden" name="indice" value={indice} />
                <input type="hidden" name="delta" value={-1} />
                <button type="submit" className="botao-dnd uso-poder-usar" disabled={pendente || esgotado}>
                  {esgotado ? 'Esgotado' : 'Usar −1'}
                </button>
              </form>
              <form action={enviar}>
                <input type="hidden" name="indice" value={indice} />
                <input type="hidden" name="delta" value={1} />
                <button
                  type="submit"
                  className="botao-dnd-secundario pequeno"
                  title="Devolver um uso"
                  aria-label={`Devolver um uso de ${poder.name.trim() || 'poder'}`}
                  disabled={pendente || restantes >= maximo}
                >
                  +1
                </button>
              </form>
            </div>
          </div>
        );
      })}
      {estado.mensagem && (
        <p className={`aviso ${estado.situacao}`} aria-live="polite">{estado.mensagem}</p>
      )}
    </div>
  );
}
