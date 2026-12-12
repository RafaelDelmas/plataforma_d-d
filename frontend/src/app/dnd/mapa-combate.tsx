'use client';

import { useEffect, useState, useTransition } from 'react';
import { publicarCombate, type EstadoMesa } from './acoes-tempo-real';
import type { MapaCombate, TokenCombate, TipoTokenCombate } from './dados-ficha';
import { useSocketMesa, type EventoCombate } from './tempo-real/conexao';

const LARGURA_PADRAO = 12;
const ALTURA_PADRAO = 8;
const estadoInicial: EstadoMesa = { situacao: 'inicial', mensagem: '' };

type Participante = { id: string; name: string };

type Props = {
  sessaoId: string;
  isOwner: boolean;
  mapa: MapaCombate | null;
  participantes: Participante[];
};

function iniciais(nome: string) {
  const partes = nome.trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return '?';
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
  return `${partes[0][0]}${partes[partes.length - 1][0]}`.toUpperCase();
}

function rotuloTipo(tipo: TipoTokenCombate) {
  if (tipo === 'jogador') return 'Jogador';
  if (tipo === 'aliado') return 'Aliado';
  return 'Inimigo';
}

function primeiraCelulaLivre(tokens: TokenCombate[], largura: number, altura: number) {
  const ocupadas = new Set(tokens.map((token) => `${token.column}:${token.row}`));
  for (let linha = 0; linha < altura; linha += 1) {
    for (let coluna = 0; coluna < largura; coluna += 1) {
      if (!ocupadas.has(`${coluna}:${linha}`)) return { column: coluna, row: linha };
    }
  }
  return null;
}

export function MapaCombate({ sessaoId, isOwner, mapa, participantes }: Props) {
  const socket = useSocketMesa();
  const [tokens, setTokens] = useState<TokenCombate[]>(mapa?.tokens ?? []);
  const [selecionadoId, setSelecionadoId] = useState<string | null>(null);
  const [jogadorEscolhido, setJogadorEscolhido] = useState('');
  const [nomeInimigo, setNomeInimigo] = useState('');
  const [estado, setEstado] = useState<EstadoMesa>(estadoInicial);
  const [pendente, iniciar] = useTransition();

  const largura = mapa?.width ?? LARGURA_PADRAO;
  const altura = mapa?.height ?? ALTURA_PADRAO;

  useEffect(() => {
    setTokens(mapa?.tokens ?? []);
  }, [mapa]);

  useEffect(() => {
    // O mestre é a fonte da edição; só os jogadores precisam receber o eco.
    if (!socket || isOwner) return;
    const aoCombate = (evento: EventoCombate) => {
      if (evento.sessaoId !== sessaoId) return;
      setTokens(evento.map.tokens);
    };
    socket.on('mesa:combate', aoCombate);
    return () => {
      socket.off('mesa:combate', aoCombate);
    };
  }, [socket, sessaoId, isOwner]);

  const selecionado = tokens.find((token) => token.id === selecionadoId) ?? null;
  const jaNoMapa = new Set(tokens.map((token) => token.usuarioId).filter(Boolean));
  const disponiveis = participantes.filter((participante) => !jaNoMapa.has(participante.id));

  function publicar(novos: TokenCombate[]) {
    setTokens(novos);
    iniciar(async () => {
      const resultado = await publicarCombate(sessaoId, novos);
      setEstado(resultado);
    });
  }

  function adicionar(token: Omit<TokenCombate, 'column' | 'row' | 'id'>) {
    const celula = primeiraCelulaLivre(tokens, largura, altura);
    if (!celula) {
      setEstado({ situacao: 'erro', mensagem: 'O mapa está cheio. Remova algum token para continuar.' });
      return;
    }
    const novo: TokenCombate = { ...token, id: crypto.randomUUID(), ...celula };
    publicar([...tokens, novo]);
    setSelecionadoId(novo.id);
    setEstado(estadoInicial);
  }

  function adicionarJogador() {
    const alvo = disponiveis.find((participante) => participante.id === jogadorEscolhido) ?? disponiveis[0];
    if (!alvo) {
      setEstado({ situacao: 'erro', mensagem: 'Todos os participantes já estão posicionados.' });
      return;
    }
    adicionar({ name: alvo.name.slice(0, 80), kind: 'jogador', usuarioId: alvo.id });
    setJogadorEscolhido('');
  }

  function adicionarInimigo() {
    const nome = nomeInimigo.trim();
    if (!nome) {
      setEstado({ situacao: 'erro', mensagem: 'Informe o nome do inimigo.' });
      return;
    }
    adicionar({ name: nome, kind: 'inimigo', usuarioId: null });
    setNomeInimigo('');
  }

  function moverPara(coluna: number, linha: number) {
    if (!selecionado) return;
    if (coluna < 0 || coluna >= largura || linha < 0 || linha >= altura) return;
    const ocupada = tokens.some(
      (token) => token.id !== selecionado.id && token.column === coluna && token.row === linha,
    );
    if (ocupada) return;
    if (selecionado.column === coluna && selecionado.row === linha) return;
    publicar(tokens.map((token) => (
      token.id === selecionado.id ? { ...token, column: coluna, row: linha } : token
    )));
  }

  function clicarCelula(coluna: number, linha: number) {
    const tokenDaCelula = tokens.find((token) => token.column === coluna && token.row === linha);
    if (tokenDaCelula) {
      setSelecionadoId(tokenDaCelula.id);
      return;
    }
    if (isOwner && selecionado) moverPara(coluna, linha);
  }

  function removerSelecionado() {
    if (!selecionado) return;
    publicar(tokens.filter((token) => token.id !== selecionado.id));
    setSelecionadoId(null);
  }

  function limparMapa() {
    publicar([]);
    setSelecionadoId(null);
  }

  return (
    <section className="painel-dnd" aria-labelledby="titulo-combate">
      <h2 id="titulo-combate">
        Mapa de combate <span className="chip-status active">ao vivo</span>
      </h2>
      <p className="texto-dnd">
        {isOwner
          ? 'Posicione jogadores e inimigos. Cada movimento aparece em tempo real para os jogadores.'
          : 'O mestre posiciona os participantes e inimigos; o quadro atualiza sozinho.'}
      </p>

      {isOwner && (
        <div className="combate-controles">
          <div className="combate-grupo">
            <label className="campo combate-campo">
              <span>Jogador</span>
              <select
                value={jogadorEscolhido}
                onChange={(evento) => setJogadorEscolhido(evento.target.value)}
                disabled={disponiveis.length === 0}
              >
                {disponiveis.length === 0 ? (
                  <option value="">Todos já estão no mapa</option>
                ) : (
                  <>
                    <option value="">Escolha um jogador</option>
                    {disponiveis.map((participante) => (
                      <option key={participante.id} value={participante.id}>{participante.name}</option>
                    ))}
                  </>
                )}
              </select>
            </label>
            <button
              type="button"
              className="botao-dnd-secundario"
              onClick={adicionarJogador}
              disabled={disponiveis.length === 0}
            >
              + Colocar jogador
            </button>
          </div>

          <div className="combate-grupo">
            <label className="campo combate-campo">
              <span>Inimigo</span>
              <input
                value={nomeInimigo}
                maxLength={80}
                placeholder="Ex.: Goblin arqueiro"
                onChange={(evento) => setNomeInimigo(evento.target.value)}
                onKeyDown={(evento) => {
                  if (evento.key === 'Enter') {
                    evento.preventDefault();
                    adicionarInimigo();
                  }
                }}
              />
            </label>
            <button type="button" className="botao-dnd-secundario" onClick={adicionarInimigo}>
              + Adicionar inimigo
            </button>
          </div>
        </div>
      )}

      <div className="quadro-combate">
        <div
          className={isOwner ? 'grade-combate' : 'grade-combate somente-leitura'}
          style={{ gridTemplateColumns: `repeat(${largura}, minmax(2rem, 1fr))` }}
        >
          {Array.from({ length: altura }, (_, linha) =>
            Array.from({ length: largura }, (_, coluna) => {
              const token = tokens.find((item) => item.column === coluna && item.row === linha);
              const posicao = `coluna ${coluna + 1}, linha ${linha + 1}`;
              return (
                <button
                  key={`${coluna}:${linha}`}
                  type="button"
                  className={token ? `celula-combate token-${token.kind}` : 'celula-combate'}
                  onClick={() => clicarCelula(coluna, linha)}
                  title={token ? `${token.name} (${posicao})` : posicao}
                  aria-label={token ? `${token.name} em ${posicao}` : `Célula vazia em ${posicao}`}
                  aria-pressed={token ? token.id === selecionadoId : undefined}
                >
                  {token && <span aria-hidden="true">{iniciais(token.name)}</span>}
                </button>
              );
            }),
          )}
        </div>
      </div>

      <div className="combate-legenda">
        <span className="legenda-combate jogador">Jogador</span>
        <span className="legenda-combate inimigo">Inimigo</span>
        <span className="legenda-combate aliado">Aliado</span>
      </div>

      {tokens.length > 0 && (
        <ul className="lista-tokens-combate">
          {tokens.map((token) => (
            <li key={token.id} className={`token-lista token-${token.kind}`}>
              <span className="token-ponto" aria-hidden="true">{iniciais(token.name)}</span>
              <span className="nome">{token.name}</span>
              <span className="posicao">{rotuloTipo(token.kind)} · {token.column + 1}:{token.row + 1}</span>
              {isOwner && (
                <button
                  type="button"
                  className="botao-dnd-secundario pequeno"
                  onClick={() => setSelecionadoId(token.id)}
                >
                  Selecionar
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {tokens.length === 0 && (
        <div className="estado-vazio">
          <strong>Nenhum token no mapa.</strong>
          <span>{isOwner ? 'Coloque os jogadores e os inimigos para começar.' : 'Aguarde o mestre posicionar o grupo.'}</span>
        </div>
      )}

      {isOwner && (
        <div className="acoes-formulario combate-acoes">
          <span className="texto-dnd">
            {selecionado
              ? `Selecionado: ${selecionado.name}. Clique numa célula vazia para mover.`
              : 'Clique num token para selecionar e em outra célula para mover.'}
          </span>
          <div className="combate-botoes">
            <button
              type="button"
              className="botao-dnd-secundario"
              onClick={() => setSelecionadoId(null)}
              disabled={!selecionado}
            >
              Soltar seleção
            </button>
            <button
              type="button"
              className="botao-dnd-secundario perigo"
              onClick={removerSelecionado}
              disabled={!selecionado}
            >
              Remover token
            </button>
            <button
              type="button"
              className="botao-dnd-secundario perigo"
              onClick={limparMapa}
              disabled={tokens.length === 0 || pendente}
            >
              Limpar mapa
            </button>
          </div>
        </div>
      )}

      <p className={`aviso ${estado.situacao}`} aria-live="polite">
        {estado.mensagem || (isOwner && pendente ? 'Sincronizando…' : '')}
      </p>
    </section>
  );
}
