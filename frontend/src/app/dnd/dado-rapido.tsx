'use client';

import { useEffect, useState } from 'react';

const DADOS = [4, 6, 8, 10, 12, 20, 100] as const;
const CHAVE_HISTORICO = 'dnd-rolagem-rapida';
const LIMITE_HISTORICO = 8;

type EntradaHistorico = { rotulo: string; total: number; hora: number };
type Rolagem = { dado: number; valor: number; modificador: number; total: number };

function rotuloDado(dado: number, modificador: number) {
  if (!modificador) return `d${dado}`;
  return `d${dado}${modificador > 0 ? `+${modificador}` : modificador}`;
}

function descreverHora(hora: number) {
  const data = new Date(hora);
  if (Number.isNaN(data.getTime())) return '';
  return data.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

export function DadoRapido() {
  const [aberto, setAberto] = useState(false);
  const [dado, setDado] = useState(20);
  const [modificador, setModificador] = useState(0);
  const [rolagem, setRolagem] = useState<Rolagem | null>(null);
  const [historico, setHistorico] = useState<EntradaHistorico[]>([]);

  useEffect(() => {
    try {
      const bruto = localStorage.getItem(CHAVE_HISTORICO);
      if (bruto) {
        const lista = JSON.parse(bruto);
        if (Array.isArray(lista)) setHistorico(lista.slice(0, LIMITE_HISTORICO));
      }
    } catch {
      // Sem histórico disponível, começa do zero.
    }
  }, []);

  function rolar() {
    const valor = 1 + Math.floor(Math.random() * dado);
    const total = valor + modificador;
    const entrada: EntradaHistorico = {
      rotulo: rotuloDado(dado, modificador),
      total,
      hora: Date.now(),
    };
    const nova = [entrada, ...historico].slice(0, LIMITE_HISTORICO);
    setRolagem({ dado, valor, modificador, total });
    setHistorico(nova);
    try {
      localStorage.setItem(CHAVE_HISTORICO, JSON.stringify(nova));
    } catch {
      // Se o navegador bloquear o armazenamento, a rolagem segue funcionando.
    }
  }

  function limparHistorico() {
    setHistorico([]);
    try {
      localStorage.removeItem(CHAVE_HISTORICO);
    } catch {
      // Ignora falha ao limpar.
    }
  }

  return (
    <div className="dado-rapido">
      {aberto && (
        <div className="dado-rapido-painel" role="dialog" aria-label="Rolagem rápida">
          <div className="dado-rapido-cabecalho">
            <strong>Rolagem rápida</strong>
            <button type="button" onClick={() => setAberto(false)} aria-label="Fechar rolagem rápida">
              ×
            </button>
          </div>

          <div className="dado-rapido-dados" role="group" aria-label="Escolha o dado">
            {DADOS.map((valor) => (
              <button
                key={valor}
                type="button"
                aria-pressed={dado === valor}
                onClick={() => setDado(valor)}
              >
                d{valor}
              </button>
            ))}
          </div>

          <label className="dado-rapido-modificador">
            <span>Modificador</span>
            <input
              type="number"
              min={-99}
              max={99}
              value={modificador}
              onChange={(evento) => setModificador(Number(evento.target.value) || 0)}
            />
          </label>

          <button type="button" className="dado-rapido-rolar" onClick={rolar}>
            Rolar d{dado}
          </button>

          {rolagem && (
            <p className="dado-rapido-resultado" aria-live="polite">
              <strong>{rolagem.total}</strong>
              <span>
                {descreverRolagem(rolagem)}
              </span>
            </p>
          )}

          {historico.length > 0 && (
            <>
              <ul className="dado-rapido-historico">
                {historico.map((entrada, indice) => (
                  <li key={`${entrada.hora}-${indice}`}>
                    <span>{entrada.rotulo}</span>
                    <strong>{entrada.total}</strong>
                    <small>{descreverHora(entrada.hora)}</small>
                  </li>
                ))}
              </ul>
              <button type="button" className="dado-rapido-limpar" onClick={limparHistorico}>
                Limpar histórico
              </button>
            </>
          )}
        </div>
      )}

      <button
        type="button"
        className="dado-rapido-botao"
        aria-expanded={aberto}
        aria-label={aberto ? 'Fechar rolagem rápida' : 'Abrir rolagem rápida'}
        title="Rolagem rápida"
        onClick={() => setAberto((valor) => !valor)}
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 2.5 21 7.5v9L12 21.5 3 16.5v-9Z" />
          <path d="M12 2.5 7 12l5 9.5L17 12Z" />
          <path d="M3 7.5 7 12m10-4.5L17 12m-5-9.5V12" />
        </svg>
      </button>
    </div>
  );
}

function descreverRolagem(rolagem: Rolagem) {
  const mod = rolagem.modificador;
  const modTexto = mod > 0 ? `+${mod}` : `${mod}`;
  return `d${rolagem.dado}${mod ? ` ${modTexto}` : ''} → ${rolagem.valor}${mod ? ` ${modTexto}` : ''}`;
}
