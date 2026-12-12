'use client';

import { useEffect, useState, useTransition } from 'react';
import { controlarCronometro, type AcaoCronometro } from './acoes-tempo-real';
import type { CronometroSessao } from './dados-ficha';
import { useSocketMesa, type EventoCronometro } from './tempo-real/conexao';

type Props = {
  sessaoId: string;
  isOwner: boolean;
  status: 'scheduled' | 'active' | 'finished';
  cronometro: CronometroSessao | null;
};

function formatarDuracao(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const horas = Math.floor(total / 3600);
  const minutos = Math.floor((total % 3600) / 60);
  const segundos = total % 60;
  return [horas, minutos, segundos].map((valor) => String(valor).padStart(2, '0')).join(':');
}

function formatarMarco(iso: string | null) {
  if (!iso) return '—';
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) return '—';
  return data.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}

export function PainelCronometro({ sessaoId, isOwner, status, cronometro }: Props) {
  const socket = useSocketMesa();
  const [timer, setTimer] = useState<CronometroSessao | null>(cronometro);
  const [agora, setAgora] = useState(() => {
    const inicio = cronometro?.runningSince ? new Date(cronometro.runningSince).getTime() : NaN;
    return Number.isFinite(inicio) ? inicio : Date.now();
  });
  const [montado, setMontado] = useState(false);
  const [pendente, iniciarTransicao] = useTransition();
  const [erro, setErro] = useState('');

  useEffect(() => setTimer(cronometro), [cronometro]);
  useEffect(() => setMontado(true), []);

  useEffect(() => {
    if (!socket) return;
    const aoCronometro = (evento: EventoCronometro) => {
      if (evento.sessaoId === sessaoId) setTimer(evento.timer);
    };
    socket.on('mesa:cronometro', aoCronometro);
    return () => {
      socket.off('mesa:cronometro', aoCronometro);
    };
  }, [socket, sessaoId]);

  useEffect(() => {
    if (!timer?.runningSince) return;
    setAgora(Date.now());
    const intervalo = window.setInterval(() => setAgora(Date.now()), 1000);
    return () => window.clearInterval(intervalo);
  }, [timer?.runningSince]);

  const decorridoMs =
    (timer?.accumulatedMs ?? 0) +
    (timer?.runningSince ? Math.max(0, agora - new Date(timer.runningSince).getTime()) : 0);
  const rodando = Boolean(timer?.runningSince);
  const encerrado = Boolean(timer?.endedAt);
  const iniciado = Boolean(timer?.startedAt);

  const classeStatus = encerrado ? 'finished' : rodando ? 'active' : 'scheduled';
  const rotuloStatus = encerrado ? 'Encerrado' : rodando ? 'Em andamento' : iniciado ? 'Pausado' : 'Não iniciado';

  function executar(acao: AcaoCronometro) {
    setErro('');
    iniciarTransicao(async () => {
      const resultado = await controlarCronometro(sessaoId, acao);
      if (resultado.situacao === 'erro') {
        setErro(resultado.mensagem);
        return;
      }
      setTimer(resultado.timer ?? null);
    });
  }

  return (
    <section className="painel-dnd cronometro-sessao" id="cronometro" aria-labelledby="titulo-cronometro">
      <div className="cronometro-topo">
        <h2 id="titulo-cronometro">{status === 'finished' ? 'Resumo da sessão' : 'Cronômetro da sessão'}</h2>
        <span className={`chip-status ${classeStatus}`}>{rotuloStatus}</span>
      </div>

      {!timer && status === 'finished' ? (
        <p className="texto-dnd">O mestre não cronometrou esta sessão.</p>
      ) : (
        <>
          <p className="cronometro-tempo" aria-label={`Duração ${formatarDuracao(decorridoMs)}`}>
            {formatarDuracao(decorridoMs)}
          </p>
          <dl className="cronometro-marcos">
            <div>
              <dt>Início</dt>
              <dd>{montado ? formatarMarco(timer?.startedAt ?? null) : '—'}</dd>
            </div>
            <div>
              <dt>Fim</dt>
              <dd>{montado ? formatarMarco(timer?.endedAt ?? null) : '—'}</dd>
            </div>
          </dl>
        </>
      )}

      {isOwner && status !== 'finished' && (
        <div className="cronometro-acoes">
          {!iniciado && (
            <button type="button" className="botao-dnd" disabled={pendente} onClick={() => executar('start')}>
              Iniciar
            </button>
          )}
          {iniciado && !encerrado && rodando && (
            <button type="button" className="botao-dnd" disabled={pendente} onClick={() => executar('pause')}>
              Pausar
            </button>
          )}
          {iniciado && !encerrado && !rodando && (
            <button type="button" className="botao-dnd" disabled={pendente} onClick={() => executar('resume')}>
              Retomar
            </button>
          )}
          {iniciado && !encerrado && (
            <button type="button" className="botao-dnd-secundario" disabled={pendente} onClick={() => executar('stop')}>
              Encerrar
            </button>
          )}
          {iniciado && (
            <button type="button" className="botao-dnd-secundario" disabled={pendente} onClick={() => executar('reset')}>
              Zerar
            </button>
          )}
        </div>
      )}

      {isOwner && status === 'scheduled' && !iniciado && (
        <p className="texto-dnd cronometro-dica">
          O cronômetro pode começar antes ou durante a sessão. As pausas não contam na duração.
        </p>
      )}

      {erro && <p className="aviso erro" role="alert">{erro}</p>}
    </section>
  );
}
