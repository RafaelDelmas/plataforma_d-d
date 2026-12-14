'use client';

import { useEffect, useState } from 'react';

function formatarRestante(milissegundos: number) {
  const total = Math.max(0, Math.ceil(milissegundos / 1000));
  const minutos = Math.floor(total / 60);
  const segundos = total % 60;
  return `${minutos}:${String(segundos).padStart(2, '0')}`;
}

/**
 * Aviso da janela inicial de 5 minutos após o primeiro salvamento da ficha.
 * Mostra o horário limite e uma contagem regressiva ao vivo no navegador.
 */
export function AvisoEdicaoInicial({
  prazo,
  modo = 'edicao',
}: {
  prazo: string;
  modo?: 'criacao' | 'edicao';
}) {
  const alvo = new Date(prazo).getTime();
  const [restante, setRestante] = useState<number | null>(null);

  useEffect(() => {
    const atualizar = () => setRestante(Math.max(0, alvo - Date.now()));
    atualizar();
    const temporizador = window.setInterval(atualizar, 1000);
    return () => window.clearInterval(temporizador);
  }, [alvo]);

  const expirado = restante !== null && restante <= 0;
  const horario = Number.isFinite(alvo)
    ? new Date(alvo).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
    : '';

  if (expirado) {
    return (
      <section className="painel-dnd destaque-notas onboarding-aviso" role="status" aria-live="polite">
        <h2>Prazo de edição inicial encerrado</h2>
        <p className="texto-dnd">
          Os 5 minutos após o primeiro salvamento acabaram. A ficha agora só pode ser editada pelo
          administrador ou durante uma sessão ativa.
        </p>
      </section>
    );
  }

  return (
    <section className="painel-dnd destaque-notas onboarding-aviso" role="status" aria-live="polite">
      <h2>{modo === 'criacao' ? 'Ficha criada! 🎉' : 'Edição inicial liberada'}</h2>
      <p className="texto-dnd">
        {modo === 'criacao'
          ? 'Sua ficha foi salva. Você pode continuar editando por mais 5 minutos, mesmo fora de sessão.'
          : 'Você está nos primeiros 5 minutos após salvar a ficha e pode continuar editando mesmo fora de sessão.'}
        {horario ? ` O prazo termina às ${horario}.` : ''}
        {restante !== null ? (
          <>
            {' '}
            <strong className="onboarding-contagem">Restam {formatarRestante(restante)}.</strong>
          </>
        ) : null}
      </p>
      <p className="texto-dnd">
        Depois desse prazo, a ficha só poderá ser editada pelo administrador ou durante uma sessão
        ativa (com aprovação do mestre).
      </p>
    </section>
  );
}
