'use client';

import {
  useEffect,
  useRef,
  useState,
  useTransition,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { publicarCombate, type EstadoMesa } from './acoes-tempo-real';
import type { MapaCombate, TituloCenario, TokenCombate, TipoTokenCombate } from './dados-ficha';
import { useSocketMesa, type EventoCombate } from './tempo-real/conexao';

const LARGURA_PADRAO = 12;
const ALTURA_PADRAO = 8;
const estadoInicial: EstadoMesa = { situacao: 'inicial', mensagem: '' };

const CORES_CHAO = [
  { nome: 'Pedra', cor: '#6b7280' },
  { nome: 'Grama', cor: '#3f7d4e' },
  { nome: 'Terra', cor: '#6f4e37' },
  { nome: 'Areia', cor: '#c2a661' },
  { nome: 'Água', cor: '#2f6f9f' },
  { nome: 'Madeira', cor: '#8b5e3c' },
  { nome: 'Lava', cor: '#b33a2b' },
  { nome: 'Gelo', cor: '#7fb8c9' },
  { nome: 'Musgo', cor: '#4b6b3a' },
  { nome: 'Magia', cor: '#6d4fa3' },
  { nome: 'Escuro', cor: '#2d2a3a' },
];

const TAMANHOS_TITULO = [10, 12, 14, 16, 20, 24, 32, 40];
const COR_TITULO_PADRAO = '#f5e6b8';
const COR_CHAO_PADRAO = '#6b7280';

type Participante = { id: string; name: string };
type FerramentaCenario = 'selecionar' | 'chao' | 'borracha' | 'titulo';
type SelecaoCenario = { tipo: 'token' | 'titulo'; id: string } | null;

type EstadoCenario = {
  tokens: TokenCombate[];
  chao: Record<string, string>;
  titulos: TituloCenario[];
};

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

function primeiraCelulaLivre(
  tokens: TokenCombate[],
  titulos: TituloCenario[],
  largura: number,
  altura: number,
) {
  const ocupadas = new Set([
    ...tokens.map((token) => `${token.column}:${token.row}`),
    ...titulos.map((titulo) => `${titulo.column}:${titulo.row}`),
  ]);
  for (let linha = 0; linha < altura; linha += 1) {
    for (let coluna = 0; coluna < largura; coluna += 1) {
      if (!ocupadas.has(`${coluna}:${linha}`)) return { column: coluna, row: linha };
    }
  }
  return null;
}

function normalizarCenario(mapa: MapaCombate | null): EstadoCenario {
  return {
    tokens: mapa?.tokens ?? [],
    chao: mapa?.chao ?? {},
    titulos: mapa?.titulos ?? [],
  };
}

export function MapaCombate({ sessaoId, isOwner, mapa, participantes }: Props) {
  const socket = useSocketMesa();
  const [tokens, setTokens] = useState<TokenCombate[]>(mapa?.tokens ?? []);
  const [chao, setChao] = useState<Record<string, string>>(mapa?.chao ?? {});
  const [titulos, setTitulos] = useState<TituloCenario[]>(mapa?.titulos ?? []);
  const [selecao, setSelecao] = useState<SelecaoCenario>(null);
  const [ferramenta, setFerramenta] = useState<FerramentaCenario>('selecionar');
  const [corChao, setCorChao] = useState(COR_CHAO_PADRAO);
  const [rascunhoTitulo, setRascunhoTitulo] = useState({
    text: '',
    color: COR_TITULO_PADRAO,
    fonte: 14,
  });
  const [jogadorEscolhido, setJogadorEscolhido] = useState('');
  const [nomeInimigo, setNomeInimigo] = useState('');
  const [estado, setEstado] = useState<EstadoMesa>(estadoInicial);
  const [pendente, iniciar] = useTransition();
  const cenarioRef = useRef<EstadoCenario>(normalizarCenario(mapa));
  const pintandoRef = useRef(false);
  const pincelAlterouRef = useRef(false);

  const largura = mapa?.width ?? LARGURA_PADRAO;
  const altura = mapa?.height ?? ALTURA_PADRAO;

  useEffect(() => {
    const sincronizado = normalizarCenario(mapa);
    cenarioRef.current = sincronizado;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sincroniza com o estado vindo do servidor
    setTokens(sincronizado.tokens);
    setChao(sincronizado.chao);
    setTitulos(sincronizado.titulos);
  }, [mapa]);

  useEffect(() => {
    // O mestre é a fonte da edição; só os jogadores precisam receber o eco.
    if (!socket || isOwner) return;
    const aoCombate = (evento: EventoCombate) => {
      if (evento.sessaoId !== sessaoId) return;
      const sincronizado = normalizarCenario(evento.map);
      cenarioRef.current = sincronizado;
      setTokens(sincronizado.tokens);
      setChao(sincronizado.chao);
      setTitulos(sincronizado.titulos);
    };
    socket.on('mesa:combate', aoCombate);
    return () => {
      socket.off('mesa:combate', aoCombate);
    };
  }, [socket, sessaoId, isOwner]);

  function enviarCenario() {
    const atual = cenarioRef.current;
    iniciar(async () => {
      const resultado = await publicarCombate(sessaoId, atual);
      setEstado(resultado);
    });
  }

  function aplicarCenario(novo: EstadoCenario, publicar = true) {
    cenarioRef.current = novo;
    setTokens(novo.tokens);
    setChao(novo.chao);
    setTitulos(novo.titulos);
    if (publicar) enviarCenario();
  }

  useEffect(() => {
    function finalizarPintura() {
      if (!pintandoRef.current) return;
      pintandoRef.current = false;
      if (!pincelAlterouRef.current) return;
      pincelAlterouRef.current = false;
      const atual = cenarioRef.current;
      iniciar(async () => {
        const resultado = await publicarCombate(sessaoId, atual);
        setEstado(resultado);
      });
    }
    window.addEventListener('pointerup', finalizarPintura);
    window.addEventListener('pointercancel', finalizarPintura);
    return () => {
      window.removeEventListener('pointerup', finalizarPintura);
      window.removeEventListener('pointercancel', finalizarPintura);
    };
  }, [sessaoId, iniciar]);

  const tokenSelecionado = selecao?.tipo === 'token'
    ? tokens.find((token) => token.id === selecao.id) ?? null
    : null;
  const tituloSelecionado = selecao?.tipo === 'titulo'
    ? titulos.find((titulo) => titulo.id === selecao.id) ?? null
    : null;
  const jaNoMapa = new Set(tokens.map((token) => token.usuarioId).filter(Boolean));
  const disponiveis = participantes.filter((participante) => !jaNoMapa.has(participante.id));
  const cenarioVazio = tokens.length === 0 && titulos.length === 0 && Object.keys(chao).length === 0;

  function mudarFerramenta(nova: FerramentaCenario) {
    setFerramenta(nova);
    if (nova !== 'selecionar') setSelecao(null);
    setEstado(estadoInicial);
  }

  function escolherCor(cor: string) {
    setCorChao(cor);
    setFerramenta('chao');
    setSelecao(null);
    setEstado(estadoInicial);
  }

  function pintarCelula(coluna: number, linha: number) {
    if (!isOwner) return;
    const chave = `${coluna}:${linha}`;
    const atual = cenarioRef.current;
    if (ferramenta === 'borracha') {
      if (!(chave in atual.chao)) return;
      const novoChao = { ...atual.chao };
      delete novoChao[chave];
      pincelAlterouRef.current = true;
      aplicarCenario({ ...atual, chao: novoChao }, false);
      return;
    }
    if (ferramenta !== 'chao') return;
    if (atual.chao[chave] === corChao) return;
    pincelAlterouRef.current = true;
    aplicarCenario({ ...atual, chao: { ...atual.chao, [chave]: corChao } }, false);
  }

  function aoPressionarCelula(
    evento: ReactPointerEvent<HTMLButtonElement>,
    coluna: number,
    linha: number,
  ) {
    if (!isOwner || (ferramenta !== 'chao' && ferramenta !== 'borracha')) return;
    if (evento.button !== 0) return;
    evento.preventDefault();
    pintandoRef.current = true;
    pincelAlterouRef.current = false;
    pintarCelula(coluna, linha);
  }

  function aoEntrarCelula(coluna: number, linha: number) {
    if (!isOwner || !pintandoRef.current) return;
    if (ferramenta !== 'chao' && ferramenta !== 'borracha') return;
    pintarCelula(coluna, linha);
  }

  function clicarCelula(coluna: number, linha: number) {
    if (isOwner && (ferramenta === 'chao' || ferramenta === 'borracha')) return;

    const tokenDaCelula = tokens.find((token) => token.column === coluna && token.row === linha);
    if (tokenDaCelula) {
      setSelecao({ tipo: 'token', id: tokenDaCelula.id });
      return;
    }
    const tituloDaCelula = titulos.find((titulo) => titulo.column === coluna && titulo.row === linha);
    if (tituloDaCelula) {
      setSelecao({ tipo: 'titulo', id: tituloDaCelula.id });
      return;
    }
    if (!isOwner) return;

    if (ferramenta === 'titulo') {
      const texto = rascunhoTitulo.text.trim();
      if (!texto) {
        setEstado({
          situacao: 'erro',
          mensagem: 'Digite o texto do título no painel antes de clicar no cenário.',
        });
        return;
      }
      const atual = cenarioRef.current;
      const novo: TituloCenario = {
        id: crypto.randomUUID(),
        text: texto.slice(0, 120),
        column: coluna,
        row: linha,
        color: rascunhoTitulo.color,
        fonte: rascunhoTitulo.fonte,
      };
      aplicarCenario({ ...atual, titulos: [...atual.titulos, novo] });
      setSelecao({ tipo: 'titulo', id: novo.id });
      setFerramenta('selecionar');
      setRascunhoTitulo((atualTitulo) => ({ ...atualTitulo, text: '' }));
      setEstado(estadoInicial);
      return;
    }

    if (!selecao) return;
    const atual = cenarioRef.current;
    if (selecao.tipo === 'token') {
      const alvo = atual.tokens.find((token) => token.id === selecao.id);
      if (!alvo || (alvo.column === coluna && alvo.row === linha)) return;
      const novosTokens = atual.tokens.map((token) => (
        token.id === alvo.id ? { ...token, column: coluna, row: linha } : token
      ));
      aplicarCenario({ ...atual, tokens: novosTokens });
      setEstado(estadoInicial);
      return;
    }
    const alvo = atual.titulos.find((titulo) => titulo.id === selecao.id);
    if (!alvo || (alvo.column === coluna && alvo.row === linha)) return;
    const novosTitulos = atual.titulos.map((titulo) => (
      titulo.id === alvo.id ? { ...titulo, column: coluna, row: linha } : titulo
    ));
    aplicarCenario({ ...atual, titulos: novosTitulos });
    setEstado(estadoInicial);
  }

  function adicionarToken(token: Omit<TokenCombate, 'column' | 'row' | 'id'>) {
    const atual = cenarioRef.current;
    const celula = primeiraCelulaLivre(atual.tokens, atual.titulos, largura, altura);
    if (!celula) {
      setEstado({ situacao: 'erro', mensagem: 'O cenário está cheio. Remova algum token ou título para continuar.' });
      return;
    }
    const novo: TokenCombate = { ...token, id: crypto.randomUUID(), ...celula };
    aplicarCenario({ ...atual, tokens: [...atual.tokens, novo] });
    setSelecao({ tipo: 'token', id: novo.id });
    setFerramenta('selecionar');
    setEstado(estadoInicial);
  }

  function adicionarJogador() {
    const alvo = disponiveis.find((participante) => participante.id === jogadorEscolhido) ?? disponiveis[0];
    if (!alvo) {
      setEstado({ situacao: 'erro', mensagem: 'Todos os participantes já estão posicionados.' });
      return;
    }
    adicionarToken({ name: alvo.name.slice(0, 80), kind: 'jogador', usuarioId: alvo.id });
    setJogadorEscolhido('');
  }

  function adicionarInimigo() {
    const nome = nomeInimigo.trim();
    if (!nome) {
      setEstado({ situacao: 'erro', mensagem: 'Informe o nome do inimigo.' });
      return;
    }
    adicionarToken({ name: nome, kind: 'inimigo', usuarioId: null });
    setNomeInimigo('');
  }

  function removerSelecionado() {
    if (!selecao) return;
    const atual = cenarioRef.current;
    if (selecao.tipo === 'token') {
      aplicarCenario({ ...atual, tokens: atual.tokens.filter((token) => token.id !== selecao.id) });
    } else {
      aplicarCenario({ ...atual, titulos: atual.titulos.filter((titulo) => titulo.id !== selecao.id) });
    }
    setSelecao(null);
  }

  function limparCenario() {
    if (cenarioVazio) return;
    if (!window.confirm('Limpar tokens, chão e títulos do cenário?')) return;
    aplicarCenario({ tokens: [], chao: {}, titulos: [] });
    setSelecao(null);
  }

  function alterarTituloSelecionado(
    parcial: Partial<Pick<TituloCenario, 'text' | 'color' | 'fonte'>>,
    publicar = false,
  ) {
    if (!tituloSelecionado) return;
    const atual = cenarioRef.current;
    const novosTitulos = atual.titulos.map((titulo) => (
      titulo.id === tituloSelecionado.id ? { ...titulo, ...parcial } : titulo
    ));
    aplicarCenario({ ...atual, titulos: novosTitulos }, publicar);
  }

  function salvarTituloSelecionado() {
    if (!tituloSelecionado) return;
    const atualTitulo = cenarioRef.current.titulos.find((titulo) => titulo.id === tituloSelecionado.id);
    if (!atualTitulo?.text.trim()) {
      setEstado({ situacao: 'erro', mensagem: 'O título precisa de um texto.' });
      return;
    }
    setEstado(estadoInicial);
    enviarCenario();
  }

  const dicaSelecao = tokenSelecionado
    ? `Token selecionado: ${tokenSelecionado.name}. Clique numa célula vazia para mover.`
    : tituloSelecionado
      ? `Título selecionado: “${tituloSelecionado.text}”. Edite no painel ou clique numa célula vazia para mover.`
      : ferramenta === 'chao'
        ? 'Pintar chão: clique ou arraste sobre as células com a cor escolhida.'
        : ferramenta === 'borracha'
          ? 'Apagar chão: clique ou arraste para remover as cores das células.'
          : ferramenta === 'titulo'
            ? 'Título: digite o texto no painel e clique numa célula livre para posicionar.'
            : 'Use as ferramentas para pintar o chão, adicionar títulos ou selecione um token para mover.';

  const selecionadoId = selecao?.id ?? null;

  return (
    <section className="painel-dnd cenario-sessao" aria-labelledby="titulo-combate">
      <h2 id="titulo-combate">
        Cenário <span className="chip-status active">ao vivo</span>
      </h2>
      <p className="texto-dnd">
        {isOwner
          ? 'Monte o cenário como quiser: pinte o chão com cores, adicione títulos e posicione jogadores e inimigos. Cada mudança aparece em tempo real para os jogadores.'
          : 'O mestre monta o cenário com chão colorido, títulos, participantes e inimigos; o quadro atualiza sozinho.'}
      </p>

      <div className={isOwner ? 'cenario-construcao' : 'cenario-visualizacao'}>
        <div className="cenario-principal">
          {isOwner && (
            <>
              <div className="cenario-ferramentas" role="toolbar" aria-label="Ferramentas do cenário">
                <button
                  type="button"
                  className={`cenario-ferramenta${ferramenta === 'selecionar' ? ' ativa' : ''}`}
                  aria-pressed={ferramenta === 'selecionar'}
                  onClick={() => mudarFerramenta('selecionar')}
                >
                  ✥ Selecionar / mover
                </button>
                <button
                  type="button"
                  className={`cenario-ferramenta${ferramenta === 'chao' ? ' ativa' : ''}`}
                  aria-pressed={ferramenta === 'chao'}
                  onClick={() => mudarFerramenta('chao')}
                >
                  🖌️ Pintar chão
                </button>
                <button
                  type="button"
                  className={`cenario-ferramenta${ferramenta === 'borracha' ? ' ativa' : ''}`}
                  aria-pressed={ferramenta === 'borracha'}
                  onClick={() => mudarFerramenta('borracha')}
                >
                  🧽 Apagar chão
                </button>
                <button
                  type="button"
                  className={`cenario-ferramenta${ferramenta === 'titulo' ? ' ativa' : ''}`}
                  aria-pressed={ferramenta === 'titulo'}
                  onClick={() => mudarFerramenta('titulo')}
                >
                  🏷️ Adicionar título
                </button>
              </div>

              <div className="cenario-paleta" aria-label="Cores do chão">
                <span className="cenario-paleta-rotulo">Cor do chão</span>
                <div className="cenario-cores">
                  {CORES_CHAO.map((opcao) => (
                    <button
                      key={opcao.cor}
                      type="button"
                      className={`cenario-cor${ferramenta === 'chao' && corChao.toLowerCase() === opcao.cor.toLowerCase() ? ' ativa' : ''}`}
                      style={{ backgroundColor: opcao.cor }}
                      title={opcao.nome}
                      aria-label={`Pintar chão de ${opcao.nome}`}
                      aria-pressed={ferramenta === 'chao' && corChao.toLowerCase() === opcao.cor.toLowerCase()}
                      onClick={() => escolherCor(opcao.cor)}
                    />
                  ))}
                  <label className="cenario-cor-personalizada" title="Cor personalizada">
                    <input
                      type="color"
                      value={corChao}
                      aria-label="Escolher cor personalizada do chão"
                      onChange={(evento) => escolherCor(evento.target.value)}
                    />
                    <span>Personalizada</span>
                  </label>
                </div>
              </div>
            </>
          )}

          <div className="quadro-combate">
            <div
              className={isOwner ? 'grade-combate modo-construcao' : 'grade-combate somente-leitura'}
              style={{ gridTemplateColumns: `repeat(${largura}, minmax(0, 1fr))` }}
            >
              {Array.from({ length: altura }, (_, linha) =>
                Array.from({ length: largura }, (_, coluna) => {
                  const chave = `${coluna}:${linha}`;
                  const token = tokens.find((item) => item.column === coluna && item.row === linha);
                  const titulo = titulos.find((item) => item.column === coluna && item.row === linha);
                  const corCelula = chao[chave];
                  const posicao = `coluna ${coluna + 1}, linha ${linha + 1}`;
                  const selecionada = (token && selecao?.tipo === 'token' && selecionadoId === token.id)
                    || (titulo && selecao?.tipo === 'titulo' && selecionadoId === titulo.id);
                  const classes = [
                    'celula-combate',
                    corCelula ? 'com-chao' : '',
                    token ? `token-${token.kind}` : '',
                    titulo ? 'celula-com-titulo' : '',
                    selecionada ? 'selecionada' : '',
                  ].filter(Boolean).join(' ');
                  const descricao = token
                    ? `${token.name} em ${posicao}`
                    : titulo
                      ? `Título “${titulo.text}” em ${posicao}`
                      : corCelula
                        ? `Célula com chão em ${posicao}`
                        : `Célula vazia em ${posicao}`;
                  return (
                    <button
                      key={chave}
                      type="button"
                      className={classes}
                      style={corCelula ? { backgroundColor: corCelula } : undefined}
                      onClick={() => clicarCelula(coluna, linha)}
                      onPointerDown={(evento) => aoPressionarCelula(evento, coluna, linha)}
                      onPointerEnter={() => aoEntrarCelula(coluna, linha)}
                      title={token ? `${token.name} (${posicao})` : titulo ? `Título: ${titulo.text} (${posicao})` : posicao}
                      aria-label={descricao}
                      aria-pressed={selecionada || undefined}
                    >
                      {token && (
                        <span className="token-celula" aria-hidden="true">{iniciais(token.name)}</span>
                      )}
                      {titulo && (
                        <span
                          className={`titulo-cenario${selecionada ? ' selecionado' : ''}`}
                          style={{
                            color: titulo.color ?? COR_TITULO_PADRAO,
                            fontSize: `${titulo.fonte ?? 14}px`,
                          } as CSSProperties}
                        >
                          {titulo.text}
                        </span>
                      )}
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

          {!isOwner && tokens.length === 0 && titulos.length === 0 && Object.keys(chao).length === 0 && (
            <div className="estado-vazio">
              <strong>Nenhum elemento no cenário.</strong>
              <span>Aguarde o mestre montar o cenário.</span>
            </div>
          )}

          {isOwner && (
            <div className="acoes-formulario combate-acoes cenario-acoes">
              <span className="texto-dnd">{dicaSelecao}</span>
              <div className="combate-botoes">
                <button
                  type="button"
                  className="botao-dnd-secundario"
                  onClick={() => setSelecao(null)}
                  disabled={!selecao}
                >
                  Soltar seleção
                </button>
                <button
                  type="button"
                  className="botao-dnd-secundario perigo"
                  onClick={removerSelecionado}
                  disabled={!selecao || pendente}
                >
                  {selecao?.tipo === 'titulo' ? 'Remover título' : 'Remover token'}
                </button>
                <button
                  type="button"
                  className="botao-dnd-secundario perigo"
                  onClick={limparCenario}
                  disabled={cenarioVazio || pendente}
                >
                  Limpar cenário
                </button>
              </div>
            </div>
          )}

          <p className={`aviso ${estado.situacao}`} aria-live="polite">
            {estado.mensagem || (isOwner && pendente ? 'Sincronizando…' : '')}
          </p>
        </div>

        {isOwner && (
          <aside className="cenario-painel" aria-label="Painel do cenário">
            <section className="cenario-painel-secao" aria-labelledby="titulo-painel-titulos">
              <h3 id="titulo-painel-titulos">Títulos</h3>
              {tituloSelecionado ? (
                <>
                  <p className="texto-dnd cenario-painel-dica">
                    Editando o título selecionado. As alterações são salvas ao sair do campo.
                  </p>
                  <label className="campo">
                    <span>Texto do título</span>
                    <input
                      value={tituloSelecionado.text}
                      maxLength={120}
                      placeholder="Ex.: Taverna, Rio, Portão norte"
                      onChange={(evento) => alterarTituloSelecionado({ text: evento.target.value })}
                      onBlur={salvarTituloSelecionado}
                    />
                  </label>
                  <div className="cenario-titulo-estilo">
                    <label className="campo cenario-campo-cor">
                      <span>Cor</span>
                      <input
                        type="color"
                        value={tituloSelecionado.color ?? COR_TITULO_PADRAO}
                        onChange={(evento) => alterarTituloSelecionado({ color: evento.target.value })}
                        onBlur={salvarTituloSelecionado}
                      />
                    </label>
                    <label className="campo">
                      <span>Tamanho (px)</span>
                      <select
                        value={tituloSelecionado.fonte ?? 14}
                        onChange={(evento) => {
                          alterarTituloSelecionado({ fonte: Number(evento.target.value) });
                          salvarTituloSelecionado();
                        }}
                      >
                        {TAMANHOS_TITULO.map((tamanho) => (
                          <option key={tamanho} value={tamanho}>{tamanho}px</option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <p className="texto-dnd cenario-painel-dica">
                    Clique numa célula vazia do quadro para mover o título.
                  </p>
                </>
              ) : ferramenta === 'titulo' ? (
                <>
                  <label className="campo">
                    <span>Texto do novo título</span>
                    <input
                      value={rascunhoTitulo.text}
                      maxLength={120}
                      placeholder="Ex.: Taverna, Rio, Portão norte"
                      onChange={(evento) => setRascunhoTitulo((atual) => ({
                        ...atual,
                        text: evento.target.value,
                      }))}
                    />
                  </label>
                  <div className="cenario-titulo-estilo">
                    <label className="campo cenario-campo-cor">
                      <span>Cor</span>
                      <input
                        type="color"
                        value={rascunhoTitulo.color}
                        onChange={(evento) => setRascunhoTitulo((atual) => ({
                          ...atual,
                          color: evento.target.value,
                        }))}
                      />
                    </label>
                    <label className="campo">
                      <span>Tamanho (px)</span>
                      <select
                        value={rascunhoTitulo.fonte}
                        onChange={(evento) => setRascunhoTitulo((atual) => ({
                          ...atual,
                          fonte: Number(evento.target.value),
                        }))}
                      >
                        {TAMANHOS_TITULO.map((tamanho) => (
                          <option key={tamanho} value={tamanho}>{tamanho}px</option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <p className="texto-dnd cenario-painel-dica">
                    Digite o texto acima e clique numa célula livre do quadro para posicionar.
                  </p>
                </>
              ) : (
                <p className="texto-dnd cenario-painel-dica">
                  Selecione um título no quadro para editar ou use a ferramenta{' '}
                  <strong>Adicionar título</strong> para criar um novo.
                </p>
              )}
              {titulos.length > 0 && (
                <ul className="cenario-lista-titulos">
                  {titulos.map((titulo) => (
                    <li key={titulo.id}>
                      <button
                        type="button"
                        className={titulo.id === tituloSelecionado?.id ? 'ativo' : undefined}
                        onClick={() => {
                          setFerramenta('selecionar');
                          setSelecao({ tipo: 'titulo', id: titulo.id });
                        }}
                      >
                        <span
                          className="cenario-lista-titulo-cor"
                          style={{ backgroundColor: titulo.color ?? COR_TITULO_PADRAO }}
                          aria-hidden="true"
                        />
                        <span className="cenario-lista-titulo-texto">{titulo.text || 'Sem texto'}</span>
                        <small>{titulo.column + 1}:{titulo.row + 1}</small>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="cenario-painel-secao" aria-labelledby="titulo-painel-tokens">
              <h3 id="titulo-painel-tokens">Tokens</h3>
              <div className="cenario-token-adicionar">
                <label className="campo">
                  <span>Jogador</span>
                  <select
                    value={jogadorEscolhido}
                    onChange={(evento) => setJogadorEscolhido(evento.target.value)}
                    disabled={disponiveis.length === 0}
                  >
                    {disponiveis.length === 0 ? (
                      <option value="">Todos já estão no cenário</option>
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
              <div className="cenario-token-adicionar">
                <label className="campo">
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

              {tokens.length > 0 ? (
                <ul className="lista-tokens-combate cenario-lista-tokens">
                  {tokens.map((token) => (
                    <li key={token.id} className={`token-lista token-${token.kind}`}>
                      <span className="token-ponto" aria-hidden="true">{iniciais(token.name)}</span>
                      <span className="nome">{token.name}</span>
                      <span className="posicao">{rotuloTipo(token.kind)} · {token.column + 1}:{token.row + 1}</span>
                      <button
                        type="button"
                        className="botao-dnd-secundario pequeno"
                        onClick={() => {
                          setFerramenta('selecionar');
                          setSelecao({ tipo: 'token', id: token.id });
                        }}
                      >
                        {tokenSelecionado?.id === token.id ? 'Selecionado' : 'Selecionar'}
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="texto-dnd cenario-painel-dica">Nenhum token no cenário ainda.</p>
              )}
            </section>
          </aside>
        )}
      </div>
    </section>
  );
}
