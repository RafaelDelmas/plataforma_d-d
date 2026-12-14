'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { salvarBatalha } from './acoes-tempo-real';
import type { CombatenteBatalha } from './dados-ficha';
import { useSocketMesa, type EventoBatalha } from './tempo-real/conexao';

const LIMITE_MAXIMO_PV = 9999;

function limitar(valor: number, minimo: number, maximo: number) {
  return Math.min(maximo, Math.max(minimo, valor));
}

function faixaVida(percentual: number) {
  if (percentual <= 25) return 'critico';
  if (percentual <= 50) return 'ferido';
  return 'saudavel';
}

type Props = {
  sessaoId: string;
  batalha: CombatenteBatalha[];
};

/**
 * Modo de batalha do mestre: contador rápido de PV para qualquer criatura ou
 * aliado adicionado só com nome e PV total. Cada alteração é salva na hora e
 * publicada em `mesa:batalha`; os cliques rápidos entram numa fila que sempre
 * envia o estado mais recente (sem perder cliques em sequência).
 */
export function PainelBatalha({ sessaoId, batalha }: Props) {
  const socket = useSocketMesa();
  const [combatentes, setCombatentes] = useState<CombatenteBatalha[]>(() => batalha);
  const [nome, setNome] = useState('');
  const [pvTotal, setPvTotal] = useState('');
  const [valores, setValores] = useState<Record<string, string>>({});
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [edicaoNome, setEdicaoNome] = useState('');
  const [edicaoPv, setEdicaoPv] = useState('');
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);

  const nomeRef = useRef<HTMLInputElement>(null);
  const pvRef = useRef<HTMLInputElement>(null);
  const combatentesRef = useRef<CombatenteBatalha[]>(batalha);
  const servidorRef = useRef(JSON.stringify(batalha));
  const pendenteRef = useRef<CombatenteBatalha[] | null>(null);
  const enviandoRef = useRef(false);
  const ultimoEnviadoRef = useRef('');

  async function processarFila() {
    if (enviandoRef.current) return;
    enviandoRef.current = true;
    setSalvando(true);
    try {
      while (pendenteRef.current) {
        const alvo = pendenteRef.current;
        pendenteRef.current = null;
        const serial = JSON.stringify(alvo);
        if (serial === ultimoEnviadoRef.current) continue;
        const resultado = await salvarBatalha(sessaoId, alvo);
        if (resultado.situacao === 'erro') {
          ultimoEnviadoRef.current = '';
          setErro(resultado.mensagem);
        } else {
          setErro('');
          servidorRef.current = JSON.stringify(resultado.battle?.combatants ?? alvo);
        }
      }
    } finally {
      enviandoRef.current = false;
      setSalvando(false);
    }
  }

  function aplicar(novos: CombatenteBatalha[]) {
    if (JSON.stringify(novos) === JSON.stringify(combatentesRef.current)) return;
    combatentesRef.current = novos;
    setCombatentes(novos);
    pendenteRef.current = novos;
    setErro('');
    void processarFila();
  }

  // Sincroniza com o servidor (polling/refresh) sem sobrescrever uma alteração local em andamento.
  useEffect(() => {
    if (enviandoRef.current || pendenteRef.current) return;
    const serialNovo = JSON.stringify(batalha);
    if (serialNovo === servidorRef.current) return;
    const serialAnterior = servidorRef.current;
    const serialAtual = JSON.stringify(combatentesRef.current);
    servidorRef.current = serialNovo;
    if (serialAtual === serialAnterior || serialAtual === serialNovo) {
      combatentesRef.current = batalha;
      setCombatentes(batalha);
    }
  }, [batalha]);

  useEffect(() => {
    if (!socket) return;
    const aoBatalha = (evento: EventoBatalha) => {
      if (evento.sessaoId !== sessaoId) return;
      if (enviandoRef.current || pendenteRef.current) return;
      const novos = evento.battle.combatants;
      servidorRef.current = JSON.stringify(novos);
      combatentesRef.current = novos;
      setCombatentes(novos);
    };
    socket.on('mesa:batalha', aoBatalha);
    return () => {
      socket.off('mesa:batalha', aoBatalha);
    };
  }, [socket, sessaoId]);

  const ativos = combatentes.filter((combatente) => combatente.current > 0).length;
  const caidos = combatentes.length - ativos;
  const pvAtualTotal = combatentes.reduce((total, combatente) => total + combatente.current, 0);
  const pvMaximoTotal = combatentes.reduce((total, combatente) => total + combatente.maximum, 0);

  function valorPersonalizado(id: string) {
    const bruto = valores[id] ?? '5';
    const numero = Number.parseInt(bruto, 10);
    return Number.isFinite(numero) ? limitar(numero, 0, LIMITE_MAXIMO_PV) : null;
  }

  function adicionar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const nomeLimpo = nome.trim();
    const total = Number.parseInt(pvTotal, 10);
    if (!nomeLimpo) {
      setErro('Informe o nome do combatente.');
      nomeRef.current?.focus();
      return;
    }
    if (!Number.isFinite(total) || total < 1 || total > LIMITE_MAXIMO_PV) {
      setErro('Informe um PV total entre 1 e 9999.');
      pvRef.current?.focus();
      return;
    }
    const novo: CombatenteBatalha = {
      id: crypto.randomUUID(),
      name: nomeLimpo.slice(0, 80),
      current: total,
      maximum: total,
    };
    aplicar([...combatentesRef.current, novo]);
    setNome('');
    setPvTotal('');
    setErro('');
    window.setTimeout(() => nomeRef.current?.focus(), 0);
  }

  function ajustar(id: string, delta: number) {
    if (!Number.isFinite(delta) || delta === 0) return;
    aplicar(combatentesRef.current.map((combatente) => (
      combatente.id === id
        ? { ...combatente, current: limitar(combatente.current + delta, 0, combatente.maximum) }
        : combatente
    )));
  }

  function definir(id: string, valor: number | null) {
    if (valor === null) return;
    aplicar(combatentesRef.current.map((combatente) => (
      combatente.id === id
        ? { ...combatente, current: limitar(valor, 0, combatente.maximum) }
        : combatente
    )));
  }

  function abrirEdicao(combatente: CombatenteBatalha) {
    setEditandoId(combatente.id);
    setEdicaoNome(combatente.name);
    setEdicaoPv(String(combatente.maximum));
    setErro('');
  }

  function salvarEdicao(evento: FormEvent<HTMLFormElement>, id: string) {
    evento.preventDefault();
    const nomeLimpo = edicaoNome.trim();
    const maximo = Number.parseInt(edicaoPv, 10);
    if (!nomeLimpo) {
      setErro('Informe o nome do combatente.');
      return;
    }
    if (!Number.isFinite(maximo) || maximo < 1 || maximo > LIMITE_MAXIMO_PV) {
      setErro('Informe um PV total entre 1 e 9999.');
      return;
    }
    aplicar(combatentesRef.current.map((combatente) => (
      combatente.id === id
        ? {
            ...combatente,
            name: nomeLimpo.slice(0, 80),
            maximum: maximo,
            current: limitar(combatente.current, 0, maximo),
          }
        : combatente
    )));
    setEditandoId(null);
    setErro('');
  }

  function remover(combatente: CombatenteBatalha) {
    if (!window.confirm(`Remover “${combatente.name}” da batalha?`)) return;
    aplicar(combatentesRef.current.filter((item) => item.id !== combatente.id));
    if (editandoId === combatente.id) setEditandoId(null);
  }

  function tentarNovamente() {
    if (enviandoRef.current) return;
    pendenteRef.current = combatentesRef.current;
    setErro('');
    void processarFila();
  }

  return (
    <div className="batalha-modo">
      <p className="texto-dnd">
        Adicione qualquer criatura ou aliado só com nome e PV total. Os controles abaixo diminuem, aumentam
        ou definem o PV na hora — cada alteração é salva automaticamente durante a sessão.
      </p>

      <form className="batalha-adicionar" onSubmit={adicionar}>
        <label className="campo batalha-campo-nome">
          <span>Nome do combatente</span>
          <input
            ref={nomeRef}
            value={nome}
            onChange={(evento) => setNome(evento.target.value)}
            placeholder="Ex.: Goblin arqueiro, Troll, Chefe orc…"
            maxLength={80}
          />
        </label>
        <label className="campo campo-mini batalha-campo-pv">
          <span>PV total</span>
          <input
            ref={pvRef}
            type="number"
            min={1}
            max={LIMITE_MAXIMO_PV}
            value={pvTotal}
            onChange={(evento) => setPvTotal(evento.target.value)}
            placeholder="Ex.: 27"
          />
        </label>
        <button type="submit" className="botao-dnd">+ Adicionar à batalha</button>
      </form>

      {combatentes.length > 0 && (
        <ul className="chips-ficha batalha-resumo" aria-label="Resumo da batalha">
          <li className="chip-ficha">
            {combatentes.length} {combatentes.length === 1 ? 'combatente' : 'combatentes'}
          </li>
          <li className="chip-ficha">{ativos} em pé</li>
          {caidos > 0 && <li className="chip-ficha">{caidos} caído(s)</li>}
          <li className="chip-ficha">PV {pvAtualTotal} / {pvMaximoTotal}</li>
          {salvando && <li className="chip-ficha">Salvando…</li>}
        </ul>
      )}

      {erro && (
        <div className="aviso erro batalha-erro" role="alert">
          <span>{erro}</span>
          <button type="button" className="botao-dnd-secundario pequeno" onClick={tentarNovamente}>
            Tentar novamente
          </button>
        </div>
      )}

      {combatentes.length === 0 ? (
        <div className="estado-vazio">
          <strong>Nenhum combatente na batalha.</strong>
          <span>Digite o nome e o PV total acima e toque em “+ Adicionar à batalha”.</span>
        </div>
      ) : (
        <div className="batalha-lista">
          {combatentes.map((combatente) => {
            const percentual = combatente.maximum > 0
              ? limitar(Math.round((combatente.current / combatente.maximum) * 100), 0, 100)
              : 0;
            const faixa = faixaVida(percentual);
            const caido = combatente.current <= 0;
            const valor = valorPersonalizado(combatente.id);
            const editando = editandoId === combatente.id;
            return (
              <article
                key={combatente.id}
                className={`combatente-batalha ${caido ? 'caido' : faixa}${editando ? ' editando' : ''}`}
              >
                <div className="combatente-topo">
                  <strong>{combatente.name}</strong>
                  <span className="combatente-pv">
                    {combatente.current}
                    <small>/ {combatente.maximum} PV</small>
                  </span>
                </div>

                <div className="barra-vida-bloco">
                  <div className="barra-vida-rotulo">
                    <span>Barra de vida</span>
                    <span>{caido ? 'Caído' : `${percentual}%`}</span>
                  </div>
                  <div
                    className={`barra-vida ${caido ? 'critico' : faixa}`}
                    role="img"
                    aria-label={`Barra de vida de ${combatente.name}: ${combatente.current} de ${combatente.maximum} (${percentual}%)`}
                  >
                    <span style={{ width: `${percentual}%` }} />
                  </div>
                </div>

                <div className="combatente-acoes" role="group" aria-label={`Ajustar PV de ${combatente.name}`}>
                  {[-10, -5, -1, 1, 5, 10].map((delta) => (
                    <button
                      key={delta}
                      type="button"
                      className={delta < 0 ? 'dano' : 'cura'}
                      onClick={() => ajustar(combatente.id, delta)}
                      aria-label={`${delta < 0 ? 'Diminuir' : 'Aumentar'} ${Math.abs(delta)} PV de ${combatente.name}`}
                    >
                      {delta < 0 ? `−${Math.abs(delta)}` : `+${delta}`}
                    </button>
                  ))}
                </div>

                <div className="combatente-personalizado">
                  <label className="combatente-valor-campo" htmlFor={`valor-batalha-${combatente.id}`}>
                    <span>Valor</span>
                    <input
                      id={`valor-batalha-${combatente.id}`}
                      type="number"
                      min={0}
                      max={LIMITE_MAXIMO_PV}
                      value={valores[combatente.id] ?? '5'}
                      onChange={(evento) => {
                        const texto = evento.target.value;
                        setValores((atual) => ({ ...atual, [combatente.id]: texto }));
                      }}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => ajustar(combatente.id, -(valor ?? 0))}
                    disabled={!valor}
                  >
                    − Dano
                  </button>
                  <button
                    type="button"
                    onClick={() => ajustar(combatente.id, valor ?? 0)}
                    disabled={!valor}
                  >
                    + Cura
                  </button>
                  <button
                    type="button"
                    onClick={() => definir(combatente.id, valor)}
                    disabled={valor === null}
                  >
                    Definir PV
                  </button>
                  <button
                    type="button"
                    className="combatente-editar"
                    aria-expanded={editando}
                    onClick={() => (editando ? setEditandoId(null) : abrirEdicao(combatente))}
                  >
                    {editando ? 'Fechar' : 'Editar'}
                  </button>
                </div>

                {editando && (
                  <form className="combatente-edicao" onSubmit={(evento) => salvarEdicao(evento, combatente.id)}>
                    <label className="campo">
                      <span>Nome</span>
                      <input
                        value={edicaoNome}
                        onChange={(evento) => setEdicaoNome(evento.target.value)}
                        maxLength={80}
                        required
                      />
                    </label>
                    <label className="campo campo-mini">
                      <span>PV total</span>
                      <input
                        type="number"
                        min={1}
                        max={LIMITE_MAXIMO_PV}
                        value={edicaoPv}
                        onChange={(evento) => setEdicaoPv(evento.target.value)}
                        required
                      />
                    </label>
                    <div className="combatente-edicao-acoes">
                      <button type="submit" className="botao-dnd-secundario pequeno">Salvar</button>
                      <button
                        type="button"
                        className="botao-dnd-secundario pequeno perigo"
                        onClick={() => remover(combatente)}
                      >
                        Remover da batalha
                      </button>
                    </div>
                  </form>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
