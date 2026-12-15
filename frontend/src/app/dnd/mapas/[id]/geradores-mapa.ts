import type { ElementoMapa, IconeMapa } from '../../dados-ficha';

/** Geradores prontos do editor de mapas: vila, dungeon e floresta. */
export type TipoGeradorMapa = 'vila' | 'dungeon' | 'floresta';
export type TamanhoGeracao = 'pequeno' | 'medio' | 'grande';

export type DimensoesGeracao = { largura: number; altura: number };

export type ResultadoGeracao = {
  chao: Record<string, string>;
  elementos: ElementoMapa[];
  largura: number;
  altura: number;
  coluna: number;
  linha: number;
};

export type OpcoesGeracao = {
  tipo: TipoGeradorMapa;
  tamanho: TamanhoGeracao;
  /** Célula onde o canto superior esquerdo do mapa gerado começa. */
  coluna: number;
  linha: number;
  /** Quantos elementos ainda cabem no mapa (o backend aceita até 200). */
  limiteElementos: number;
  /** Semente opcional para repetir uma geração. */
  semente?: number;
};

export const geradoresMapa: {
  chave: TipoGeradorMapa;
  rotulo: string;
  glifo: string;
  descricao: string;
}[] = [
  {
    chave: 'vila',
    rotulo: 'Vila',
    glifo: '🏘️',
    descricao: 'Estradas, praça, casas com porta, árvores e moradores.',
  },
  {
    chave: 'dungeon',
    rotulo: 'Dungeon',
    glifo: '🏰',
    descricao: 'Salas conectadas por corredores, portas, monstros e tesouros.',
  },
  {
    chave: 'floresta',
    rotulo: 'Floresta',
    glifo: '🌳',
    descricao: 'Rio, trilha, clareira com fogueira e criaturas escondidas.',
  },
];

const DIMENSOES: Record<TamanhoGeracao, DimensoesGeracao> = {
  pequeno: { largura: 24, altura: 18 },
  medio: { largura: 34, altura: 26 },
  grande: { largura: 46, altura: 32 },
};

export const tamanhosGeracao: { chave: TamanhoGeracao; rotulo: string }[] = [
  { chave: 'pequeno', rotulo: 'Pequeno' },
  { chave: 'medio', rotulo: 'Médio' },
  { chave: 'grande', rotulo: 'Grande' },
];

export function dimensoesGeracao(tamanho: TamanhoGeracao): DimensoesGeracao {
  return DIMENSOES[tamanho];
}

/**
 * Faixa prática do quadro infinito: coordenadas inteiras de -1.000.000 a
 * 1.000.000 (inclusive negativas). O backend valida a mesma faixa.
 */
export const LIMITE_COORDENADA = 1_000_000;

const CORES = {
  grama: '#3f7d3a|grama',
  gramaEscura: '#2f6b34|grama',
  terra: '#7c5a37|areia',
  estrada: '#8a6640|areia',
  pedra: '#6b7280|pedra',
  pedraEscura: '#4b5563|pedra',
  madeira: '#8b4513|madeira',
  agua: '#2f6f9f|agua',
  areia: '#d6bd7d|areia',
  musgo: '#4f7a41|grama',
};

const NOMES_CASAS = [
  'Taverna',
  'Ferreiro',
  'Templo',
  'Mercado',
  'Casa do padeiro',
  'Estábulo',
  'Boticário',
  'Prefeitura',
  'Casa do caçador',
  'Armazém',
  'Hospedaria',
  'Oficina',
];

const NOMES_SALAS = ['Entrada', 'Corredor', 'Câmara', 'Cripta', 'Santuário', 'Cozinha', 'Prisão', 'Arsenal'];

const MONSTROS_DUNGEON: IconeMapa[] = [
  'esqueleto',
  'goblin',
  'rato',
  'aranha',
  'morcego',
  'zumbi',
  'fantasma',
  'serpente',
];

const MONSTROS_FLORESTA: IconeMapa[] = ['lobo', 'aranha', 'serpente', 'morcego', 'goblin'];

const MOBILIAS_CASA: IconeMapa[] = ['mesa', 'cama', 'barril', 'livro', 'fogueira'];

const ITENS_SALA: IconeMapa[] = ['bau', 'pedra', 'teia', 'altar', 'tumba', 'cristal', 'barril'];

const CHEFES_DUNGEON: IconeMapa[] = ['dragao', 'vampiro', 'troll', 'golem'];

const TESOUROS_FLORESTA = ['Moedas de ouro', 'Pedra preciosa', 'Cogumelo raro', 'Pergaminho antigo'];

/** Gerador pseudoaleatório determinístico (mulberry32). */
function criarSorteio(semente: number) {
  let valor = semente >>> 0;
  return () => {
    valor = (valor + 0x6d2b79f5) >>> 0;
    let t = valor;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Construtor auxiliar: mantém o chão, os elementos e as células ocupadas. */
class ConstrutorMapa {
  private readonly chao: Record<string, string> = {};
  private readonly elementos: ElementoMapa[] = [];
  private readonly ocupadas = new Set<string>();

  constructor(
    public readonly largura: number,
    public readonly altura: number,
    private readonly baseColuna: number,
    private readonly baseLinha: number,
    private readonly limiteElementos: number,
    private readonly sorteio: () => number,
  ) {}

  inteiro(minimo: number, maximo: number) {
    if (maximo <= minimo) return minimo;
    return minimo + Math.floor(this.sorteio() * (maximo - minimo + 1));
  }

  escolher<T>(lista: readonly T[]): T {
    return lista[this.inteiro(0, lista.length - 1)] ?? lista[0];
  }

  probabilidade(valor: number) {
    return this.sorteio() < valor;
  }

  dentro(coluna: number, linha: number) {
    return coluna >= 0 && linha >= 0 && coluna < this.largura && linha < this.altura;
  }

  private chave(coluna: number, linha: number) {
    return `${coluna}:${linha}`;
  }

  corEm(coluna: number, linha: number) {
    return this.chao[this.chave(coluna, linha)] ?? null;
  }

  pintar(coluna: number, linha: number, cor: string) {
    if (!this.dentro(coluna, linha)) return;
    this.chao[this.chave(coluna, linha)] = cor;
  }

  pintarArea(coluna: number, linha: number, largura: number, altura: number, cor: string) {
    for (let c = coluna; c < coluna + largura; c += 1) {
      for (let l = linha; l < linha + altura; l += 1) {
        this.pintar(c, l, cor);
      }
    }
  }

  livre(coluna: number, linha: number) {
    return this.dentro(coluna, linha) && !this.ocupadas.has(this.chave(coluna, linha));
  }

  sprite(
    coluna: number,
    linha: number,
    icone: IconeMapa,
    nome: string,
    extras: Partial<ElementoMapa> = {},
  ) {
    if (!this.livre(coluna, linha) || this.elementos.length >= this.limiteElementos) return null;
    const elemento: ElementoMapa = {
      id: crypto.randomUUID(),
      name: nome.slice(0, 80),
      tipo: 'sprite',
      icon: icone,
      spriteId: null,
      cor: null,
      titulo: null,
      fonte: null,
      column: coluna,
      row: linha,
      hpCurrent: null,
      hpMax: null,
      loot: null,
      lootItems: [],
      attacks: null,
      notes: null,
      referencia: null,
      destino: null,
      ...extras,
    };
    this.ocupadas.add(this.chave(coluna, linha));
    this.elementos.push(elemento);
    return elemento;
  }

  titulo(coluna: number, linha: number, texto: string, cor: string, fonte = 16) {
    if (!this.livre(coluna, linha) || this.elementos.length >= this.limiteElementos) return null;
    const limpo = texto.slice(0, 80);
    const elemento: ElementoMapa = {
      id: crypto.randomUUID(),
      name: limpo,
      tipo: 'titulo',
      icon: null,
      spriteId: null,
      cor,
      titulo: limpo,
      fonte,
      column: coluna,
      row: linha,
      hpCurrent: null,
      hpMax: null,
      loot: null,
      lootItems: [],
      attacks: null,
      notes: null,
      referencia: null,
      destino: null,
    };
    this.ocupadas.add(this.chave(coluna, linha));
    this.elementos.push(elemento);
    return elemento;
  }

  resultado(): ResultadoGeracao {
    const chao: Record<string, string> = {};
    for (const [chave, cor] of Object.entries(this.chao)) {
      const [coluna, linha] = chave.split(':').map(Number);
      chao[`${coluna + this.baseColuna}:${linha + this.baseLinha}`] = cor;
    }
    return {
      chao,
      elementos: this.elementos.map((elemento) => ({
        ...elemento,
        column: elemento.column + this.baseColuna,
        row: elemento.row + this.baseLinha,
      })),
      largura: this.largura,
      altura: this.altura,
      coluna: this.baseColuna,
      linha: this.baseLinha,
    };
  }
}

function preencherGrama(construtor: ConstrutorMapa, cor: string) {
  construtor.pintarArea(0, 0, construtor.largura, construtor.altura, cor);
}

/** Vila: estradas em cruz, praça, casas, árvores e moradores. */
function gerarVila(construtor: ConstrutorMapa) {
  const { largura, altura } = construtor;
  preencherGrama(construtor, CORES.grama);

  const estradaX = Math.floor(largura / 2);
  const estradaY = Math.floor(altura / 2);

  for (let x = 0; x < largura; x += 1) {
    construtor.pintar(x, estradaY, CORES.terra);
    construtor.pintar(x, estradaY + 1, CORES.estrada);
  }
  for (let y = 0; y < altura; y += 1) {
    construtor.pintar(estradaX, y, CORES.terra);
    construtor.pintar(estradaX + 1, y, CORES.estrada);
  }

  // Praça central de pedra.
  const raioPraca = 3;
  for (let dx = -raioPraca; dx <= raioPraca; dx += 1) {
    for (let dy = -raioPraca; dy <= raioPraca; dy += 1) {
      if (Math.abs(dx) + Math.abs(dy) > raioPraca + 1) continue;
      construtor.pintar(estradaX + dx, estradaY + dy, CORES.pedra);
    }
  }

  construtor.titulo(estradaX - 2, Math.max(0, estradaY - 5), 'Praça da vila', '#e8b955', 18);
  construtor.sprite(estradaX, estradaY, 'agua', 'Poço da praça');

  // Casas espalhadas pelos quadrantes, sem invadir as estradas.
  const casas: { x: number; y: number; largura: number; altura: number }[] = [];
  const totalCasas = Math.max(4, Math.min(14, Math.round((largura * altura) / 95)));
  const nomesUsados = new Set<string>();

  for (let tentativa = 0; tentativa < 500 && casas.length < totalCasas; tentativa += 1) {
    const larguraCasa = construtor.inteiro(2, 4);
    const alturaCasa = construtor.inteiro(2, 3);
    const x = construtor.inteiro(1, largura - larguraCasa - 2);
    const y = construtor.inteiro(2, altura - alturaCasa - 2);

    if (x <= estradaX + 2 && x + larguraCasa >= estradaX - 1) continue;
    if (y <= estradaY + 2 && y + alturaCasa >= estradaY - 1) continue;
    const colide = casas.some(
      (casa) =>
        !(
          x + larguraCasa + 1 < casa.x ||
          x - 1 > casa.x + casa.largura ||
          y + alturaCasa + 1 < casa.y ||
          y - 1 > casa.y + casa.altura
        ),
    );
    if (colide) continue;

    casas.push({ x, y, largura: larguraCasa, altura: alturaCasa });
    construtor.pintarArea(x, y, larguraCasa, alturaCasa, CORES.madeira);
    // Telhado: linha superior em tom de pedra para destacar a construção.
    construtor.pintarArea(x, y, larguraCasa, 1, CORES.pedra);

    const portaX = x + Math.floor(larguraCasa / 2);
    construtor.sprite(portaX, y + alturaCasa, 'porta', 'Porta');

    const disponiveis = NOMES_CASAS.filter((nome) => !nomesUsados.has(nome));
    const nome = disponiveis.length > 0 ? construtor.escolher(disponiveis) : construtor.escolher(NOMES_CASAS);
    nomesUsados.add(nome);
    if (y > 0) construtor.titulo(x, y - 1, nome, '#e8b955', 15);

    if (construtor.probabilidade(0.55)) {
      const mobilia = construtor.escolher(MOBILIAS_CASA);
      construtor.sprite(x + construtor.inteiro(0, larguraCasa - 1), y + construtor.inteiro(0, alturaCasa - 1), mobilia, 'Mobília');
    }
  }

  // Moradores e detalhes da praça.
  construtor.sprite(estradaX + 2, estradaY + 1, 'npc', 'Aldeão');
  construtor.sprite(estradaX - 2, estradaY + 1, 'npc', 'Aldeã');
  construtor.sprite(estradaX + 1, estradaY - 2, 'nobre', 'Nobre da vila');
  if (construtor.probabilidade(0.7)) {
    construtor.sprite(estradaX + 2, estradaY + 2, 'fogueira', 'Fogueira da praça');
  }
  if (construtor.probabilidade(0.6)) {
    construtor.sprite(estradaX - 2, estradaY + 2, 'barril', 'Barris');
  }

  // Árvores nas bordas e nos espaços livres de grama.
  const maxArvores = Math.round((largura * altura) / 18);
  let arvores = 0;
  for (let tentativa = 0; tentativa < largura * altura * 2 && arvores < maxArvores; tentativa += 1) {
    const x = construtor.inteiro(0, largura - 1);
    const y = construtor.inteiro(0, altura - 1);
    if (construtor.corEm(x, y) !== CORES.grama) continue;
    if (!construtor.livre(x, y)) continue;
    if (construtor.probabilidade(0.4)) {
      if (construtor.sprite(x, y, 'arvore', 'Árvore')) arvores += 1;
    } else if (construtor.probabilidade(0.05)) {
      construtor.sprite(x, y, 'pedra', 'Pedra');
    }
  }
}

/** Dungeon: salas retangulares conectadas por corredores, com portas e tesouros. */
function gerarDungeon(construtor: ConstrutorMapa) {
  const { largura, altura } = construtor;
  const salas: { x: number; y: number; largura: number; altura: number }[] = [];
  const totalSalas = Math.max(5, Math.min(14, Math.round((largura * altura) / 100)));

  for (let tentativa = 0; tentativa < 800 && salas.length < totalSalas; tentativa += 1) {
    const larguraSala = construtor.inteiro(4, 8);
    const alturaSala = construtor.inteiro(3, 6);
    const x = construtor.inteiro(1, largura - larguraSala - 2);
    const y = construtor.inteiro(1, altura - alturaSala - 2);
    const colide = salas.some(
      (sala) =>
        !(
          x + larguraSala + 2 < sala.x ||
          x - 2 > sala.x + sala.largura ||
          y + alturaSala + 2 < sala.y ||
          y - 2 > sala.y + sala.altura
        ),
    );
    if (colide) continue;
    salas.push({ x, y, largura: larguraSala, altura: alturaSala });
  }

  if (salas.length < 2) {
    salas.length = 0;
    salas.push({ x: 2, y: 2, largura: 6, altura: 4 });
    salas.push({ x: Math.floor(largura / 2), y: Math.floor(altura / 2), largura: 6, altura: 4 });
  }

  const centro = (sala: { x: number; y: number; largura: number; altura: number }) => ({
    coluna: sala.x + Math.floor(sala.largura / 2),
    linha: sala.y + Math.floor(sala.altura / 2),
  });

  const colocarNaSala = (
    sala: { x: number; y: number; largura: number; altura: number },
    icone: IconeMapa,
    nome: string,
    extras: Partial<ElementoMapa> = {},
  ) => {
    const ponto = centro(sala);
    const deslocamentos = [
      [0, 0],
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
      [1, 1],
      [-1, -1],
      [2, 0],
      [-2, 0],
      [0, 2],
      [0, -2],
    ];
    for (const [dx, dy] of deslocamentos) {
      if (construtor.sprite(ponto.coluna + dx, ponto.linha + dy, icone, nome, extras)) return true;
    }
    return false;
  };

  salas.forEach((sala, indice) => {
    construtor.pintarArea(sala.x, sala.y, sala.largura, sala.altura, indice % 3 === 0 ? CORES.pedra : CORES.pedraEscura);
  });

  // Conecta cada sala à anterior com um corredor em L.
  for (let indice = 1; indice < salas.length; indice += 1) {
    const anterior = centro(salas[indice - 1]);
    const atual = centro(salas[indice]);
    const inicio = Math.min(anterior.coluna, atual.coluna);
    const fim = Math.max(anterior.coluna, atual.coluna);
    for (let x = inicio; x <= fim; x += 1) {
      construtor.pintar(x, anterior.linha, CORES.pedraEscura);
    }
    const inicioLinha = Math.min(anterior.linha, atual.linha);
    const fimLinha = Math.max(anterior.linha, atual.linha);
    for (let y = inicioLinha; y <= fimLinha; y += 1) {
      construtor.pintar(atual.coluna, y, CORES.pedraEscura);
    }
    construtor.sprite(
      atual.coluna,
      Math.floor((anterior.linha + atual.linha) / 2),
      'porta',
      'Porta',
    );
  }

  salas.forEach((sala, indice) => {
    const entrada = indice === 0;
    const chefe = indice === salas.length - 1 && salas.length > 1;
    const nome = entrada ? 'Entrada' : chefe ? 'Sala do chefe' : construtor.escolher(NOMES_SALAS);
    if (sala.y > 0) {
      construtor.titulo(sala.x, sala.y - 1, `${nome} · ${indice + 1}`, chefe ? '#ef4444' : '#e8b955', 15);
    }

    if (construtor.probabilidade(0.35)) {
      // Poça de água em uma faixa da sala.
      const larguraPoca = Math.max(1, Math.floor(sala.largura / 3));
      const xPoca = construtor.inteiro(sala.x + 1, sala.x + sala.largura - larguraPoca - 1);
      const yPoca = construtor.inteiro(sala.y + 1, sala.y + sala.altura - 2);
      construtor.pintarArea(xPoca, yPoca, larguraPoca, 1, CORES.agua);
    }

    if (chefe) {
      colocarNaSala(sala, construtor.escolher(CHEFES_DUNGEON), 'Chefe da dungeon', {
        hpCurrent: 120,
        hpMax: 120,
        attacks: 'Ataque pesado · dano em área',
        notes: 'Chefe da dungeon gerada. Ajuste os detalhes no inspetor.',
      });
      colocarNaSala(sala, 'bau', 'Tesouro do chefe', {
        lootItems: [
          { itemId: null, nome: 'Tesouro do chefe', quantidade: construtor.inteiro(1, 4), descricao: '' },
          { itemId: null, nome: 'Moedas de ouro', quantidade: construtor.inteiro(50, 300), descricao: '' },
        ],
      });
      return;
    }

    const totalDecoracoes = construtor.inteiro(1, 3);
    for (let decoracao = 0; decoracao < totalDecoracoes; decoracao += 1) {
      const x = construtor.inteiro(sala.x, sala.x + sala.largura - 1);
      const y = construtor.inteiro(sala.y, sala.y + sala.altura - 1);
      if (!construtor.livre(x, y)) continue;

      const tipo = construtor.escolher<'monstro' | 'objeto' | 'armadilha'>(['monstro', 'objeto', 'armadilha']);
      if (tipo === 'monstro') {
        construtor.sprite(x, y, construtor.escolher(MONSTROS_DUNGEON), 'Monstro', {
          hpCurrent: 18,
          hpMax: 18,
        });
      } else if (tipo === 'armadilha') {
        construtor.sprite(x, y, 'armadilha', 'Armadilha', {
          notes: 'Armadilha gerada: defina o teste e o dano no inspetor.',
        });
      } else {
        const icone = construtor.escolher(ITENS_SALA);
        construtor.sprite(x, y, icone, icone === 'bau' ? 'Baú' : 'Objeto da sala');
      }
    }

    if (construtor.probabilidade(0.45)) {
      const x = construtor.inteiro(sala.x, sala.x + sala.largura - 1);
      const y = construtor.inteiro(sala.y, sala.y + sala.altura - 1);
      construtor.sprite(x, y, 'bau', 'Baú', {
        lootItems: [{ itemId: null, nome: 'Moedas de ouro', quantidade: construtor.inteiro(5, 80), descricao: '' }],
      });
    }
  });
}

/** Floresta: rio sinuoso, trilha, clareira e vegetação densa. */
function gerarFloresta(construtor: ConstrutorMapa) {
  const { largura, altura } = construtor;
  preencherGrama(construtor, CORES.gramaEscura);

  // Rio serpenteando de norte a sul.
  let rioX = construtor.inteiro(3, largura - 5);
  for (let y = 0; y < altura; y += 1) {
    rioX += construtor.inteiro(-1, 1);
    rioX = Math.min(largura - 4, Math.max(2, rioX));
    construtor.pintar(rioX, y, CORES.agua);
    if (construtor.probabilidade(0.5)) construtor.pintar(rioX + 1, y, CORES.agua);
    if (construtor.probabilidade(0.3)) construtor.pintar(rioX - 1, y, CORES.areia);
  }

  // Clareira central e trilha vinda do sul.
  const clareiraX = Math.floor(largura / 2);
  const clareiraY = Math.floor(altura / 2);
  const raio = Math.max(3, Math.min(5, Math.floor(Math.min(largura, altura) / 7)));
  for (let dx = -raio; dx <= raio; dx += 1) {
    for (let dy = -raio; dy <= raio; dy += 1) {
      if (dx * dx + dy * dy > raio * raio) continue;
      if (construtor.corEm(clareiraX + dx, clareiraY + dy) === CORES.agua) continue;
      construtor.pintar(clareiraX + dx, clareiraY + dy, CORES.terra);
    }
  }

  let trilhaX = clareiraX;
  for (let y = altura - 1; y > clareiraY; y -= 1) {
    trilhaX += construtor.inteiro(-1, 1);
    trilhaX = Math.min(largura - 2, Math.max(1, trilhaX));
    construtor.pintar(trilhaX, y, CORES.terra);
  }

  construtor.titulo(clareiraX - 2, Math.max(0, clareiraY - raio - 2), 'Clareira', '#e8b955', 18);
  construtor.sprite(clareiraX, clareiraY, 'fogueira', 'Fogueira da clareira');
  construtor.sprite(clareiraX + 2, clareiraY, 'cama', 'Tenda');
  construtor.sprite(clareiraX - 2, clareiraY + 1, 'barril', 'Suprimentos');
  if (construtor.probabilidade(0.7)) {
    construtor.sprite(clareiraX + 1, clareiraY + 2, 'npc', 'Viajante');
  }

  // Tesouro escondido em um canto distante da clareira.
  for (let tentativa = 0; tentativa < 60; tentativa += 1) {
    const x = construtor.inteiro(0, largura - 1);
    const y = construtor.inteiro(0, altura - 1);
    if (Math.abs(x - clareiraX) + Math.abs(y - clareiraY) < raio + 5) continue;
    if (construtor.corEm(x, y) === CORES.agua || !construtor.livre(x, y)) continue;
    construtor.sprite(x, y, 'bau', 'Baú escondido', {
      lootItems: [
        {
          itemId: null,
          nome: construtor.escolher(TESOUROS_FLORESTA),
          quantidade: construtor.inteiro(1, 5),
          descricao: 'Tesouro gerado na floresta.',
        },
      ],
    });
    break;
  }

  // Algumas criaturas antes da vegetação, para não ficarem sem espaço.
  const totalCriaturas = construtor.inteiro(2, 5);
  for (let indice = 0; indice < totalCriaturas; indice += 1) {
    const x = construtor.inteiro(0, largura - 1);
    const y = construtor.inteiro(0, altura - 1);
    if (construtor.corEm(x, y) === CORES.agua) continue;
    if (Math.abs(x - clareiraX) + Math.abs(y - clareiraY) < raio + 2) continue;
    construtor.sprite(x, y, construtor.escolher(MONSTROS_FLORESTA), 'Criatura da floresta', {
      hpCurrent: 12,
      hpMax: 12,
    });
  }

  // Vegetação e pedras espalhadas pela grama.
  const maxArvores = Math.round((largura * altura) / 12);
  const maxPedras = Math.round((largura * altura) / 80);
  let arvores = 0;
  let pedras = 0;
  for (let tentativa = 0; tentativa < largura * altura * 3 && arvores < maxArvores; tentativa += 1) {
    const x = construtor.inteiro(0, largura - 1);
    const y = construtor.inteiro(0, altura - 1);
    if (construtor.corEm(x, y) !== CORES.gramaEscura) continue;
    if (!construtor.livre(x, y)) continue;
    if (construtor.probabilidade(0.55)) {
      if (construtor.sprite(x, y, 'arvore', 'Árvore')) arvores += 1;
    } else if (construtor.probabilidade(0.15) && pedras < maxPedras) {
      if (construtor.sprite(x, y, 'pedra', 'Pedra')) pedras += 1;
    } else if (construtor.probabilidade(0.02)) {
      construtor.sprite(x, y, 'teia', 'Teia');
    }
  }
}

const GERADORES: Record<TipoGeradorMapa, (construtor: ConstrutorMapa) => void> = {
  vila: gerarVila,
  dungeon: gerarDungeon,
  floresta: gerarFloresta,
};

/** Gera um mapa completo (chão + elementos) pronto para entrar no editor. */
export function gerarMapaAleatorio(opcoes: OpcoesGeracao): ResultadoGeracao {
  const dimensoes = dimensoesGeracao(opcoes.tamanho);
  const semente = opcoes.semente ?? Math.floor(Math.random() * 2_147_483_647);
  const construtor = new ConstrutorMapa(
    dimensoes.largura,
    dimensoes.altura,
    opcoes.coluna,
    opcoes.linha,
    Math.max(0, opcoes.limiteElementos),
    criarSorteio(semente),
  );
  GERADORES[opcoes.tipo](construtor);
  return construtor.resultado();
}
