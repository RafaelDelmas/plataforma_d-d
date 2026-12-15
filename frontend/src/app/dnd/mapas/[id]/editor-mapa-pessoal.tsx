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
  ItemLootMapa,
  ReferenciaElemento,
  SpritePersonalizado,
  TextoElemento,
} from '../../dados-ficha';
import type { CriaturaBestiario } from '../../dados-bestiario';
import type { ItemCatalogoAventura } from '../../dados-itens';
import { glifoDe, gruposIcones, iconesPorGrupo, rotuloDe, type GrupoIcone } from '../../icones-mapa';
import { titulosMapa, tipoTituloPorChave } from '../../titulos-mapa';
import { RosaVentos } from '../../rosa-ventos';
import { GerenciadorSpritesMapa } from './gerenciador-sprites-mapa';
import {
  dimensoesGeracao,
  geradoresMapa,
  gerarMapaAleatorio,
  LIMITE_COORDENADA,
  tamanhosGeracao,
  type TamanhoGeracao,
  type TipoGeradorMapa,
} from './geradores-mapa';
import { exportarMapaJson, lerMapaJson, nomeArquivoMapa } from './json-mapa';
import {
  estiloChao,
  juntarValorChao,
  texturasChao,
  type TexturaChao,
} from './texturas-chao';

const estadoInicial: EstadoMapaPessoal = { situacao: 'inicial', mensagem: '' };
const CELULA_BASE = 40;
const ZOOM_MIN = 0.2;
const ZOOM_MAX = 6;
const LIMITE_HISTORICO = 50;

/** Cores prontas para montar salas e terrenos rapidamente. */
const CORES_CHAO: { nome: string; cor: string }[] = [
  { nome: 'Pedra', cor: '#6b7280' },
  { nome: 'Madeira', cor: '#8b4513' },
  { nome: 'Terra', cor: '#7c5a37' },
  { nome: 'Grama', cor: '#3f7d3a' },
  { nome: 'Água', cor: '#2f6f9f' },
  { nome: 'Areia', cor: '#d6bd7d' },
  { nome: 'Lava', cor: '#b83a2f' },
  { nome: 'Gelo', cor: '#a8c7d8' },
  { nome: 'Escuro', cor: '#2b2533' },
];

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
  npcs: { id: string; name: string }[];
  mapas: { id: string; name: string }[];
  textos: { id: string; name: string }[];
  itens: ItemCatalogoAventura[];
};

function codigoReferencia(referencia: ReferenciaElemento | null | undefined) {
  if (!referencia) return '';
  return `${referencia.tipo}|${referencia.id}`;
}

function referenciaDoCodigo(
  codigo: string,
  entidades: { id: string; name: string }[],
  criaturas: CriaturaBestiario[],
  npcs: { id: string; name: string }[],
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
  if (tipo === 'npc') {
    const npc = npcs.find((item) => item.id === id);
    return npc ? { tipo: 'npc', id: npc.id, nome: npc.name } : null;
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
  | 'selecionar-area'
  | 'pincel-chao'
  | 'retangulo-chao'
  | 'borracha-chao'
  | 'retangulo-borracha'
  | 'colocar-sprite'
  | 'colocar-titulo';

const MODOS: { chave: Modo; rotulo: string; dica: string }[] = [
  { chave: 'selecao', rotulo: 'Selecionar / Mover', dica: 'Clique num elemento para selecionar; arraste para mover; Delete remove.' },
  { chave: 'selecionar-area', rotulo: 'Selecionar área', dica: 'Arraste para desenhar um retângulo e selecionar vários elementos; arraste um deles para mover o grupo; Delete apaga todos.' },
  { chave: 'pincel-chao', rotulo: 'Pincel de chão', dica: 'Escolha uma cor e arraste nos quadrados para pintar o chão.' },
  { chave: 'retangulo-chao', rotulo: 'Retângulo de chão', dica: 'Arraste para preencher uma área inteira com a cor escolhida.' },
  { chave: 'borracha-chao', rotulo: 'Borrar chão', dica: 'Arraste para remover o chão pintado, sprites e títulos.' },
  { chave: 'retangulo-borracha', rotulo: 'Retângulo de borracha', dica: 'Arraste para apagar o chão, sprites e títulos de uma área inteira.' },
  { chave: 'colocar-sprite', rotulo: 'Colocar sprite', dica: 'Clique numa célula para colocar criaturas, objetos e cenário.' },
  { chave: 'colocar-titulo', rotulo: 'Colocar título', dica: 'Clique numa célula para colocar um título pré-pronto com cor.' },
];

type Celula = { coluna: number; linha: number };
type RetanguloChao = { inicio: Celula; fim: Celula };
type InstantaneoMapa = { chao: Record<string, string>; elementos: ElementoMapa[] };

function chaveCelula(coluna: number, linha: number) {
  return `${coluna}:${linha}`;
}

function lerChaveCelula(chave: string) {
  const [c, r] = chave.split(':').map(Number);
  return { coluna: c, linha: r };
}

function celulaValida(coluna: number, linha: number) {
  return (
    Number.isInteger(coluna) &&
    Number.isInteger(linha) &&
    Math.abs(coluna) <= LIMITE_COORDENADA &&
    Math.abs(linha) <= LIMITE_COORDENADA
  );
}

/** Primeira célula livre em volta de uma posição (para duplicar elementos sem sobrepor). */
function proximaCelulaLivre(elementos: ElementoMapa[], coluna: number, linha: number) {
  const ocupadas = new Set(elementos.map((elemento) => chaveCelula(elemento.column, elemento.row)));
  for (let raio = 1; raio < 300; raio += 1) {
    for (let deslocamento = -raio; deslocamento <= raio; deslocamento += 1) {
      const candidatos = [
        { coluna: coluna + deslocamento, linha: linha - raio },
        { coluna: coluna + deslocamento, linha: linha + raio },
        { coluna: coluna - raio, linha: linha + deslocamento },
        { coluna: coluna + raio, linha: linha + deslocamento },
      ];
      for (const candidato of candidatos) {
        if (!celulaValida(candidato.coluna, candidato.linha)) continue;
        if (!ocupadas.has(chaveCelula(candidato.coluna, candidato.linha))) return candidato;
      }
    }
  }
  // Fallback improvável (o mapa aceita no máximo 200 elementos): procura perto da origem.
  for (let deslocamento = 0; deslocamento < 300; deslocamento += 1) {
    const candidatos = [
      { coluna: deslocamento, linha: 0 },
      { coluna: 0, linha: deslocamento },
      { coluna: -deslocamento, linha: 0 },
      { coluna: 0, linha: -deslocamento },
    ];
    for (const candidato of candidatos) {
      if (celulaValida(candidato.coluna, candidato.linha) &&
          !ocupadas.has(chaveCelula(candidato.coluna, candidato.linha))) {
        return candidato;
      }
    }
  }
  return { coluna, linha };
}

/** Editor de loot de um elemento: catálogo da aventura + entradas manuais. */
function EditorLoot({
  lootItems,
  itens,
  aoMudar,
}: {
  lootItems: ItemLootMapa[];
  itens: ItemCatalogoAventura[];
  aoMudar: (itensLoot: ItemLootMapa[]) => void;
}) {
  const [escolhido, setEscolhido] = useState('');
  const [manual, setManual] = useState('');
  const [quantidade, setQuantidade] = useState(1);

  const adicionar = (item: Omit<ItemLootMapa, 'quantidade'>, qtd: number) => {
    if (!item.nome.trim()) return;
    aoMudar([
      ...lootItems,
      { ...item, nome: item.nome.trim().slice(0, 120), quantidade: Math.min(999, Math.max(1, qtd)) },
    ]);
  };

  const adicionarDoCatalogo = () => {
    const catalogo = itens.find((item) => item.id === escolhido);
    if (!catalogo) return;
    adicionar(
      {
        itemId: catalogo.id,
        nome: catalogo.name,
        descricao: [catalogo.damage, catalogo.defense > 0 ? `+${catalogo.defense} CA` : '', catalogo.value]
          .filter(Boolean)
          .join(' · '),
      },
      quantidade,
    );
    setEscolhido('');
    setQuantidade(1);
  };

  return (
    <div className="editor-loot" style={{ marginTop: '0.5rem' }}>
      <span className="editor-loot-titulo">Loot do elemento</span>
      {lootItems.length === 0 ? (
        <p className="editor-loot-vazio">Nenhum item definido. Adicione abaixo.</p>
      ) : (
        <ul className="editor-loot-lista">
          {lootItems.map((item, indice) => (
            <li key={`${item.itemId ?? 'manual'}-${indice}-${item.nome}`}>
              <span className="editor-loot-nome">{item.itemId ? '🎁' : '✍️'} {item.nome}</span>
              <input
                type="number"
                min={1}
                max={999}
                value={item.quantidade}
                aria-label={`Quantidade de ${item.nome}`}
                onChange={(evento) => {
                  const valor = Math.min(999, Math.max(1, Number.parseInt(evento.target.value, 10) || 1));
                  aoMudar(lootItems.map((outro, posicao) => (
                    posicao === indice ? { ...outro, quantidade: valor } : outro
                  )));
                }}
              />
              <button
                type="button"
                aria-label={`Remover ${item.nome} do loot`}
                onClick={() => aoMudar(lootItems.filter((_, posicao) => posicao !== indice))}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}

      {itens.length > 0 && (
        <div className="editor-loot-adicionar">
          <select value={escolhido} onChange={(evento) => setEscolhido(evento.target.value)} aria-label="Item do catálogo">
            <option value="">Item do catálogo…</option>
            {itens.map((item) => (
              <option key={item.id} value={item.id}>{item.icon ? `${item.icon} ` : ''}{item.name}</option>
            ))}
          </select>
          <input
            type="number"
            min={1}
            max={999}
            value={quantidade}
            aria-label="Quantidade do item do catálogo"
            onChange={(evento) => setQuantidade(Math.min(999, Math.max(1, Number.parseInt(evento.target.value, 10) || 1)))}
          />
          <button type="button" disabled={!escolhido} onClick={adicionarDoCatalogo}>+</button>
        </div>
      )}

      <div className="editor-loot-adicionar">
        <input
          value={manual}
          maxLength={120}
          placeholder="Item manual (ex.: chave enferrujada)"
          aria-label="Item manual do loot"
          onChange={(evento) => setManual(evento.target.value)}
          onKeyDown={(evento) => {
            if (evento.key !== 'Enter') return;
            evento.preventDefault();
            adicionar({ itemId: null, nome: manual, descricao: '' }, quantidade);
            setManual('');
            setQuantidade(1);
          }}
        />
        <input
          type="number"
          min={1}
          max={999}
          value={quantidade}
          aria-label="Quantidade do item manual"
          onChange={(evento) => setQuantidade(Math.min(999, Math.max(1, Number.parseInt(evento.target.value, 10) || 1)))}
        />
        <button
          type="button"
          disabled={!manual.trim()}
          onClick={() => {
            adicionar({ itemId: null, nome: manual, descricao: '' }, quantidade);
            setManual('');
            setQuantidade(1);
          }}
        >
          +
        </button>
      </div>
    </div>
  );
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
  const [texturaChao, setTexturaChao] = useState<TexturaChao | null>(null);
  const [spriteIcon, setSpriteIcon] = useState<IconeMapa>('monstro');
  const [spriteCustom, setSpriteCustom] = useState<SpritePersonalizado | null>(null);
  const [grupoIcone, setGrupoIcone] = useState<GrupoIcone>('Criaturas');
  const [mostrarGrade, setMostrarGrade] = useState(true);
  const [tituloChave, setTituloChave] = useState(titulosMapa[0].chave);
  const [tituloCor, setTituloCor] = useState(titulosMapa[0].corPadrao);
  const [tituloTexto, setTituloTexto] = useState(titulosMapa[0].textoPadrao);
  const [tituloFonte, setTituloFonte] = useState(18);
  const [selecionadoId, setSelecionadoId] = useState<string | null>(null);
  const [idsSelecionados, setIdsSelecionados] = useState<string[]>([]);
  const [areaSelecao, setAreaSelecao] = useState<RetanguloChao | null>(null);
  const [panX, setPanX] = useState(0);
  const [panY, setPanY] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [mouseCelula, setMouseCelula] = useState<{ coluna: number; linha: number } | null>(null);
  const [retangulo, setRetangulo] = useState<RetanguloChao | null>(null);
  const [sujo, setSujo] = useState(false);
  const [painelGeradorAberto, setPainelGeradorAberto] = useState(false);
  const [tipoGerador, setTipoGerador] = useState<TipoGeradorMapa>('vila');
  const [tamanhoGerador, setTamanhoGerador] = useState<TamanhoGeracao>('medio');
  const [substituirGerado, setSubstituirGerado] = useState(false);
  const [mensagemGerador, setMensagemGerador] = useState('');
  const [mensagemArquivo, setMensagemArquivo] = useState<{ texto: string; erro: boolean } | null>(null);
  const acaoSalvar: (estado: EstadoMapaPessoal, formulario: FormData) => Promise<EstadoMapaPessoal> =
    aventura ? salvarMapaAventura : salvarMapaPessoal;
  const [estado, enviar, pendente] = useActionState(acaoSalvar, estadoInicial);

  const containerRef = useRef<HTMLDivElement>(null);
  const quadroRef = useRef<HTMLDivElement>(null);
  const inputImportacaoRef = useRef<HTMLInputElement>(null);
  const retanguloRef = useRef<RetanguloChao | null>(null);
  const arrastoRegistradoRef = useRef(false);
  const estadoRef = useRef<InstantaneoMapa>({ chao, elementos });
  estadoRef.current = { chao, elementos };
  const historicoRef = useRef<{ passado: InstantaneoMapa[]; futuro: InstantaneoMapa[] }>({
    passado: [],
    futuro: [],
  });
  const [, setVersoesHistorico] = useState(0);
  const salvoRef = useRef(JSON.stringify({ chao: mapa.chao ?? {}, elements: mapa.elements }));

  /** Guarda o estado atual antes de uma alteração para permitir desfazer/refazer. */
  const registrarHistorico = useCallback(() => {
    const atual = estadoRef.current;
    const anterior = historicoRef.current;
    historicoRef.current = {
      passado: [...anterior.passado.slice(-(LIMITE_HISTORICO - 1)), {
        chao: atual.chao,
        elementos: atual.elementos,
      }],
      futuro: [],
    };
    setVersoesHistorico((versao) => versao + 1);
  }, []);

  const desfazer = useCallback(() => {
    const historico = historicoRef.current;
    const anterior = historico.passado[historico.passado.length - 1];
    if (!anterior) return;
    const atual = estadoRef.current;
    setChao(anterior.chao);
    setElementos(anterior.elementos);
    setSelecionadoId(null);
    setIdsSelecionados([]);
    historicoRef.current = {
      passado: historico.passado.slice(0, -1),
      futuro: [atual, ...historico.futuro].slice(0, LIMITE_HISTORICO),
    };
    setVersoesHistorico((versao) => versao + 1);
  }, []);

  const refazer = useCallback(() => {
    const historico = historicoRef.current;
    const proximo = historico.futuro[0];
    if (!proximo) return;
    const atual = estadoRef.current;
    setChao(proximo.chao);
    setElementos(proximo.elementos);
    setSelecionadoId(null);
    setIdsSelecionados([]);
    historicoRef.current = {
      passado: [...historico.passado, atual].slice(-LIMITE_HISTORICO),
      futuro: historico.futuro.slice(1),
    };
    setVersoesHistorico((versao) => versao + 1);
  }, []);

  // Marca alterações não salvas e avisa antes de fechar a aba.
  useEffect(() => {
    setSujo(JSON.stringify({ chao, elementos }) !== salvoRef.current);
  }, [chao, elementos]);

  useEffect(() => {
    if (estado.situacao !== 'sucesso') return;
    const atual = estadoRef.current;
    salvoRef.current = JSON.stringify({ chao: atual.chao, elementos: atual.elementos });
    setSujo(false);
  }, [estado]);

  useEffect(() => {
    if (!sujo) return;
    const aoSair = (evento: BeforeUnloadEvent) => {
      evento.preventDefault();
      evento.returnValue = '';
    };
    window.addEventListener('beforeunload', aoSair);
    return () => window.removeEventListener('beforeunload', aoSair);
  }, [sujo]);

  // Ctrl/Cmd + rodinha = zoom; rodinha pura = navega na vertical.
  // Listener nativo com passive: false porque o onWheel do React é passivo
  // e o preventDefault seria ignorado (o navegador daria zoom na página inteira).
  useEffect(() => {
    const area = containerRef.current;
    if (!area) return;
    const aoRolar = (evento: WheelEvent) => {
      evento.preventDefault();
      if (evento.ctrlKey || evento.metaKey) {
        // Roda para baixo aproxima (aumenta o zoom); para cima afasta.
        const direcao = evento.deltaY > 0 ? 0.2 : -0.2;
        setZoom((z) => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, z + direcao)));
      } else {
        setPanY((p) => p + evento.deltaY);
      }
    };
    area.addEventListener('wheel', aoRolar, { passive: false });
    return () => area.removeEventListener('wheel', aoRolar);
  }, []);

  // Atalhos: Delete remove, setas movem, Ctrl+Z/Y desfazem/refazem, Ctrl+D duplica, Ctrl+S salva.
  useEffect(() => {
    const aoTeclar = (evento: KeyboardEvent) => {
      const alvo = evento.target as HTMLElement | null;
      const digitando = Boolean(
        alvo &&
          (alvo.tagName === 'INPUT' ||
            alvo.tagName === 'TEXTAREA' ||
            alvo.tagName === 'SELECT' ||
            alvo.isContentEditable),
      );
      const atalho = evento.ctrlKey || evento.metaKey;
      const tecla = evento.key.toLowerCase();

      if (atalho && tecla === 's') {
        evento.preventDefault();
        const formulario = document.getElementById('form-salvar-mapa') as HTMLFormElement | null;
        formulario?.requestSubmit();
        return;
      }
      if (atalho && !digitando && (tecla === 'z' || tecla === 'y')) {
        evento.preventDefault();
        if (tecla === 'y' || evento.shiftKey) refazer();
        else desfazer();
        return;
      }
      if (atalho && !digitando && tecla === 'd' && idsSelecionados.length === 1 && selecionadoId) {
        evento.preventDefault();
        const atual = estadoRef.current;
        const original = atual.elementos.find((elemento) => elemento.id === selecionadoId);
        if (!original) return;
        registrarHistorico();
        const destino = proximaCelulaLivre(atual.elementos, original.column, original.row);
        const copia: ElementoMapa = {
          ...original,
          id: crypto.randomUUID(),
          column: destino.coluna,
          row: destino.linha,
          name: `${original.name} (cópia)`.slice(0, 80),
        };
        setElementos([...atual.elementos, copia]);
        setSelecionadoId(copia.id);
        setIdsSelecionados([copia.id]);
        return;
      }
      if (digitando || idsSelecionados.length === 0) return;

      if (evento.key === 'Escape') {
        evento.preventDefault();
        setSelecionadoId(null);
        setIdsSelecionados([]);
        return;
      }

      if (evento.key === 'Delete' || evento.key === 'Backspace') {
        evento.preventDefault();
        const alvos = new Set(idsSelecionados);
        registrarHistorico();
        setElementos((atual) => atual.filter((elemento) => !alvos.has(elemento.id)));
        setSelecionadoId(null);
        setIdsSelecionados([]);
        return;
      }

      const direcoes: Record<string, { coluna: number; linha: number }> = {
        ArrowUp: { coluna: 0, linha: -1 },
        ArrowDown: { coluna: 0, linha: 1 },
        ArrowLeft: { coluna: -1, linha: 0 },
        ArrowRight: { coluna: 1, linha: 0 },
      };
      const direcao = direcoes[evento.key];
      if (!direcao) return;

      evento.preventDefault();
      const atual = estadoRef.current;
      const alvos = new Set(idsSelecionados);
      const selecionadosAtuais = atual.elementos.filter((item) => alvos.has(item.id));
      if (selecionadosAtuais.length === 0) return;
      const passo = evento.shiftKey ? 5 : 1;
      const propostas = selecionadosAtuais.map((item) => ({
        id: item.id,
        column: item.column + direcao.coluna * passo,
        row: item.row + direcao.linha * passo,
      }));
      const ocupadas = new Set(
        atual.elementos
          .filter((item) => !alvos.has(item.id))
          .map((item) => chaveCelula(item.column, item.row)),
      );
      const valido = propostas.every(
        (proposta) =>
          celulaValida(proposta.column, proposta.row) &&
          !ocupadas.has(chaveCelula(proposta.column, proposta.row)),
      );
      if (!valido) return;
      registrarHistorico();
      const destinos = new Map(propostas.map((proposta) => [proposta.id, proposta]));
      setElementos(atual.elementos.map((item) => {
        const destino = destinos.get(item.id);
        return destino ? { ...item, column: destino.column, row: destino.row } : item;
      }));
    };
    window.addEventListener('keydown', aoTeclar);
    return () => window.removeEventListener('keydown', aoTeclar);
  }, [selecionadoId, idsSelecionados, registrarHistorico, desfazer, refazer]);
  const arrastoRef = useRef<{ id: string; colunaInicial: number; linhaInicial: number } | null>(null);
  const arrastoGrupoRef = useRef<{
    inicio: Celula;
    originais: { id: string; column: number; row: number }[];
  } | null>(null);
  const ultimoDeltaRef = useRef<{ coluna: number; linha: number } | null>(null);
  const areaSelecaoRef = useRef<RetanguloChao | null>(null);
  const ultimaPintadaRef = useRef<string | null>(null);

  const selecionado = elementos.find((e) => e.id === selecionadoId) ?? null;
  const outrosMapas = aventura ? aventura.mapas.filter((item) => item.id !== mapa.id) : [];
  const geradorSelecionado = geradoresMapa.find((gerador) => gerador.chave === tipoGerador) ?? geradoresMapa[0];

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
      if (!celulaValida(coluna, linha)) return;
      const chave = chaveCelula(coluna, linha);
      if (ultimaPintadaRef.current === chave) return;
      ultimaPintadaRef.current = chave;
      if (modo === 'pincel-chao') {
        setChao((atual) => ({ ...atual, [chave]: juntarValorChao(corChao, texturaChao) }));
      } else if (modo === 'borracha-chao') {
        setChao((atual) => {
          const copia = { ...atual };
          delete copia[chave];
          return copia;
        });
        const naCelula = elementos.find((e) => e.column === coluna && e.row === linha);
        if (naCelula) {
          setElementos((atual) => atual.filter((e) => e.id !== naCelula.id));
          const restantes = idsSelecionados.filter((id) => id !== naCelula.id);
          setIdsSelecionados(restantes);
          if (selecionadoId === naCelula.id) setSelecionadoId(restantes[0] ?? null);
        }
      }
    },
    [modo, corChao, texturaChao, elementos, selecionadoId, idsSelecionados],
  );

  const selecionar = (id: string | null) => {
    setSelecionadoId(id);
    setIdsSelecionados(id ? [id] : []);
    arrastoRef.current = null;
    arrastoGrupoRef.current = null;
    ultimoDeltaRef.current = null;
    ultimaPintadaRef.current = null;
  };

  const selecionarVarios = (ids: string[]) => {
    setIdsSelecionados(ids);
    setSelecionadoId(ids[0] ?? null);
    arrastoRef.current = null;
    arrastoGrupoRef.current = null;
    ultimoDeltaRef.current = null;
    ultimaPintadaRef.current = null;
  };

  /** Começa a mover todos os elementos selecionados juntos. */
  const iniciarArrastoGrupo = (inicio: Celula) => {
    const originais = estadoRef.current.elementos
      .filter((elemento) => idsSelecionados.includes(elemento.id))
      .map((elemento) => ({ id: elemento.id, column: elemento.column, row: elemento.row }));
    if (originais.length < 2) return false;
    arrastoRef.current = null;
    arrastoGrupoRef.current = { inicio, originais };
    arrastoRegistradoRef.current = false;
    ultimoDeltaRef.current = { coluna: 0, linha: 0 };
    return true;
  };

  /** Conclui o retângulo de seleção, marcando os elementos que estão dentro dele. */
  const finalizarAreaSelecao = useCallback(() => {
    const area = areaSelecaoRef.current;
    if (!area) return;
    areaSelecaoRef.current = null;
    setAreaSelecao(null);
    const minCol = Math.min(area.inicio.coluna, area.fim.coluna);
    const maxCol = Math.max(area.inicio.coluna, area.fim.coluna);
    const minLinha = Math.min(area.inicio.linha, area.fim.linha);
    const maxLinha = Math.max(area.inicio.linha, area.fim.linha);
    const ids = estadoRef.current.elementos
      .filter(
        (elemento) =>
          elemento.column >= minCol &&
          elemento.column <= maxCol &&
          elemento.row >= minLinha &&
          elemento.row <= maxLinha,
      )
      .map((elemento) => elemento.id);
    setIdsSelecionados(ids);
    setSelecionadoId(ids[0] ?? null);
    arrastoRef.current = null;
    arrastoGrupoRef.current = null;
    ultimoDeltaRef.current = null;
  }, []);

  const preencherRetangulo = useCallback(
    (area: RetanguloChao) => {
      const minCol = Math.max(-LIMITE_COORDENADA, Math.min(area.inicio.coluna, area.fim.coluna));
      const maxCol = Math.min(LIMITE_COORDENADA, Math.max(area.inicio.coluna, area.fim.coluna));
      const minLinha = Math.max(-LIMITE_COORDENADA, Math.min(area.inicio.linha, area.fim.linha));
      const maxLinha = Math.min(LIMITE_COORDENADA, Math.max(area.inicio.linha, area.fim.linha));
      if (minCol > maxCol || minLinha > maxLinha) return;

      if (modo === 'retangulo-borracha') {
        // Retângulo de borracha: apaga o chão da área inteira e remove os
        // sprites/títulos que estiverem dentro dela.
        setChao((atual) => {
          const copia = { ...atual };
          for (let coluna = minCol; coluna <= maxCol; coluna += 1) {
            for (let linha = minLinha; linha <= maxLinha; linha += 1) {
              delete copia[chaveCelula(coluna, linha)];
            }
          }
          return copia;
        });
        setElementos((atual) =>
          atual.filter(
            (el) =>
              el.column < minCol ||
              el.column > maxCol ||
              el.row < minLinha ||
              el.row > maxLinha,
          ),
        );
        const removidos = new Set(
          estadoRef.current.elementos
            .filter(
              (el) =>
                el.column >= minCol &&
                el.column <= maxCol &&
                el.row >= minLinha &&
                el.row <= maxLinha,
            )
            .map((el) => el.id),
        );
        if (removidos.size > 0) {
          const restantes = idsSelecionados.filter((id) => !removidos.has(id));
          setIdsSelecionados(restantes);
          if (selecionadoId && removidos.has(selecionadoId)) setSelecionadoId(restantes[0] ?? null);
        }
        return;
      }

      const valorChao = juntarValorChao(corChao, texturaChao);
      setChao((atual) => {
        const novo = { ...atual };
        for (let coluna = minCol; coluna <= maxCol; coluna += 1) {
          for (let linha = minLinha; linha <= maxLinha; linha += 1) {
            novo[chaveCelula(coluna, linha)] = valorChao;
          }
        }
        return novo;
      });
    },
    [corChao, texturaChao, modo, selecionadoId, idsSelecionados],
  );

  // Se o botão for solto fora do quadro, conclui o retângulo mesmo assim.
  useEffect(() => {
    const finalizar = () => {
      if (!retanguloRef.current) return;
      preencherRetangulo(retanguloRef.current);
      retanguloRef.current = null;
      setRetangulo(null);
    };
    window.addEventListener('mouseup', finalizar);
    return () => window.removeEventListener('mouseup', finalizar);
  }, [preencherRetangulo]);

  // Soltar fora do quadro também conclui a seleção por área e o arrasto do grupo.
  useEffect(() => {
    const finalizar = () => {
      finalizarAreaSelecao();
      if (!arrastoGrupoRef.current) return;
      arrastoGrupoRef.current = null;
      arrastoRegistradoRef.current = false;
      ultimoDeltaRef.current = null;
    };
    window.addEventListener('mouseup', finalizar);
    return () => window.removeEventListener('mouseup', finalizar);
  }, [finalizarAreaSelecao]);

  const ajustarVisao = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const larguraConteudo = Math.max(1, extensao.maxCol - extensao.minCol + 1) * CELULA_BASE;
    const alturaConteudo = Math.max(1, extensao.maxRow - extensao.minRow + 1) * CELULA_BASE;
    const zoomNovo = Math.min(
      2,
      Math.max(
        ZOOM_MIN,
        Math.min((rect.width - 48) / larguraConteudo, (rect.height - 48) / alturaConteudo),
      ),
    );
    const centroColuna = ((extensao.minCol + extensao.maxCol + 1) / 2) * CELULA_BASE;
    const centroLinha = ((extensao.minRow + extensao.maxRow + 1) / 2) * CELULA_BASE;
    setZoom(zoomNovo);
    setPanX(rect.width / 2 - centroColuna * zoomNovo);
    setPanY(rect.height / 2 - centroLinha * zoomNovo);
  }, [extensao]);

  const centralizarEm = useCallback((coluna: number, linha: number) => {
    const container = containerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    setPanX(rect.width / 2 - (coluna + 0.5) * CELULA_BASE * zoom);
    setPanY(rect.height / 2 - (linha + 0.5) * CELULA_BASE * zoom);
  }, [zoom]);

  /** Enquadra uma área recém-gerada na tela. */
  const enquadrarArea = useCallback(
    (coluna: number, linha: number, largura: number, altura: number) => {
      const container = containerRef.current;
      if (!container) return;
      const rect = container.getBoundingClientRect();
      const larguraConteudo = Math.max(1, largura) * CELULA_BASE;
      const alturaConteudo = Math.max(1, altura) * CELULA_BASE;
      const zoomNovo = Math.min(
        2,
        Math.max(
          ZOOM_MIN,
          Math.min((rect.width - 48) / larguraConteudo, (rect.height - 48) / alturaConteudo),
        ),
      );
      const centroColuna = (coluna + largura / 2) * CELULA_BASE;
      const centroLinha = (linha + altura / 2) * CELULA_BASE;
      setZoom(zoomNovo);
      setPanX(rect.width / 2 - centroColuna * zoomNovo);
      setPanY(rect.height / 2 - centroLinha * zoomNovo);
    },
    [],
  );

  const gerarMapa = () => {
    const dimensoes = dimensoesGeracao(tamanhoGerador);
    const vazio = Object.keys(chao).length === 0 && elementos.length === 0;
    let base = { coluna: 0, linha: 0 };

    if (!substituirGerado && !vazio) {
      const candidatos = [
        { coluna: extensao.maxCol + 4, linha: extensao.minRow },
        { coluna: extensao.minCol, linha: extensao.maxRow + 4 },
        { coluna: extensao.minCol - 4 - dimensoes.largura, linha: extensao.minRow },
      ];
      const encontrado = candidatos.find(
        (candidato) =>
          candidato.coluna >= -LIMITE_COORDENADA &&
          candidato.linha >= -LIMITE_COORDENADA &&
          candidato.coluna + dimensoes.largura - 1 <= LIMITE_COORDENADA &&
          candidato.linha + dimensoes.altura - 1 <= LIMITE_COORDENADA,
      );
      if (!encontrado) {
        setMensagemGerador(
          'Não há espaço livre ao lado do mapa atual. Ative "Substituir o mapa atual" ou use um tamanho menor.',
        );
        return;
      }
      base = encontrado;
    }

    const limiteElementos = substituirGerado ? 200 : Math.max(0, 200 - elementos.length);
    if (limiteElementos < 8) {
      setMensagemGerador(
        'O mapa já está no limite de 200 elementos. Ative "Substituir o mapa atual" ou apague alguns elementos.',
      );
      return;
    }

    registrarHistorico();
    const resultado = gerarMapaAleatorio({
      tipo: tipoGerador,
      tamanho: tamanhoGerador,
      coluna: base.coluna,
      linha: base.linha,
      limiteElementos,
    });

    if (substituirGerado) {
      setChao(resultado.chao);
      setElementos(resultado.elementos);
    } else {
      setChao((atual) => ({ ...atual, ...resultado.chao }));
      setElementos((atual) => [...atual, ...resultado.elementos]);
    }
    selecionar(null);
    const rotulo = geradoresMapa.find((gerador) => gerador.chave === tipoGerador)?.rotulo ?? 'Mapa';
    setMensagemGerador(
      `${rotulo} gerado com ${resultado.elementos.length} elemento(s) e ${Object.keys(resultado.chao).length} célula(s) de chão. Revise e clique em "Salvar mapa".`,
    );
    enquadrarArea(base.coluna, base.linha, dimensoes.largura, dimensoes.altura);
  };

  const exportarArquivoMapa = () => {
    try {
      const conteudo = exportarMapaJson({ nome: mapa.name, chao, elementos });
      const nomeArquivo = nomeArquivoMapa(mapa.name);
      const blob = new Blob([conteudo], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = nomeArquivo;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setMensagemArquivo({ texto: `Mapa exportado como ${nomeArquivo}.`, erro: false });
    } catch {
      setMensagemArquivo({ texto: 'Não foi possível exportar o mapa.', erro: true });
    }
  };

  const importarArquivoMapa = async (evento: React.ChangeEvent<HTMLInputElement>) => {
    const arquivo = evento.target.files?.[0];
    evento.target.value = '';
    if (!arquivo) return;
    if (arquivo.size > 2 * 1024 * 1024) {
      setMensagemArquivo({
        texto: 'O arquivo é maior que 2 MB. Exporte um mapa menor para importar.',
        erro: true,
      });
      return;
    }
    const temConteudo = elementos.length > 0 || Object.keys(chao).length > 0;
    if (
      temConteudo &&
      !window.confirm('Importar este JSON substitui o chão e os elementos atuais. Deseja continuar?')
    ) {
      return;
    }
    try {
      const texto = await arquivo.text();
      const resultado = lerMapaJson(texto);
      registrarHistorico();
      setChao(resultado.chao);
      setElementos(resultado.elementos);
      selecionar(null);

      const celulas = [
        ...Object.keys(resultado.chao).map(lerChaveCelula),
        ...resultado.elementos.map((elemento) => ({ coluna: elemento.column, linha: elemento.row })),
      ];
      if (celulas.length > 0) {
        let minCol = Number.POSITIVE_INFINITY;
        let maxCol = Number.NEGATIVE_INFINITY;
        let minRow = Number.POSITIVE_INFINITY;
        let maxRow = Number.NEGATIVE_INFINITY;
        for (const celula of celulas) {
          minCol = Math.min(minCol, celula.coluna);
          maxCol = Math.max(maxCol, celula.coluna);
          minRow = Math.min(minRow, celula.linha);
          maxRow = Math.max(maxRow, celula.linha);
        }
        enquadrarArea(minCol, minRow, maxCol - minCol + 1, maxRow - minRow + 1);
      }

      setMensagemArquivo({
        texto: `JSON importado: ${resultado.elementos.length} elemento(s) e ${Object.keys(resultado.chao).length} célula(s) de chão. Clique em "Salvar mapa" para gravar.`,
        erro: false,
      });
    } catch (erro) {
      setMensagemArquivo({
        texto: erro instanceof Error ? erro.message : 'Não foi possível importar o JSON do mapa.',
        erro: true,
      });
    }
  };

  const duplicarSelecionado = useCallback(() => {
    if (!selecionadoId) return;
    const atual = estadoRef.current;
    const original = atual.elementos.find((elemento) => elemento.id === selecionadoId);
    if (!original) return;
    registrarHistorico();
    const destino = proximaCelulaLivre(atual.elementos, original.column, original.row);
    const copia: ElementoMapa = {
      ...original,
      id: crypto.randomUUID(),
      column: destino.coluna,
      row: destino.linha,
      name: `${original.name} (cópia)`.slice(0, 80),
    };
    setElementos([...atual.elementos, copia]);
    setSelecionadoId(copia.id);
    setIdsSelecionados([copia.id]);
  }, [selecionadoId, registrarHistorico]);

  const excluirSelecionados = () => {
    if (idsSelecionados.length === 0) return;
    const alvos = new Set(idsSelecionados);
    registrarHistorico();
    setElementos((atual) => atual.filter((elemento) => !alvos.has(elemento.id)));
    setSelecionadoId(null);
    setIdsSelecionados([]);
  };

  const colocarElemento = useCallback(
    (coluna: number, linha: number) => {
      if (!celulaValida(coluna, linha)) return;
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
      if (!selecionadoId || !celulaValida(coluna, linha)) return;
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
      registrarHistorico();
      pintarCelula(celula.coluna, celula.linha);
    } else if (modoEfetivo === 'retangulo-chao' || modoEfetivo === 'retangulo-borracha') {
      if (!celulaValida(celula.coluna, celula.linha)) return;
      registrarHistorico();
      const area = { inicio: celula, fim: celula };
      retanguloRef.current = area;
      setRetangulo(area);
    } else if (modoEfetivo === 'colocar-sprite' || modoEfetivo === 'colocar-titulo') {
      if (!celulaValida(celula.coluna, celula.linha)) return;
      const ocupada = elementos.some((e) => e.column === celula.coluna && e.row === celula.linha);
      if (!ocupada) registrarHistorico();
      colocarElemento(celula.coluna, celula.linha);
    } else if (modoEfetivo === 'selecionar-area') {
      const clicado = elementos.find(
        (e) => e.column === celula.coluna && e.row === celula.linha,
      );
      if (clicado && idsSelecionados.includes(clicado.id) && iniciarArrastoGrupo(celula)) {
        return;
      }
      if (clicado) {
        selecionar(clicado.id);
        arrastoRef.current = {
          id: clicado.id,
          colunaInicial: clicado.column,
          linhaInicial: clicado.row,
        };
        arrastoRegistradoRef.current = false;
        return;
      }
      selecionarVarios([]);
      const area = { inicio: celula, fim: celula };
      areaSelecaoRef.current = area;
      setAreaSelecao(area);
    } else {
      const clicado = elementos.find(
        (e) => e.column === celula.coluna && e.row === celula.linha,
      );
      if (clicado) {
        if (
          idsSelecionados.length > 1 &&
          idsSelecionados.includes(clicado.id) &&
          iniciarArrastoGrupo(celula)
        ) {
          return;
        }
        selecionar(clicado.id);
        arrastoRef.current = {
          id: clicado.id,
          colunaInicial: clicado.column,
          linhaInicial: clicado.row,
        };
        arrastoRegistradoRef.current = false;
      } else {
        selecionar(null);
        // Arrastar o fundo do quadro também move a câmera.
        iniciarPan(evento.clientX, evento.clientY);
      }
    }
  };

  const onMouseMove = (evento: React.MouseEvent) => {
    setMouseCelula(celulaDoMouse(evento.clientX, evento.clientY));

    if (areaSelecaoRef.current && evento.buttons === 1) {
      const celula = celulaDoMouse(evento.clientX, evento.clientY);
      if (celula) {
        const area = { inicio: areaSelecaoRef.current.inicio, fim: celula };
        areaSelecaoRef.current = area;
        setAreaSelecao(area);
      }
      return;
    }

    if (arrastoGrupoRef.current && evento.buttons === 1) {
      const grupo = arrastoGrupoRef.current;
      const celula = celulaDoMouse(evento.clientX, evento.clientY);
      if (!celula) return;
      const delta = {
        coluna: celula.coluna - grupo.inicio.coluna,
        linha: celula.linha - grupo.inicio.linha,
      };
      if (
        ultimoDeltaRef.current?.coluna === delta.coluna &&
        ultimoDeltaRef.current?.linha === delta.linha
      ) {
        return;
      }
      const ids = new Set(grupo.originais.map((item) => item.id));
      const propostas = grupo.originais.map((item) => ({
        id: item.id,
        column: item.column + delta.coluna,
        row: item.row + delta.linha,
      }));
      const ocupadas = new Set(
        estadoRef.current.elementos
          .filter((item) => !ids.has(item.id))
          .map((item) => chaveCelula(item.column, item.row)),
      );
      const valido = propostas.every(
        (proposta) =>
          celulaValida(proposta.column, proposta.row) &&
          !ocupadas.has(chaveCelula(proposta.column, proposta.row)),
      );
      if (!valido) return;
      if (!arrastoRegistradoRef.current) {
        registrarHistorico();
        arrastoRegistradoRef.current = true;
      }
      const destinos = new Map(propostas.map((proposta) => [proposta.id, proposta]));
      setElementos((atual) =>
        atual.map((item) => {
          const destino = destinos.get(item.id);
          return destino ? { ...item, column: destino.column, row: destino.row } : item;
        }),
      );
      ultimoDeltaRef.current = delta;
      return;
    }

    if (retanguloRef.current && evento.buttons === 1) {
      const celula = celulaDoMouse(evento.clientX, evento.clientY);
      if (celula) {
        const area = { inicio: retanguloRef.current.inicio, fim: celula };
        retanguloRef.current = area;
        setRetangulo(area);
      }
      return;
    }

    if (arrastoRef.current && selecionadoId) {
      const celula = celulaDoMouse(evento.clientX, evento.clientY);
      if (celula && celulaValida(celula.coluna, celula.linha)) {
        const ocupada = estadoRef.current.elementos.some(
          (item) =>
            item.id !== selecionadoId &&
            item.column === celula.coluna &&
            item.row === celula.linha,
        );
        if (ocupada) return;
        const atual = estadoRef.current.elementos.find((item) => item.id === selecionadoId);
        if (atual && (atual.column !== celula.coluna || atual.row !== celula.linha)) {
          if (!arrastoRegistradoRef.current) {
            registrarHistorico();
            arrastoRegistradoRef.current = true;
          }
          moverSelecionado(celula.coluna, celula.linha);
        }
      }
      return;
    }

    if ((modo === 'pincel-chao' || modo === 'borracha-chao') && evento.buttons === 1) {
      const celula = celulaDoMouse(evento.clientX, evento.clientY);
      if (celula) pintarCelula(celula.coluna, celula.linha);
    }
  };

  const onMouseUp = () => {
    finalizarAreaSelecao();
    if (retanguloRef.current) {
      preencherRetangulo(retanguloRef.current);
      retanguloRef.current = null;
      setRetangulo(null);
    }
    arrastoRef.current = null;
    arrastoGrupoRef.current = null;
    ultimoDeltaRef.current = null;
    arrastoRegistradoRef.current = false;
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
        <div style={{ display: 'flex', gap: '0.25rem', alignItems: 'center' }}>
          <button
            type="button"
            className="editor-botao-icone"
            onClick={desfazer}
            disabled={historicoRef.current.passado.length === 0}
            title="Desfazer (Ctrl+Z)"
            aria-label="Desfazer"
          >
            ↶
          </button>
          <button
            type="button"
            className="editor-botao-icone"
            onClick={refazer}
            disabled={historicoRef.current.futuro.length === 0}
            title="Refazer (Ctrl+Shift+Z)"
            aria-label="Refazer"
          >
            ↷
          </button>
        </div>
        <button
          type="button"
          className={`editor-geradores-toggle${painelGeradorAberto ? ' ativo' : ''}`}
          onClick={() => setPainelGeradorAberto((valor) => !valor)}
          aria-expanded={painelGeradorAberto}
          aria-controls="editor-geradores"
          title="Gerar uma vila, dungeon ou floresta"
        >
          🧭 Geradores
        </button>
        <button
          type="button"
          className="editor-geradores-toggle"
          onClick={() => inputImportacaoRef.current?.click()}
          title="Importar o mapa de um arquivo JSON"
        >
          📥 Importar JSON
        </button>
        <input
          ref={inputImportacaoRef}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={importarArquivoMapa}
          aria-label="Importar mapa em JSON"
        />
        <button
          type="button"
          className="editor-geradores-toggle"
          onClick={exportarArquivoMapa}
          title="Baixar o mapa atual como JSON"
        >
          📤 Exportar JSON
        </button>
        <span className="editor-mapa-status">
          {sujo && <span className="editor-status-sujo">● não salvo</span>}
          <span>Zoom {Math.round(zoom * 100)}%</span>
          <span>{elementos.length} elemento(s)</span>
          {idsSelecionados.length > 1 && <span>{idsSelecionados.length} selecionados</span>}
          <span>{Object.keys(chao).length} célula(s) de chão</span>
          {mouseCelula && <span>Célula {mouseCelula.coluna},{mouseCelula.linha}</span>}
        </span>

        {mensagemArquivo && (
          <p
            className={`editor-arquivo-mensagem${mensagemArquivo.erro ? ' erro' : ''}`}
            role="status"
          >
            {mensagemArquivo.texto}
          </p>
        )}

      {painelGeradorAberto && (
        <div className="editor-geradores" id="editor-geradores" role="region" aria-label="Geradores de mapas">
          <div className="editor-geradores-cabecalho">
            <div>
              <strong>Geradores de mapas</strong>
              <p className="editor-geradores-dica">
                Cria um mapa novo ao lado do conteúdo atual. Escolha o tipo e o tamanho, gere quantas vezes quiser e ajuste no editor.
              </p>
            </div>
            <button
              type="button"
              className="editor-geradores-fechar"
              onClick={() => setPainelGeradorAberto(false)}
              aria-label="Fechar geradores"
            >
              ×
            </button>
          </div>

          <div className="editor-geradores-cards">
            {geradoresMapa.map((gerador) => {
              const ativo = tipoGerador === gerador.chave;
              return (
                <button
                  key={gerador.chave}
                  type="button"
                  className={`editor-gerador-card${ativo ? ' ativo' : ''}`}
                  onClick={() => {
                    setTipoGerador(gerador.chave);
                    setMensagemGerador('');
                  }}
                  aria-pressed={ativo}
                >
                  <span className="editor-gerador-glifo" aria-hidden="true">{gerador.glifo}</span>
                  <span className="editor-gerador-nome">{gerador.rotulo}</span>
                  <span className="editor-gerador-descricao">{gerador.descricao}</span>
                </button>
              );
            })}
          </div>

          <div className="editor-geradores-controles">
            <label className="editor-gerador-campo">
              <span>Tamanho</span>
              <select
                value={tamanhoGerador}
                onChange={(evento) => setTamanhoGerador(evento.target.value as TamanhoGeracao)}
              >
                {tamanhosGeracao.map((tamanho) => (
                  <option key={tamanho.chave} value={tamanho.chave}>{tamanho.rotulo}</option>
                ))}
              </select>
            </label>
            <label className="editor-gerador-substituir">
              <input
                type="checkbox"
                checked={substituirGerado}
                onChange={(evento) => setSubstituirGerado(evento.target.checked)}
              />
              Substituir o mapa atual
            </label>
            <button type="button" className="editor-gerador-gerar" onClick={gerarMapa}>
              ✨ Gerar {geradorSelecionado.rotulo.toLowerCase()}
            </button>
          </div>

          {substituirGerado && (
            <p className="editor-geradores-aviso">
              O chão e os elementos atuais serão apagados. Dá para desfazer com Ctrl+Z antes de salvar.
            </p>
          )}
          {mensagemGerador && (
            <p className="editor-geradores-mensagem" role="status">{mensagemGerador}</p>
          )}
        </div>
      )}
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
        {(modo === 'pincel-chao' || modo === 'retangulo-chao') && (
          <>
            <div className="editor-cores-chao">
              <span style={{ fontSize: '0.75rem' }}>Cor do chão:</span>
              {CORES_CHAO.map((cor) => (
                <button
                  key={cor.cor}
                  type="button"
                  className={corChao === cor.cor ? 'ativo' : undefined}
                  style={{ background: cor.cor }}
                  title={cor.nome}
                  aria-label={`Cor ${cor.nome}`}
                  onClick={() => setCorChao(cor.cor)}
                />
              ))}
              <input
                type="color"
                value={corChao}
                onChange={(evento) => setCorChao(evento.target.value)}
                title="Escolher outra cor"
                aria-label="Cor personalizada do chão"
              />
            </div>
            <div className="editor-texturas-chao">
              <span style={{ fontSize: '0.75rem' }}>Textura:</span>
              <button
                type="button"
                className={texturaChao === null ? 'ativo' : undefined}
                onClick={() => setTexturaChao(null)}
                aria-pressed={texturaChao === null}
                title="Sem textura, só a cor escolhida"
              >
                Nenhuma
              </button>
              {texturasChao.map((textura) => {
                const ativa = texturaChao === textura.chave;
                return (
                  <button
                    key={textura.chave}
                    type="button"
                    className={ativa ? 'ativo' : undefined}
                    onClick={() => {
                      setTexturaChao(ativa ? null : textura.chave);
                      if (!ativa) setCorChao(textura.corPadrao);
                    }}
                    aria-pressed={ativa}
                    title={`Textura de ${textura.rotulo.toLowerCase()}`}
                  >
                    <span
                      className="editor-textura-preview"
                      style={estiloChao(juntarValorChao(textura.corPadrao, textura.chave))}
                      aria-hidden="true"
                    />
                    {textura.rotulo}
                  </button>
                );
              })}
            </div>
          </>
        )}
        {modo === 'colocar-sprite' && (
          <div className="editor-paleta">
            <div className="editor-paleta-grupos">
              {gruposIcones.map((grupo) => (
                <button
                  key={grupo}
                  type="button"
                  className={grupoIcone === grupo ? 'ativo' : undefined}
                  onClick={() => setGrupoIcone(grupo)}
                >
                  {grupo}
                </button>
              ))}
            </div>
            <div className="editor-paleta-icones">
              {iconesPorGrupo(grupoIcone).map((item) => {
                const ativo = !spriteCustom && spriteIcon === item.chave;
                return (
                  <button
                    key={item.chave}
                    type="button"
                    className={ativo ? 'ativo' : undefined}
                    onClick={() => { setSpriteIcon(item.chave); setSpriteCustom(null); }}
                    title={item.rotulo}
                    aria-label={item.rotulo}
                  >
                    {item.glifo}
                  </button>
                );
              })}
              {spriteCustom && (
                <span className="editor-paleta-custom">Sprite próprio: {spriteCustom.name}</span>
              )}
            </div>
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
          <button
            type="button"
            onClick={ajustarVisao}
            title="Ajustar o mapa à tela"
            aria-label="Ajustar o mapa à tela"
            style={{ padding: '0.1rem 0.45rem', fontSize: '0.75rem', cursor: 'pointer' }}
          >
            ⤢
          </button>
          <button
            type="button"
            onClick={() => selecionado && centralizarEm(selecionado.column, selecionado.row)}
            disabled={!selecionado}
            title="Centralizar o elemento selecionado"
            aria-label="Centralizar elemento selecionado"
            style={{ padding: '0.1rem 0.45rem', fontSize: '0.75rem', cursor: selecionado ? 'pointer' : 'not-allowed', opacity: selecionado ? 1 : 0.45 }}
          >
            ◎
          </button>
          <button
            type="button"
            onClick={() => setMostrarGrade((valor) => !valor)}
            className={mostrarGrade ? 'ativo' : undefined}
            title={mostrarGrade ? 'Ocultar grade' : 'Mostrar grade'}
            aria-pressed={mostrarGrade}
            aria-label="Alternar grade do mapa"
            style={{ padding: '0.1rem 0.45rem', fontSize: '0.75rem', cursor: 'pointer', borderColor: mostrarGrade ? 'var(--dnd-ouro)' : 'var(--dnd-borda)' }}
          >
            ▦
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
          Botão direito/meio ou arrastar o fundo = navegar (pan) &middot; Roda com Ctrl = zoom &middot; Delete = remover seleção &middot; Ctrl+Z/Y = desfazer/refazer &middot; Ctrl+S = salvar &middot;
          {modo === 'pincel-chao' ? 'Arraste para pintar chão' : ''}
          {modo === 'retangulo-chao' ? 'Arraste para preencher uma área de chão' : ''}
          {modo === 'borracha-chao' ? 'Arraste para apagar chão, sprites e títulos' : ''}
          {modo === 'retangulo-borracha' ? 'Arraste para apagar uma área de chão, sprites e títulos' : ''}
          {modo === 'selecao' ? 'Arraste um elemento para mover; setas também movem' : ''}
          {modo === 'selecionar-area' ? 'Arraste para selecionar uma área; arraste um elemento selecionado para mover o grupo' : ''}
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
            // Grade desenhada no próprio quadro (viewport) e alinhada ao pan/zoom:
            // assim o quadriculado cobre a tela inteira em qualquer direção,
            // inclusive coordenadas negativas, sem depender dos limites do mapa.
            backgroundImage: mostrarGrade
              ? `
              repeating-linear-gradient(to right, var(--dnd-borda) 0, var(--dnd-borda) 1px, transparent 1px, transparent ${tamanhoCelula}px),
              repeating-linear-gradient(to bottom, var(--dnd-borda) 0, var(--dnd-borda) 1px, transparent 1px, transparent ${tamanhoCelula}px)
            `
              : 'none',
            backgroundSize: `${tamanhoCelula}px ${tamanhoCelula}px`,
            backgroundPosition: `${panX}px ${panY}px`,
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
            // O div do mundo é só a origem (0,0) do sistema de coordenadas;
            // não tem tamanho próprio para o quadro continuar infinito.
            width: 0,
            height: 0,
            transform: `translate(${panX}px, ${panY}px) scale(${zoom})`,
            transformOrigin: '0 0',
            overflow: 'visible',
          }}
        >
          {Object.entries(chao).map(([chave, valor]) => {
            const { coluna, linha } = lerChaveCelula(chave);
            const sobre = elementoNaCelula(coluna, linha);
            return (
              <div
                key={chave}
                style={{
                  ...estiloChao(valor),
                  position: 'absolute',
                  left: coluna * CELULA_BASE,
                  top: linha * CELULA_BASE,
                  width: CELULA_BASE,
                  height: CELULA_BASE,
                  border: sobre ? 'none' : '1px solid rgba(0,0,0,0.15)',
                  boxSizing: 'border-box',
                  zIndex: 1,
                }}
              />
            );
          })}
          {elementos.map((el) => {
            const sel = idsSelecionados.includes(el.id);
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
                {(el.referencia || el.destino || el.texto || (el.lootItems?.length ?? 0) > 0) && (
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
                    {el.referencia ? '🔗' : ''}{el.destino ? '↗' : ''}{el.texto ? '📄' : ''}{(el.lootItems?.length ?? 0) > 0 ? '🎁' : ''}
                  </span>
                )}
              </div>
            );
          })}

          {retangulo && (
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                left: Math.min(retangulo.inicio.coluna, retangulo.fim.coluna) * CELULA_BASE,
                top: Math.min(retangulo.inicio.linha, retangulo.fim.linha) * CELULA_BASE,
                width: (Math.abs(retangulo.fim.coluna - retangulo.inicio.coluna) + 1) * CELULA_BASE,
                height: (Math.abs(retangulo.fim.linha - retangulo.inicio.linha) + 1) * CELULA_BASE,
                backgroundColor: modo === 'retangulo-borracha' ? 'rgba(255,0,0,0.15)' : `${corChao}44`,
                border: `2px dashed ${modo === 'retangulo-borracha' ? 'red' : corChao}`,
                boxSizing: 'border-box',
                pointerEvents: 'none',
                zIndex: 3,
              }}
            />
          )}

          {areaSelecao && (
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                left: Math.min(areaSelecao.inicio.coluna, areaSelecao.fim.coluna) * CELULA_BASE,
                top: Math.min(areaSelecao.inicio.linha, areaSelecao.fim.linha) * CELULA_BASE,
                width: (Math.abs(areaSelecao.fim.coluna - areaSelecao.inicio.coluna) + 1) * CELULA_BASE,
                height: (Math.abs(areaSelecao.fim.linha - areaSelecao.inicio.linha) + 1) * CELULA_BASE,
                backgroundColor: 'rgb(96 165 250 / 0.16)',
                border: '2px dashed #60a5fa',
                boxSizing: 'border-box',
                pointerEvents: 'none',
                zIndex: 4,
              }}
            />
          )}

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

      {idsSelecionados.length > 1 ? (
        <aside className="editor-mapa-inspetor" aria-label="Seleção de elementos">
          <h3 style={{ margin: '0 0 0.5rem', fontSize: '0.95rem' }}>
            🧩 {idsSelecionados.length} elementos selecionados
          </h3>
          <p className="texto-dnd" style={{ fontSize: '0.78rem', marginTop: 0 }}>
            Arraste um dos elementos destacados para mover o grupo inteiro. As setas também movem
            (Shift = 5 células) e Delete apaga todos.
          </p>
          <ul className="editor-selecao-lista">
            {elementos
              .filter((elemento) => idsSelecionados.includes(elemento.id))
              .slice(0, 14)
              .map((elemento) => (
                <li key={elemento.id}>
                  <span aria-hidden="true">
                    {elemento.tipo === 'titulo'
                      ? '🏷️'
                      : elemento.spriteId
                        ? '🖼️'
                        : glifoDe(elemento.icon as IconeMapa | null)}
                  </span>
                  <span>{elemento.name}</span>
                </li>
              ))}
            {idsSelecionados.length > 14 && (
              <li>
                <span aria-hidden="true">…</span>
                <span>e mais {idsSelecionados.length - 14} elemento(s)</span>
              </li>
            )}
          </ul>
          <div style={{ marginTop: '0.7rem', display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={excluirSelecionados}
              style={{
                flex: 1,
                padding: '0.25rem 0.5rem',
                fontSize: '0.8rem',
                border: '1px solid #b91c1c',
                borderRadius: '6px',
                cursor: 'pointer',
                background: 'transparent',
                color: '#fca5a5',
              }}
            >
              Excluir seleção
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
              Limpar seleção
            </button>
          </div>
        </aside>
      ) : selecionado ? (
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
              <label style={{ display: 'block', fontSize: '0.75rem', marginTop: '0.5rem' }}>Loot do catálogo</label>
              <EditorLoot
                key={selecionado.id}
                lootItems={selecionado.lootItems ?? []}
                itens={aventura?.itens ?? []}
                aoMudar={(lootItems) => atualizarSelecionado({ lootItems })}
              />
              <label style={{ display: 'block', fontSize: '0.75rem', marginTop: '0.5rem' }}>Observação de loot</label>
              <textarea
                rows={1}
                value={selecionado.loot ?? ''}
                onChange={(evento) =>
                  atualizarSelecionado({ loot: evento.target.value || null })
                }
                placeholder="Texto livre, ex.: 2d6 po escondidos sob a palha"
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
                      aventura.npcs,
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
                  {aventura.npcs.length > 0 && (
                    <optgroup label="NPCs e aliados da aventura">
                      {aventura.npcs.map((npc) => (
                        <option key={`npc-${npc.id}`} value={`npc|${npc.id}`}>
                          {npc.name}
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
                <>
                  <p style={{ fontSize: '0.72rem', margin: '0.2rem 0 0', color: 'var(--dnd-texto-suave)' }}>
                    Vinculado a <strong>{selecionado.referencia.nome}</strong>
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      const referencia = selecionado.referencia;
                      if (!referencia) return;
                      const destino = referencia.tipo === 'npc'
                        ? `/dnd/npcs/${referencia.id}`
                        : referencia.tipo === 'entidade'
                          ? `/dnd/aventuras/${aventura.aventuraId}/entidades#entidade-${referencia.id}`
                          : `/dnd/bestiario?busca=${encodeURIComponent(referencia.nome)}`;
                      window.open(destino, '_blank', 'noopener,noreferrer');
                    }}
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
                    {selecionado.referencia.tipo === 'npc'
                      ? `Abrir ficha de “${selecionado.referencia.nome}” em nova aba ↗`
                      : selecionado.referencia.tipo === 'entidade'
                        ? `Abrir entidade “${selecionado.referencia.nome}” em nova aba ↗`
                        : `Buscar “${selecionado.referencia.nome}” no bestiário ↗`}
                  </button>
                </>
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
              <label style={{ display: 'block', fontSize: '0.75rem', marginTop: '0.5rem' }}>
                Texto da aventura
                <select
                  value={selecionado.texto?.itemId ?? ''}
                  onChange={(evento) => {
                    const alvo = aventura.textos.find((item) => item.id === evento.target.value);
                    const texto: TextoElemento | null = alvo
                      ? { itemId: alvo.id, nome: alvo.name }
                      : null;
                    atualizarSelecionado({ texto });
                  }}
                  style={{ width: '100%', fontSize: '0.8rem', padding: '0.2rem', marginTop: '0.1rem' }}
                >
                  <option value="">Sem texto</option>
                  {aventura.textos.map((item) => (
                    <option key={item.id} value={item.id}>{item.name}</option>
                  ))}
                </select>
              </label>
              {selecionado.texto && (
                <button
                  type="button"
                  onClick={() =>
                    window.open(
                      `/dnd/aventuras/${aventura.aventuraId}/itens/${selecionado.texto?.itemId}?visualizar=1`,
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
                  Abrir “{selecionado.texto.nome}” em nova aba ↗
                </button>
              )}
            </>
          )}
          <div style={{ marginTop: '0.7rem', display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={duplicarSelecionado}
              style={{
                flex: 1,
                padding: '0.25rem 0.5rem',
                fontSize: '0.8rem',
                border: '1px solid var(--dnd-ouro)',
                borderRadius: '6px',
                cursor: 'pointer',
                background: 'transparent',
                color: 'var(--dnd-ouro)',
              }}
            >
              Duplicar
            </button>
            <button
              type="button"
              onClick={() => {
                registrarHistorico();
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
            <li><strong>Selecionar área:</strong> arraste um retângulo para marcar vários elementos; arraste um deles para mover o grupo e Delete apaga todos.</li>
            <li><strong>Chão:</strong> pinte com o pincel ou arraste um retângulo para preencher a sala; a borracha apaga célula a célula e o retângulo de borracha apaga áreas inteiras.</li>
            <li><strong>Título:</strong> escreva o nome, escolha o tamanho e clique no mapa.</li>
            <li><strong>Sprites próprios:</strong> envie uma imagem e use como elemento.</li>
            <li><strong>Ctrl+clique:</strong> força selecionar/mover com qualquer ferramenta.</li>
            <li><strong>Setas:</strong> movem o(s) selecionado(s); Shift+seta anda 5 células.</li>
          </ul>
          <p className="editor-mapa-dica-atalho">
            Delete remove a seleção · Esc limpa a seleção · Ctrl+D duplica · Ctrl+Z/Y desfaz/refaz · Ctrl+S salva · Ctrl+roda dá zoom · ⛶ tela cheia · ⤢ ajusta à tela
          </p>
          {elementos.length > 0 && (
            <div className="editor-mapa-lista">
              <h3>Elementos ({elementos.length})</h3>
              <ul>
                {elementos.map((elemento) => (
                  <li key={elemento.id}>
                    <button
                      type="button"
                      onClick={() => {
                        selecionar(elemento.id);
                        centralizarEm(elemento.column, elemento.row);
                      }}
                    >
                      <span aria-hidden="true">
                        {elemento.tipo === 'titulo'
                          ? '🏷️'
                          : elemento.spriteId
                            ? '🖼️'
                            : glifoDe(elemento.icon as IconeMapa | null)}
                      </span>
                      <span>{elemento.name}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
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
