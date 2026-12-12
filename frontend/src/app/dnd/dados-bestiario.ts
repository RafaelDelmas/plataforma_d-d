export type CategoriaBestiario =
  | 'Humanoides'
  | 'Mortos-vivos'
  | 'Bestias'
  | 'Monstros'
  | 'Dragões'
  | 'Elementais';

export type CriaturaBestiario = {
  /** Presente apenas nas criaturas criadas pelo administrador (banco de dados). */
  id?: string;
  nome: string;
  categoria: CategoriaBestiario;
  /** CR clássico (0.25, 0.5, 1, 2 ...). Usado como "pontos" no gerador de encontros. */
  cr: number;
  ca: number;
  hp: string;
  ataque: string;
  nota: string;
};

/** Formato devolvido pela API (`GET/POST/PUT /api/bestiary`). */
export type CriaturaBestiarioApi = {
  id: string;
  name: string;
  category: string;
  cr: number;
  ca: number;
  hp: string;
  attack: string;
  note: string;
};

export function mapearCriaturasApi(dados: CriaturaBestiarioApi[]): CriaturaBestiario[] {
  return dados.map((item) => ({
    id: item.id,
    nome: item.name,
    categoria: item.category as CategoriaBestiario,
    cr: item.cr,
    ca: item.ca,
    hp: item.hp,
    ataque: item.attack,
    nota: item.note,
  }));
}

export const categoriasBestiario: CategoriaBestiario[] = [
  'Humanoides',
  'Mortos-vivos',
  'Bestias',
  'Monstros',
  'Dragões',
  'Elementais',
];

export type DificuldadeEncontro = 'facil' | 'media' | 'dificil';

export const dificuldadesEncontro: { chave: DificuldadeEncontro; rotulo: string; pontos: number }[] = [
  { chave: 'facil', rotulo: 'Fácil', pontos: 2 },
  { chave: 'media', rotulo: 'Médio', pontos: 6 },
  { chave: 'dificil', rotulo: 'Difícil', pontos: 12 },
];

export const criaturasBestiario: CriaturaBestiario[] = [
  { nome: 'Goblin', categoria: 'Humanoides', cr: 0.25, ca: 15, hp: '7 (2d6)', ataque: 'Cimitarra +4 (1d6+2)', nota: 'Ataca em bando e foge quando a coisa aperta.' },
  { nome: 'Kóbold', categoria: 'Humanoides', cr: 0.25, ca: 12, hp: '5 (2d6−2)', ataque: 'Dardo +4 (1d4+2)', nota: 'Mestre em armadilhas e matilhas de cães.' },
  { nome: 'Bandido', categoria: 'Humanoides', cr: 0.25, ca: 12, hp: '11 (2d8+2)', ataque: 'Cimitarra +3 (1d6+1)', nota: 'Cobra pedágio e prefere alvos sozinhos.' },
  { nome: 'Cultista', categoria: 'Humanoides', cr: 0.25, ca: 12, hp: '9 (2d8)', ataque: 'Adaga +3 (1d4+1)', nota: 'Invoca seu deus quando tudo dá errado.' },
  { nome: 'Zumbi', categoria: 'Mortos-vivos', cr: 0.25, ca: 8, hp: '22 (3d8+9)', ataque: 'Soco +3 (1d6+1)', nota: 'Só cai quando chega a 0 de vida.' },
  { nome: 'Esqueleto', categoria: 'Mortos-vivos', cr: 0.25, ca: 13, hp: '13 (2d8+4)', ataque: 'Cimitarra +4 (1d6+2)', nota: 'Vulnerável a dano contundente.' },
  { nome: 'Lobo', categoria: 'Bestias', cr: 0.25, ca: 13, hp: '11 (2d8+2)', ataque: 'Mordida +4 (2d4+2)', nota: 'Ganha vantagem com um aliado por perto.' },
  { nome: 'Morcego Gigante', categoria: 'Bestias', cr: 0.25, ca: 13, hp: '22 (4d8+4)', ataque: 'Mordida +4 (1d6+2)', nota: 'Enxerga no escuro e localiza presas por som.' },
  { nome: 'Homen-Lagarto', categoria: 'Humanoides', cr: 0.5, ca: 15, hp: '27 (5d8+5)', ataque: 'Machadinha +5 (1d6+3)', nota: 'Se ferido, escapa para a fenda e se cura.' },
  { nome: 'Aranha Gigante', categoria: 'Bestias', cr: 1, ca: 14, hp: '26 (4d10+4)', ataque: 'Picada +5 (1d8+3)', nota: 'Teia derruba quem falhar no teste de Força.' },
  { nome: 'Bugbear', categoria: 'Humanoides', cr: 1, ca: 16, hp: '27 (5d8+5)', ataque: 'Clava grande +4 (2d8+2)', nota: 'Emboscada dá dano extra no primeiro golpe.' },
  { nome: 'Espectro', categoria: 'Mortos-vivos', cr: 1, ca: 13, hp: '45 (10d8)', ataque: 'Toque +5 (3d6+3)', nota: 'Atravessa paredes e causa dano necrótico.' },
  { nome: 'Ogro', categoria: 'Monstros', cr: 2, ca: 11, hp: '59 (7d10+21)', ataque: 'Machado gigante +6 (2d12+4)', nota: 'Força bruta; pouco uso de tática.' },
  { nome: 'Grifo', categoria: 'Bestias', cr: 2, ca: 12, hp: '59 (9d10+9)', ataque: 'Pico +7 (2d6+4)', nota: 'Voador: prefere atacar do alto.' },
  { nome: 'Centauro', categoria: 'Bestias', cr: 2, ca: 12, hp: '45 (6d10+12)', ataque: 'Lança +5 (1d8+3)', nota: 'Golpe de carga com o couro.' },
  { nome: 'Basilisco', categoria: 'Monstros', cr: 3, ca: 15, hp: '52 (7d10+14)', ataque: 'Mordida +5 (2d8+3)', nota: 'Olhar petrifica; tapa na cara ajuda a desviar.' },
  { nome: 'Dragão Jovem Vermelho', categoria: 'Dragões', cr: 4, ca: 18, hp: '178 (17d12+68)', ataque: 'Garra +7 (2d6+4)', nota: 'Jovem e cobiçoso: tesouro antes de tudo.' },
  { nome: 'Fantasma', categoria: 'Mortos-vivos', cr: 4, ca: 15, hp: '110 (20d8+20)', ataque: 'Toque +7 (4d6+4)', nota: 'Envelhece quem falhar no teste de Resistência.' },
  { nome: 'Troll', categoria: 'Monstros', cr: 5, ca: 15, hp: '95 (10d10+40)', ataque: 'Mão agarra +7 (2d6+4)', nota: 'Regenera a cada turno; fogo segura a cura.' },
  { nome: 'Elementar do Fogo', categoria: 'Elementais', cr: 5, ca: 13, hp: '102 (12d8+48)', ataque: 'Golpe +6 (2d8+4)', nota: 'Deixa o chão pegando fogo ao redor.' },
  { nome: 'Elementar da Água', categoria: 'Elementais', cr: 5, ca: 15, hp: '114 (12d8+48)', ataque: 'Golpe +6 (2d8+4)', nota: 'Agarra e arrasta quem está na correnteza.' },
  { nome: 'Golem de Pedra', categoria: 'Monstros', cr: 9, ca: 17, hp: '178 (19d12+76)', ataque: 'Pancada +8 (3d8+5)', nota: 'Imune a magias; obedece ao criador.' },
  { nome: 'Hidra', categoria: 'Monstros', cr: 8, ca: 17, hp: '172 (15d12+75)', ataque: 'Mordidas +11 (5d10+5)', nota: 'Cabeças cortadas voltam; fogo segura.' },
  { nome: 'Vampiro', categoria: 'Mortos-vivos', cr: 13, ca: 16, hp: '144 (17d8+68)', ataque: 'Mordida +9 (1d6+5)', nota: 'Muito perigoso à noite; recua da luz do sol.' },
  { nome: 'Dragão Verde Adulto', categoria: 'Dragões', cr: 15, ca: 19, hp: '207 (18d12+90)', ataque: 'Garra +11 (2d6+5)', nota: 'Veneno em leque e preferência por emboscadas.' },
];

export function formatarCr(cr: number) {
  if (cr === 0.25) return '¼';
  if (cr === 0.5) return '½';
  return String(cr);
}
