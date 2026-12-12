'use client';

import {
  useActionState,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { salvarMapaPessoal, type EstadoMapaPessoal } from '../acoes-mapas';
import { salvarMapaAventura } from '../../aventuras/acoes-mapas';
import type {
  DestinoElemento,
  ElementoMapa,
  IconeMapa,
  ReferenciaElemento,
  SpritePersonalizado,
} from '../../dados-ficha';
import type { CriaturaBestiario } from '../../dados-bestiario';
import { glifoDe, iconesMapa, rotuloDe } from '../../icones-mapa';
import { titulosMapa, tipoTituloPorChave } from '../../titulos-mapa';
import { RosaVentos } from '../../rosa-ventos';
import { GerenciadorSpritesMapa } from './gerenciador-sprites-mapa';

const estadoInicial: EstadoMapaPessoal = { situacao: 'inicial', mensagem: '' };
const CELULA_BASE = 40;
const ZOOM_MIN = 0.2;
const ZOOM_MAX = 6;

/** Dados mínimos que o editor precisa de um mapa (pessoal ou de aventura). */
export type MapaEditavel = {
  id: string;
  name: string;
  chao: Record<string, string>;
  elements: ElementoMapa[];
};

/** Contexto extra quando o mapa pertence a uma aventura. */
export type OpcoesMapaAventura = {
  aventuraId: string;
  entidades: { id: string; name: string }[];
  criaturas: CriaturaBestiario[];
  mapas: { id: string; name: string }[];
};

function codigoReferencia(referencia: ReferenciaElemento | null | undefined) {
  if (!referencia) return '';
  return `${referencia.tipo}|${referencia.id}`;
}

function referenciaDoCodigo(
  codigo: string,
  entidades: { id: string; name: string }[],
  criaturas: CriaturaBestiario[],
): ReferenciaElemento | null {
  if (!codigo) return null;
  const separador = codigo.indexOf('|');
  if (separador < 0) return null;
  const tipo = codigo.slice(0, separador);
  const id = codigo.slice(separador + 1);
  if (tipo === 'entidade') {
    const entidade = entidades.find((item) => item.id === id);
    return entidade ? { tipo: 'entidade', id: entidade.id, nome: entidade.name } : null;
  }
  if (tipo === 'criatura') {
    const criatura = criaturas.find((item) => (item.id ?? `base:${item.nome}`) === id);
    return criatura ? { tipo: 'criatura', id, nome: criatura.nome } : null;
  }
  return null;
}

function codigoCriatura(criatura: CriaturaBestiario) {
  return `criatura|${criatura.id ?? `base:${criatura.nome}`}`;
}

type Modo =
  | 'selecao'
  | 'pincel-chao'
  | 'borracha-chao'
  | 'colocar-sprite'
  | 'colocar-titulo';

const MODOS: { chave: Modo; rotulo: string; dica: string }[] = [
  { chave: 'selecao', rotulo: 'Selecionar / Mover', dica: 'Clique num elemento para selecionar; arraste para mover; Delete remove.' },
  { chave: 'pincel-chao', rotulo: 'Pincel de chão', dica: 'Escolha uma cor e arraste nos quadrados para pintar o chão.' },
  { chave: 'borracha-chao', rotulo: 'Borrar chão', dica: 'Arraste para remover o chão pintado, sprites e títulos.' },
  { chave: 'colocar-sprite', rotulo: 'Colocar sprite', dica: 'Clique numa célula para colocar monstro, aliado, baú, porta, armadilha ou marcador.' },
  { chave: 'colocar-titulo', rotulo: 'Colocar título', dica: 'Clique numa célula para colocar um título pré-pronto com cor.' },
];

function chaveCelula(coluna: number, linha: number) {
  return `${coluna}:${linha}`;
}

function lerChaveCelula(chave: string) {
  const [c, r] = chave.split(':').map(Number);
  return { coluna: c, linha: r };
}

export function EditorMapaPessoal({
  mapa,
  aventura,
}: {
  mapa: MapaEditavel;
  aventura?: OpcoesMapaAventura;
}) {
  const [chao, setChao] = useState<Record<string, string>>(mapa.chao ?? {});
  const [elementos, setElementos] = useState<ElementoMapa[]>(mapa.elements);
  const [modo, setModo] = useState<Modo>('selecao');
  const [corChao, setCorChao] = useState('#8b4513');
  const [spriteIcon, setSpriteIcon] = useState<IconeMapa>('monstro');
  const [spriteCustom, setSpriteCustom] = useState<SpritePersonalizado | null>(null);
  const [tituloChave, setTituloChave] = useState(titulosMapa[0].chave);
  const [tituloCor, setTituloCor] = useState(titulosMapa[0].corPadrao);
  const [tituloTexto, setTituloTexto] = useState(titulosMapa[0].textoPadrao);
  const [tituloFonte, setTituloFonte] = useState(18);
  const [selecionadoId, setSelecionadoId] = useState<string | null>(null);
  const [panX, setPanX] = useState(0);
  const [panY, setPanY] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [mouseCelula, setMouseCelula] = useState<{ coluna: number; linha: number } | null>(null);
  const acaoSalvar: (estado: EstadoMapaPessoal, formulario: FormData) => Promise<EstadoMapaPessoal> =
    aventura ? salvarMapaAventura : salvarMapaPessoal;
  const [estado, enviar, pendente] = useActionState(acaoSalvar, estadoInicial);

  const containerRef = useRef<HTMLDivElement>(null);
  const quadroRef = useRef<HTMLDivElement>(null);

  // Ctrl/Cmd + rodinha = zoom; rodinha pura = navega na vertical.
  // Listener nativo com passive: false porque o onWheel do React é passivo
  // e o preventDefault seria ignorado (o navegador daria zoom na página inteira).
  useEffect(() => {
    const area = containerRef.current;
    if (!area) return;
    const aoRolar = (evento: WheelEvent) => {
      evento.preventDefault();
      if (evento.ctrlKey || evento.metaKey) {
        const direcao = evento.deltaY > 0 ? -0.2 : 0.2;
        setZoom((z) => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, z + direcao)));
      } else {
        setPanY((p) => p + evento.deltaY);
      }
    };
    area.addEventListener('wheel', aoRolar, { passive: false });
    return () => area.removeEventListener('wheel', aoRolar);
  }, []);

  // Delete/Backspace remove o elemento selecionado (ignorado dentro de campos de texto).
  useEffect(() => {
    if (!selecionadoId) return;
    const aoTeclar = (evento: KeyboardEvent) => {
      if (evento.key !== 'Delete' && evento.key !== 'Backspace') return;
      const alvo = evento.target as HTMLElement | null;
      if (
        alvo &&
        (alvo.tagName === 'INPUT' ||
          alvo.tagName === 'TEXTAREA' ||
          alvo.tagName === 'SELECT' ||
          alvo.isContentEditable)
      ) {
        return;
      }
      evento.preventDefault();
      setElementos((atual) => atual.filter((e) => e.id !== selecionadoId));
      setSelecionadoId(null);
    };
    window.addEventListener('keydown', aoTeclar);
    return () => window.removeEventListener('keydown', aoTeclar);
  }, [selecionadoId]);
  const arrastoRef = useRef<{ id: string; colunaInicial: number; linhaInicial: number } | null>(null);
  const ultimaPintadaRef = useRef<string | null>(null);

  const selecionado = elementos.find((e) => e.id === selecionadoId) ?? null;
  const outrosMapas = aventura ? aventura.mapas.filter((item) => item.id !== mapa.id) : [];

  const atualizarSelecionado = (alteracoes: Partial<ElementoMapa>) => {
    if (!selecionadoId) return;
    setElementos((atual) =>
      atual.map((el) => (el.id === selecionadoId ? { ...el, ...alteracoes } : el)),
    );
  };

  const extensao = useMemo(() => {
    const celulas = [
      ...Object.keys(chao).map(lerChaveCelula),
      ...elementos.map((e) => ({ coluna: e.column, linha: e.row })),
    ];
    if (celulas.length === 0) {
      return { minCol: 0, maxCol: 20, minRow: 0, maxRow: 12 };
    }
    const minCol = Math.min(0, ...celulas.map((c) => c.coluna));
    const maxCol = Math.max(0, ...celulas.map((c) => c.coluna));
    const minRow = Math.min(0, ...celulas.map((c) => c.linha));
    const maxRow = Math.max(0, ...celulas.map((c) => c.linha));
    return { minCol, maxCol, minRow, maxRow };
  }, [chao, elementos]);

  const tamanhoCelula = CELULA_BASE * zoom;
  const margem = 6;
  const larguraMundo = Math.max(
    (extensao.maxCol - extensao.minCol + 1 + margem * 2) * CELULA_BASE,
    600,
  );
  const alturaMundo = Math.max(
    (extensao.maxRow - extensao.minRow + 1 + margem * 2) * CELULA_BASE,
    400,
  );

  const celulaDoMouse = useCallback(
    (clienteX: number, clienteY: number) => {
      const el = containerRef.current;
      if (!el) return null;
      const rect = el.getBoundingClientRect();
      const telaX = clienteX - rect.left;
      const telaY = clienteY - rect.top;
      const mundoX = (telaX - panX) / zoom;
      const mundoY = (telaY - panY) / zoom;
      return {
        coluna: Math.floor(mundoX / CELULA_BASE),
        linha: Math.floor(mundoY / CELULA_BASE),
      };
    },
    [panX, panY, zoom],
  );

  const pintarCelula = useCallback(
    (coluna: number, linha: number) => {
      const chave = chaveCelula(coluna, linha);
      if (ultimaPintadaRef.current === chave) return;
      ultimaPintadaRef.current = chave;
      if (modo === 'pincel-chao') {
        setChao((atual) => ({ ...atual, [chave]: corChao }));
      } else if (modo === 'borracha-chao') {
        setChao((atual) => {
          const copia = { ...atual };
          delete copia[chave];
          return copia;
        });
        const naCelula = elementos.find((e) => e.column === coluna && e.row === linha);
        if (naCelula) {
          setElementos((atual) => atual.filter((e) => e.id !== naCelula.id));
          if (selecionadoId === naCelula.id) setSelecionadoId(null);
        }
      }
    },
    [modo, corChao, elementos, selecionadoId],
  );

  const selecionar = (id: string | null) => {
    setSelecionadoId(id);
    arrastoRef.current = null;
    ultimaPintadaRef.current = null;
  };

  const colocarElemento = useCallback(
    (coluna: number, linha: number) => {
      const existente = elementos.find(
        (e) => e.column === coluna && e.row === linha,
      );
      if (existente) {
        selecionar(existente.id);
        return;
      }
      if (modo === 'colocar-sprite') {
        const custom = spriteCustom;
        const novo: ElementoMapa = {
          id: crypto.randomUUID(),
          name: custom ? custom.name : rotuloDe(spriteIcon),
          tipo: 'sprite',
          icon: custom ? null : spriteIcon,
          spriteId: custom ? custom.id : null,
          cor: null,
          titulo: null,
          fonte: null,
          column: coluna,
          row: linha,
          hpCurrent: 10,
          hpMax: 10,
          loot: null,
          attacks: null,
          notes: null,
        };
        setElementos((atual) => [...atual, novo]);
        selecionar(novo.id);
      } else if (modo === 'colocar-titulo') {
        const texto = tituloTexto.trim() || (tipoTituloPorChave(tituloChave)?.textoPadrao ?? 'Título');
        const novo: ElementoMapa = {
          id: crypto.randomUUID(),
          name: texto,
          tipo: 'titulo',
          icon: null,
          spriteId: null,
          cor: tituloCor,
          titulo: texto,
          fonte: tituloFonte,
          column: coluna,
          row: linha,
          hpCurrent: null,
          hpMax: null,
          loot: null,
          attacks: null,
          notes: null,
        };
        setElementos((atual) => [...atual, novo]);
        selecionar(novo.id);
      }
    },
    [modo, spriteIcon, spriteCustom, tituloChave, tituloCor, tituloTexto, tituloFonte, elementos],
  );

  const moverSelecionado = useCallback(
    (coluna: number, linha: number) => {
      if (!selecionadoId) return;
      setElementos((atual) =>
        atual.map((el) =>
          el.id === selecionadoId ? { ...el, column: coluna, row: linha } : el,
        ),
      );
    },
    [selecionadoId],
  );

  const zoomPara = (novoZoom: number) => {
    setZoom((z) => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, z + novoZoom)));
  };

  const alternarTelaCheia = () => {
    const quadro = quadroRef.current;
    if (!quadro) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen();
      return;
    }
    void quadro.requestFullscreen?.();
  };

  /**
   * Navegação (pan) robusta: usa listeners na janela para continuar movendo a
   * câmera mesmo quando o ponteiro sai do quadro.
   */
  const iniciarPan = (clientX: number, clientY: number) => {
    const inicio = { x: clientX, y: clientY, panX, panY };
    const mover = (evento: MouseEvent) => {
      setPanX(inicio.panX + (evento.clientX - inicio.x));
      setPanY(inicio.panY + (evento.clientY - inicio.y));
    };
    const soltar = () => {
      window.removeEventListener('mousemove', mover);
      window.removeEventListener('mouseup', soltar);
    };
    window.addEventListener('mousemove', mover);
    window.addEventListener('mouseup', soltar);
  };

  const onMouseDown = (evento: React.MouseEvent) => {
    // Botão direito (e botão do meio) sempre navegam pela câmera.
    if (evento.button === 2 || evento.button === 1) {
      evento.preventDefault();
      iniciarPan(evento.clientX, evento.clientY);
      return;
    }
    // Ctrl forçará o comportamento de selecionar / mover independentemente da ferramenta ativa.
    const modoEfetivo = evento.ctrlKey ? 'selecao' : modo;
    ultimaPintadaRef.current = null;
    const celula = celulaDoMouse(evento.clientX, evento.clientY);
    if (!celula) return;

    if (modoEfetivo === 'pincel-chao' || modoEfetivo === 'borracha-chao') {
      pintarCelula(celula.coluna, celula.linha);
    } else if (modoEfetivo === 'colocar-sprite' || modoEfetivo === 'colocar-titulo') {
      colocarElemento(celula.coluna, celula.linha);
    } else {
      const clicado = elementos.find(
        (e) => e.column === celula.coluna && e.row === celula.linha,
      );
      if (clicado) {
        selecionar(clicado.id);
        arrastoRef.current = {
          id: clicado.id,
          colunaInicial: clicado.column,
          linhaInicial: clicado.row,
        };
      } else {
        selecionar(null);
        // Arrastar o fundo do quadro também move a câmera.
        iniciarPan(evento.clientX, evento.clientY);
      }
    }
  };

  const onMouseMove = (evento: React.MouseEvent) => {
    setMouseCelula(celulaDoMouse(evento.clientX, evento.clientY));

    if (arrastoRef.current && selecionadoId) {
      const celula = celulaDoMouse(evento.clientX, evento.clientY);
      if (celula) moverSelecionado(celula.coluna, celula.linha);
      return;
    }

    if ((modo === 'pincel-chao' || modo === 'borracha-chao') && evento.buttons === 1) {
      const celula = celulaDoMouse(evento.clientX, evento.clientY);
      if (celula) pintarCelula(celula.coluna, celula.linha);
    }
  };

  const onMouseUp = () => {
    arrastoRef.current = null;
    ultimaPintadaRef.current = null;
  };

  const elementoNaCelula = (coluna: number, linha: number) =>
    elementos.find((e) => e.column === coluna && e.row === linha);

  return (
    <section className="painel-dnd editor-mapa-painel" aria-labelledby="titulo-editor-mapa-infinito">
      <div className="editor-mapa-topo" style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', marginBottom: '0.5rem', flexWrap: 'wrap' }}>
        <h2 id="titulo-editor-mapa-infinito" style={{ margin: 0, fontSize: '1.1rem' }}>
          Editor do mapa — quadro infinito
        </h2>
        <span style={{ marginLeft: 'auto', fontSize: '0.85rem', color: 'var(--dnd-texto-suave)' }}>
          Zoom {Math.round(zoom * 100)}% &middot; {elementos.length} elemento(s) &middot; {Object.keys(chao).length} célula(s) de chão
        </span>
      </div>

      <div className="editor-mapa-barra" style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', marginBottom: '0.6rem', alignItems: 'center' }}>
        {MODOS.map((m) => {
          const ativo = modo === m.chave;
          return (
            <button
              key={m.chave}
              type="button"
              onClick={() => { setModo(m.chave); selecionar(null); }}
              style={{
                padding: '0.2rem 0.5rem',
                fontSize: '0.8rem',
                border: ativo ? '2px solid var(--dnd-ouro)' : '1px solid var(--dnd-borda)',
                background: ativo ? 'rgb(232 185 85 / 0.15)' : 'transparent',
                color: 'var(--dnd-texto)',
                borderRadius: '6px',
                cursor: 'pointer',
              }}
            >
              {m.rotulo}
            </button>
          );
        })}
        {modo === 'pincel-chao' && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', border: '1px solid var(--dnd-borda)', padding: '0.1rem 0.3rem', background: 'var(--dnd-superficie)', borderRadius: '6px' }}>
            <span style={{ fontSize: '0.75rem' }}>Cor do chão:</span>
            <input
              type="color"
              value={corChao}
              onChange={(evento) => setCorChao(evento.target.value)}
              style={{ width: 24, height: 24, border: 'none', cursor: 'pointer' }}
            />
          </div>
        )}
        {modo === 'colocar-sprite' && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.2rem', border: '1px solid var(--dnd-borda)', padding: '0.1rem 0.3rem', background: 'var(--dnd-superficie)', borderRadius: '6px' }}>
            <span style={{ fontSize: '0.75rem' }}>Ícone:</span>
            {iconesMapa.map((item) => {
              const ativo = !spriteCustom && spriteIcon === item.chave;
              return (
                <button
                  key={item.chave}
                  type="button"
                  onClick={() => { setSpriteIcon(item.chave as IconeMapa); setSpriteCustom(null); }}
                  title={item.rotulo}
                  style={{
                    padding: '0.15rem',
                    border: ativo ? '2px solid var(--dnd-ouro)' : 'none',
                    background: 'transparent',
                    cursor: 'pointer',
                    lineHeight: 1,
                  }}
                >
                  {item.glifo}
                </button>
              );
            })}
          </div>
        )}
        {modo === 'colocar-sprite' && (
          <GerenciadorSpritesMapa
            selecionadoId={spriteCustom?.id ?? null}
            onSelecionar={(sprite) => setSpriteCustom(sprite)}
          />
        )}
        {modo === 'colocar-titulo' && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', border: '1px solid var(--dnd-borda)', padding: '0.1rem 0.3rem', background: 'var(--dnd-superficie)', borderRadius: '6px', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '0.75rem' }}>Título:</span>
            {titulosMapa.map((item) => {
              const ativo = tituloChave === item.chave;
              return (
                <button
                  key={item.chave}
                  type="button"
                  onClick={() => {
                    setTituloChave(item.chave);
                    setTituloCor(item.corPadrao);
                    setTituloTexto(item.textoPadrao);
                  }}
                  style={{
                    padding: '0.1rem 0.35rem',
                    fontSize: '0.75rem',
                    border: ativo ? '2px solid var(--dnd-ouro)' : 'none',
                    background: ativo ? `${item.corPadrao}22` : 'transparent',
                    color: item.corPadrao,
                    cursor: 'pointer',
                    borderRadius: '4px',
                  }}
                >
                  {item.rotulo}
                </button>
              );
            })}
            <input
              value={tituloTexto}
              onChange={(evento) => setTituloTexto(evento.target.value)}
              placeholder="Texto do título"
              maxLength={80}
              aria-label="Texto do título"
              style={{ width: 150, fontSize: '0.8rem', padding: '0.15rem 0.3rem' }}
            />
            <span style={{ fontSize: '0.75rem' }}>Tamanho:</span>
            <input
              type="number"
              min={6}
              max={128}
              value={tituloFonte}
              onChange={(evento) => {
                const valor = Number.parseInt(evento.target.value, 10);
                setTituloFonte(Number.isNaN(valor) ? 18 : Math.min(128, Math.max(6, valor)));
              }}
              aria-label="Tamanho da fonte do título"
              style={{ width: 62, fontSize: '0.8rem', padding: '0.15rem 0.2rem' }}
            />
            <input
              type="color"
              value={tituloCor}
              onChange={(evento) => setTituloCor(evento.target.value)}
              title="Cor do título"
              style={{ width: 22, height: 22, border: 'none', cursor: 'pointer' }}
            />
          </div>
        )}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.2rem', border: '1px solid var(--dnd-borda)', padding: '0.1rem 0.4rem', background: 'var(--dnd-superficie)', borderRadius: '6px' }}>
          <button type="button" onClick={() => zoomPara(-0.25)} style={{ padding: '0.1rem 0.4rem', fontSize: '0.8rem', cursor: 'pointer' }}>-</button>
          <span style={{ fontSize: '0.75rem', minWidth: '2.5rem', textAlign: 'center' }}>{Math.round(zoom * 100)}%</span>
          <button type="button" onClick={() => zoomPara(0.25)} style={{ padding: '0.1rem 0.4rem', fontSize: '0.8rem', cursor: 'pointer' }}>+</button>
          <button
            type="button"
            onClick={alternarTelaCheia}
            title="Tela cheia"
            aria-label="Alternar tela cheia do mapa"
            style={{ padding: '0.1rem 0.45rem', fontSize: '0.75rem', cursor: 'pointer' }}
          >
            ⛶
          </button>
        </div>
        <button
          type="submit"
          form="form-salvar-mapa"
          disabled={pendente}
          title="Salvar o mapa"
          style={{
            padding: '0.28rem 0.75rem',
            fontSize: '0.82rem',
            fontWeight: 700,
            border: 'none',
            borderRadius: '6px',
            background: pendente ? 'var(--dnd-texto-suave)' : 'var(--dnd-ouro)',
            color: pendente ? '#fff' : '#4a3200',
            cursor: pendente ? 'not-allowed' : 'pointer',
          }}
        >
          {pendente ? 'Salvando…' : 'Salvar mapa'}
        </button>
        <p style={{ fontSize: '0.75rem', color: 'var(--dnd-texto-suave)', margin: 0 }}>
          Botão direito/meio ou arrastar o fundo = navegar (pan) &middot; Roda com Ctrl = zoom &middot; Delete = remover seleção &middot;
          {modo === 'pincel-chao' ? 'Arraste para pintar chão' : ''}
          {modo === 'borracha-chao' ? 'Arraste para apagar chão, sprites e títulos' : ''}
          {modo === 'selecao' ? 'Arraste um elemento para mover' : ''}
          {modo === 'colocar-sprite' ? 'Clique para colocar sprite' : ''}
          {modo === 'colocar-titulo' ? 'Clique para colocar título' : ''}
        </p>
      </div>

      <div className="editor-mapa-canvas" ref={quadroRef} style={{ position: 'relative', width: '100%' }}>
        <div
          ref={containerRef}
          className="editor-mapa-container"
          style={{
            position: 'relative',
            overflow: 'hidden',
            border: '1px solid var(--dnd-borda)',
            background: 'var(--dnd-superficie)',
            width: '100%',
            height: '100%',
            cursor: modo === 'selecao' ? 'default' : 'crosshair',
          }}
          onMouseDown={onMouseDown}
          onMouseMove={onMouseMove}
          onMouseUp={onMouseUp}
          onContextMenu={(evento) => evento.preventDefault()}
        >
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: larguraMundo,
            height: alturaMundo,
            transform: `translate(${panX}px, ${panY}px) scale(${zoom})`,
            transformOrigin: '0 0',
            backgroundImage: `
              repeating-linear-gradient(to right, var(--dnd-borda) 0, var(--dnd-borda) 1px, transparent 1px, transparent ${CELULA_BASE}px),
              repeating-linear-gradient(to bottom, var(--dnd-borda) 0, var(--dnd-borda) 1px, transparent 1px, transparent ${CELULA_BASE}px)
            `,
            backgroundSize: `${CELULA_BASE}px ${CELULA_BASE}px`,
          }}
        >
          {Object.entries(chao).map(([chave, cor]) => {
            const { coluna, linha } = lerChaveCelula(chave);
            const sobre = elementoNaCelula(coluna, linha);
            return (
              <div
                key={chave}
                style={{
                  position: 'absolute',
                  left: coluna * CELULA_BASE,
                  top: linha * CELULA_BASE,
                  width: CELULA_BASE,
                  height: CELULA_BASE,
                  backgroundColor: cor,
                  border: sobre ? 'none' : '1px solid rgba(0,0,0,0.15)',
                  boxSizing: 'border-box',
                  zIndex: 1,
                }}
              />
            );
          })}
          {elementos.map((el) => {
            const sel = el.id === selecionadoId;
            const ehTitulo = el.tipo === 'titulo';
            const fonte = el.fonte ?? 18;
            return (
              <div
                key={el.id}
                style={{
                  position: 'absolute',
                  left: el.column * CELULA_BASE,
                  top: el.row * CELULA_BASE,
                  width: ehTitulo ? 'auto' : CELULA_BASE,
                  minWidth: ehTitulo ? CELULA_BASE : undefined,
                  height: CELULA_BASE,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: ehTitulo ? 'flex-start' : 'center',
                  padding: ehTitulo ? '0 4px' : 0,
                  border: sel
                    ? '2px solid var(--dnd-ouro)'
                    : ehTitulo
                      ? '1px dashed rgba(255,255,255,0.18)'
                      : '1px solid rgba(0,0,0,0.25)',
                  background: sel
                    ? 'rgb(232 185 85 / 0.2)'
                    : ehTitulo
                      ? 'transparent'
                      : 'rgba(255,255,255,0.6)',
                  borderRadius: sel ? 6 : 0,
                  zIndex: sel ? 5 : 2,
                  cursor: 'pointer',
                  fontSize: ehTitulo ? fonte : 26,
                  fontWeight: ehTitulo ? 700 : 400,
                  lineHeight: 1,
                  whiteSpace: ehTitulo ? 'nowrap' : 'normal',
                  overflow: ehTitulo ? 'visible' : 'hidden',
                  boxSizing: 'border-box',
                }}
                onClick={(ev) => {
                  if (ev.button !== 0) return;
                  if (modo !== 'selecao' && !ev.ctrlKey) return;
                  ev.stopPropagation();
                  selecionar(el.id);
                }}
                onMouseDown={(ev) => {
                  // Clique direito/meio precisa chegar ao quadro para navegar (pan).
                  if (ev.button === 2 || ev.button === 1) return;
                  if (modo !== 'selecao' && !ev.ctrlKey) return;
                  ev.stopPropagation();
                  arrastoRef.current = { id: el.id, colunaInicial: el.column, linhaInicial: el.row };
                }}
              >
                {el.spriteId ? (
                  <span
                    style={{
                      position: 'relative',
                      width: '100%',
                      height: '100%',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                    title={el.name}
                  >
                    <span aria-hidden="true" style={{ position: 'absolute', opacity: 0.35, fontSize: 20 }}>
                      {glifoDe(el.icon as IconeMapa | null)}
                    </span>
                    <img
                      src={`/api/sprites/${el.spriteId}/imagem`}
                      alt={el.name}
                      style={{
                        position: 'relative',
                        width: '100%',
                        height: '100%',
                        objectFit: 'contain',
                        display: 'block',
                      }}
                      onError={(ev) => { ev.currentTarget.style.visibility = 'hidden'; }}
                    />
                  </span>
                ) : (
                  <span
                    style={{
                      color: ehTitulo ? (el.cor ?? 'var(--dnd-texto)') : 'var(--dnd-texto)',
                      textShadow: ehTitulo
                        ? '0 1px 5px rgba(0,0,0,0.85)'
                        : '0 0 3px rgba(255,255,255,0.7)',
                    }}
                    title={el.name}
                  >
                    {ehTitulo ? (el.titulo || el.name) : glifoDe(el.icon as IconeMapa | null)}
                  </span>
                )}
                {(el.referencia || el.destino) && (
                  <span
                    aria-hidden="true"
                    style={{
                      position: 'absolute',
                      bottom: 1,
                      right: 2,
                      fontSize: 10,
                      lineHeight: 1,
                      color: 'var(--dnd-texto-suave)',
                      pointerEvents: 'none',
                    }}
                  >
                    {el.referencia ? '🔗' : ''}{el.destino ? '↗' : ''}
                  </span>
                )}
              </div>
            );
          })}

          {(modo === 'pincel-chao' || modo === 'borracha-chao') && mouseCelula && (
            <div
              style={{
                position: 'absolute',
                left: mouseCelula.coluna * CELULA_BASE,
                top: mouseCelula.linha * CELULA_BASE,
                width: CELULA_BASE,
                height: CELULA_BASE,
                backgroundColor: modo === 'pincel-chao' ? `${corChao}44` : 'rgba(255,0,0,0.25)',
                border: `2px dashed ${modo === 'pincel-chao' ? corChao : 'red'}`,
                boxSizing: 'border-box',
                pointerEvents: 'none',
                zIndex: 3,
              }}
            />
          )}
        </div>
      </div>
      <RosaVentos />
    </div>

      {estado.mensagem && (
        <p className={`aviso ${estado.situacao} editor-mapa-aviso`} aria-live="polite" style={{ marginTop: '0.5rem' }}>
          {estado.mensagem}
        </p>
      )}

      {selecionado ? (
        <aside className="editor-mapa-inspetor" aria-label="Editar elemento">
          <h3 style={{ margin: '0 0 0.5rem', fontSize: '0.95rem' }}>
            {selecionado.tipo === 'titulo' ? '🏷️' : selecionado.spriteId ? '🖼️' : glifoDe(selecionado.icon as IconeMapa | null)} {selecionado.name}
          </h3>
          {selecionado.tipo === 'titulo' ? (
            <>
              <label style={{ display: 'block', fontSize: '0.75rem', marginBottom: '0.2rem' }}>
                Texto do título
                <input
                  value={selecionado.titulo ?? selecionado.name}
                  onChange={(evento) =>
                    atualizarSelecionado({ titulo: evento.target.value, name: evento.target.value })
                  }
                  maxLength={80}
                  style={{ width: '100%', fontSize: '0.9rem', padding: '0.2rem', marginTop: '0.1rem' }}
                />
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', marginTop: '0.5rem' }}>
                <label style={{ fontSize: '0.75rem' }}>
                  Tamanho da fonte
                  <input
                    type="number"
                    min={6}
                    max={128}
                    value={selecionado.fonte ?? 18}
                    onChange={(evento) => {
                      const valor = Number.parseInt(evento.target.value, 10);
                      atualizarSelecionado({
                        fonte: Number.isNaN(valor) ? 18 : Math.min(128, Math.max(6, valor)),
                      });
                    }}
                    style={{ width: '100%', fontSize: '0.9rem', padding: '0.2rem', marginTop: '0.1rem' }}
                  />
                </label>
                <label style={{ fontSize: '0.75rem' }}>
                  Cor
                  <input
                    type="color"
                    value={selecionado.cor ?? '#e8b955'}
                    onChange={(evento) => atualizarSelecionado({ cor: evento.target.value })}
                    style={{ width: '100%', height: 30, border: 'none', cursor: 'pointer', marginTop: '0.1rem' }}
                  />
                </label>
              </div>
            </>
          ) : (
            <>
              <label style={{ display: 'block', fontSize: '0.75rem', marginBottom: '0.2rem' }}>
                Nome
                <input
                  value={selecionado.name}
                  onChange={(evento) => atualizarSelecionado({ name: evento.target.value })}
                  maxLength={80}
                  style={{ width: '100%', fontSize: '0.9rem', padding: '0.2rem', marginTop: '0.1rem' }}
                />
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', marginTop: '0.5rem' }}>
                <label style={{ fontSize: '0.75rem' }}>
                  Vida atual
                  <input
                    type="number"
                    min={0}
                    max={9999}
                    value={selecionado.hpCurrent ?? ''}
                    onChange={(evento) =>
                      atualizarSelecionado({ hpCurrent: Number.parseInt(evento.target.value) || null })
                    }
                    style={{ width: '100%', fontSize: '0.9rem', padding: '0.2rem', marginTop: '0.1rem' }}
                  />
                </label>
                <label style={{ fontSize: '0.75rem' }}>
                  Vida máx.
                  <input
                    type="number"
                    min={0}
                    max={9999}
                    value={selecionado.hpMax ?? ''}
                    onChange={(evento) =>
                      atualizarSelecionado({ hpMax: Number.parseInt(evento.target.value) || null })
                    }
                    style={{ width: '100%', fontSize: '0.9rem', padding: '0.2rem', marginTop: '0.1rem' }}
                  />
                </label>
              </div>
              {selecionado.spriteId && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    marginTop: '0.5rem',
                    padding: '0.3rem',
                    border: '1px solid var(--dnd-borda)',
                    borderRadius: 6,
                  }}
                >
                  <img
                    src={`/api/sprites/${selecionado.spriteId}/imagem`}
                    alt={selecionado.name}
                    width={32}
                    height={32}
                    style={{ width: 32, height: 32, objectFit: 'contain' }}
                  />
                  <span style={{ fontSize: '0.72rem', flex: 1 }}>Sprite personalizado</span>
                  <button
                    type="button"
                    onClick={() =>
                      atualizarSelecionado({
                        spriteId: null,
                        icon: (selecionado.icon ?? 'marcador') as IconeMapa,
                      })
                    }
                    style={{
                      fontSize: '0.7rem',
                      padding: '0.15rem 0.4rem',
                      border: '1px solid var(--dnd-borda)',
                      borderRadius: 5,
                      background: 'transparent',
                      color: 'var(--dnd-texto)',
                      cursor: 'pointer',
                    }}
                  >
                    Trocar por ícone
                  </button>
                </div>
              )}
              <label style={{ display: 'block', fontSize: '0.75rem', marginTop: '0.5rem' }}>Loot</label>
              <textarea
                rows={1}
                value={selecionado.loot ?? ''}
                onChange={(evento) =>
                  atualizarSelecionado({ loot: evento.target.value || null })
                }
                style={{ width: '100%', fontSize: '0.9rem', padding: '0.2rem', marginTop: '0.1rem' }}
              />
              <label style={{ display: 'block', fontSize: '0.75rem', marginTop: '0.5rem' }}>Ataques</label>
              <textarea
                rows={1}
                value={selecionado.attacks ?? ''}
                onChange={(evento) =>
                  atualizarSelecionado({ attacks: evento.target.value || null })
                }
                style={{ width: '100%', fontSize: '0.9rem', padding: '0.2rem', marginTop: '0.1rem' }}
              />
            </>
          )}
          <label style={{ display: 'block', fontSize: '0.75rem', marginTop: '0.5rem' }}>Anotações</label>
          <textarea
            rows={1}
            value={selecionado.notes ?? ''}
            onChange={(evento) =>
              setElementos((atual) =>
                atual.map((el) =>
                  el.id === selecionadoId ? { ...el, notes: evento.target.value || null } : el,
                ),
              )
            }
            style={{ width: '100%', fontSize: '0.9rem', padding: '0.2rem', marginTop: '0.1rem' }}
          />
          {aventura && (
            <>
              <label style={{ display: 'block', fontSize: '0.75rem', marginTop: '0.5rem' }}>
                Vínculo
                <select
                  value={codigoReferencia(selecionado.referencia)}
                  onChange={(evento) => {
                    const referencia = referenciaDoCodigo(
                      evento.target.value,
                      aventura.entidades,
                      aventura.criaturas,
                    );
                    atualizarSelecionado({ referencia });
                  }}
                  style={{ width: '100%', fontSize: '0.8rem', padding: '0.2rem', marginTop: '0.1rem' }}
                >
                  <option value="">Sem vínculo</option>
                  {aventura.entidades.length > 0 && (
                    <optgroup label="Entidades da aventura">
                      {aventura.entidades.map((entidade) => (
                        <option key={`entidade-${entidade.id}`} value={`entidade|${entidade.id}`}>
                          {entidade.name}
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {aventura.criaturas.length > 0 && (
                    <optgroup label="Bestiário">
                      {aventura.criaturas.map((criatura) => (
                        <option
                          key={`criatura-${criatura.id ?? criatura.nome}`}
                          value={codigoCriatura(criatura)}
                        >
                          {criatura.nome}
                        </option>
                      ))}
                    </optgroup>
                  )}
                </select>
              </label>
              {selecionado.referencia && (
                <p style={{ fontSize: '0.72rem', margin: '0.2rem 0 0', color: 'var(--dnd-texto-suave)' }}>
                  Vinculado a <strong>{selecionado.referencia.nome}</strong>
                </p>
              )}
              {outrosMapas.length > 0 && (
                <label style={{ display: 'block', fontSize: '0.75rem', marginTop: '0.5rem' }}>
                  Destino
                  <select
                    value={selecionado.destino?.mapaId ?? ''}
                    onChange={(evento) => {
                      const alvo = aventura.mapas.find((item) => item.id === evento.target.value);
                      const destino: DestinoElemento | null = alvo
                        ? { mapaId: alvo.id, nome: alvo.name }
                        : null;
                      atualizarSelecionado({ destino });
                    }}
                    style={{ width: '100%', fontSize: '0.8rem', padding: '0.2rem', marginTop: '0.1rem' }}
                  >
                    <option value="">Sem destino</option>
                    {outrosMapas.map((item) => (
                      <option key={item.id} value={item.id}>{item.name}</option>
                    ))}
                  </select>
                </label>
              )}
              {selecionado.destino && (
                <button
                  type="button"
                  onClick={() =>
                    window.open(
                      `/dnd/aventuras/${aventura.aventuraId}/mapas/${selecionado.destino?.mapaId}`,
                      '_blank',
                      'noopener,noreferrer',
                    )
                  }
                  style={{
                    width: '100%',
                    marginTop: '0.5rem',
                    padding: '0.25rem 0.5rem',
                    fontSize: '0.78rem',
                    border: '1px solid var(--dnd-ouro)',
                    borderRadius: '6px',
                    cursor: 'pointer',
                    background: 'transparent',
                    color: 'var(--dnd-ouro)',
                  }}
                >
                  Abrir “{selecionado.destino.nome}” em nova janela ↗
                </button>
              )}
            </>
          )}
          <div style={{ marginTop: '0.7rem', display: 'flex', gap: '0.4rem' }}>
            <button
              type="button"
              onClick={() => {
                setElementos((atual) =>
                  atual.filter((e) => e.id !== selecionadoId),
                );
                selecionar(null);
              }}
              style={{
                flex: 1,
                padding: '0.25rem 0.5rem',
                fontSize: '0.8rem',
                border: '1px solid var(--dnd-borda)',
                borderRadius: '6px',
                cursor: 'pointer',
                background: 'transparent',
                color: 'var(--dnd-texto)',
              }}
            >
              Remover
            </button>
            <button
              type="button"
              onClick={() => selecionar(null)}
              style={{
                flex: 1,
                padding: '0.25rem 0.5rem',
                fontSize: '0.8rem',
                border: '1px solid var(--dnd-borda)',
                borderRadius: '6px',
                cursor: 'pointer',
                background: 'transparent',
                color: 'var(--dnd-texto)',
              }}
            >
              Fechar
            </button>
          </div>
        </aside>
      ) : (
        <aside className="editor-mapa-inspetor editor-mapa-inspetor-vazio" aria-label="Dicas do editor">
          <h3>Como montar</h3>
          <p className="texto-dnd">
            Escolha uma ferramenta e clique no quadro. Use o botão direito, o botão do meio ou arraste o
            fundo para navegar; Ctrl + roda dá zoom.
          </p>
          <ul className="editor-mapa-dicas">
            <li><strong>Selecionar:</strong> clique num elemento para abrir os detalhes aqui.</li>
            <li><strong>Chão:</strong> arraste para pintar; a borracha apaga chão, sprites e títulos.</li>
            <li><strong>Título:</strong> escreva o nome, escolha o tamanho e clique no mapa.</li>
            <li><strong>Sprites próprios:</strong> envie uma imagem e use como elemento.</li>
            <li><strong>Ctrl+clique:</strong> força selecionar/mover com qualquer ferramenta.</li>
          </ul>
          <p className="editor-mapa-dica-atalho">Atalhos: Delete remove · Ctrl+roda dá zoom · ⛶ tela cheia</p>
        </aside>
      )}

      <form action={enviar} className="editor-mapa-salvar" id="form-salvar-mapa">
        {aventura && <input type="hidden" name="aventuraId" value={aventura.aventuraId} />}
        <input type="hidden" name="mapaId" value={mapa.id} />
        <input type="hidden" name="name" value={mapa.name} />
        <input type="hidden" name="elements" value={JSON.stringify(elementos)} />
        <input type="hidden" name="chao" value={JSON.stringify(chao)} />
        <div style={{ marginTop: '0.6rem', display: 'flex', gap: '0.4rem' }}>
          <button
            type="submit"
            disabled={pendente}
            style={{
              padding: '0.35rem 0.8rem',
              fontSize: '0.9rem',
              border: 'none',
              borderRadius: '6px',
              background: pendente ? 'var(--dnd-texto-suave)' : 'var(--dnd-ouro)',
              color: pendente ? '#fff' : '#4a3200',
              fontWeight: 700,
              cursor: pendente ? 'not-allowed' : 'pointer',
            }}
          >
            {pendente ? 'Salvando...' : 'Salvar mapa'}
          </button>
          <button
            type="button"
            onClick={() => setZoom(1)}
            style={{
              padding: '0.35rem 0.6rem',
              fontSize: '0.85rem',
              border: '1px solid var(--dnd-borda)',
              borderRadius: '6px',
              background: 'transparent',
              color: 'var(--dnd-texto)',
              cursor: 'pointer',
            }}
          >
            Zoom 100%
          </button>
        </div>
      </form>
    </section>
  );
}
