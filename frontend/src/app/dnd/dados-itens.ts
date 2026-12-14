/**
 * Itens compartilhados entre o catálogo da aventura, o loot dos mapas e o
 * inventário da ficha. O formato é o mesmo do backend; as categorias abaixo são
 * apenas sugestões de interface e o campo aceita texto livre.
 */
export type ItemInventario = {
  id: string;
  name: string;
  category: string;
  quantity: number;
  description: string;
  /** Dano da arma (ex.: "1d8 cortante"). */
  damage: string;
  /** Bônus de defesa/CA de armaduras e escudos. */
  defense: number;
  /** Preço ou valor descritivo (ex.: "15 po"). */
  value: string;
  equipped: boolean;
  /** Emoji/ícone curto para exibição. */
  icon: string;
};

export type ItemCatalogoAventura = {
  id: string;
  name: string;
  category: string;
  description: string;
  damage: string;
  defense: number;
  value: string;
  icon: string;
  createdAt: string;
  updatedAt: string;
};

export type CategoriaItem =
  | 'arma'
  | 'armadura'
  | 'escudo'
  | 'pocao'
  | 'equipamento'
  | 'tesouro'
  | 'moeda'
  | 'outro';

export const categoriasItem: { chave: CategoriaItem; nome: string; icone: string }[] = [
  { chave: 'arma', nome: 'Armas', icone: '⚔️' },
  { chave: 'armadura', nome: 'Armaduras', icone: '🧥' },
  { chave: 'escudo', nome: 'Escudos', icone: '🛡️' },
  { chave: 'pocao', nome: 'Poções', icone: '🧪' },
  { chave: 'equipamento', nome: 'Itens gerais', icone: '🎒' },
  { chave: 'tesouro', nome: 'Tesouros', icone: '💎' },
  { chave: 'outro', nome: 'Outros', icone: '📦' },
];

/** Moedas ficam numa seção própria da ficha (ouro e prata); itens antigos com
 * categoria `moeda` continuam sendo exibidos com este rótulo legado. */
export function nomeCategoriaItem(categoria: string) {
  if (categoria === 'moeda') return 'Moedas (antigo)';
  return categoriasItem.find((item) => item.chave === categoria)?.nome ?? categoria;
}

/** Categorias de equipamento: armas, armaduras e escudos. */
const categoriasEquipamento = new Set<string>(['arma', 'armadura', 'escudo']);

/** Equipamentos ficam na seção própria; poções e itens diversos vão para o inventário. */
export function ehItemEquipamento(item: Pick<ItemInventario, 'category'>) {
  return categoriasEquipamento.has(item.category);
}

export const categoriasItemEquipamento = categoriasItem.filter((opcao) => categoriasEquipamento.has(opcao.chave));
export const categoriasItemInventario = categoriasItem.filter((opcao) => !categoriasEquipamento.has(opcao.chave));

export function iconeCategoriaItem(categoria: string) {
  return categoriasItem.find((item) => item.chave === categoria)?.icone ?? '📦';
}

export function itemPadrao(categoria: string = 'outro'): ItemInventario {
  return {
    id: crypto.randomUUID(),
    name: '',
    category: categoria,
    quantity: 1,
    description: '',
    damage: '',
    defense: 0,
    value: '',
    equipped: false,
    icon: iconeCategoriaItem(categoria),
  };
}

function texto(valor: unknown, padrao: string, maximo: number) {
  return typeof valor === 'string' ? valor.slice(0, maximo) : padrao;
}

function numero(valor: unknown, padrao: number, minimo: number, maximo: number) {
  const convertido = Number(valor);
  return Number.isFinite(convertido) ? Math.min(Math.max(convertido, minimo), maximo) : padrao;
}

/** Normaliza a lista de itens recebida da API (ids únicos, textos e limites). */
export function normalizarInventario(bruto: unknown): ItemInventario[] {
  if (!Array.isArray(bruto)) return [];
  const ids = new Set<string>();
  return bruto
    .filter((item) => item && typeof item === 'object')
    .slice(0, 200)
    .map((item) => {
      const parcial = item as Partial<ItemInventario>;
      const name = texto(parcial.name, '', 120).trim();
      let id = typeof parcial.id === 'string' ? parcial.id.trim() : '';
      if (!id || ids.has(id)) id = crypto.randomUUID();
      ids.add(id);
      return {
        id,
        name,
        category: texto(parcial.category, 'outro', 40).trim() || 'outro',
        quantity: Math.trunc(numero(parcial.quantity, 1, 0, 9999)),
        description: texto(parcial.description, '', 2000),
        damage: texto(parcial.damage, '', 120),
        defense: Math.trunc(numero(parcial.defense, 0, -99, 99)),
        value: texto(parcial.value, '', 80),
        equipped: parcial.equipped === true,
        icon: texto(parcial.icon, '', 12),
      };
    })
    .filter((item) => item.name.length > 0);
}

export function itensPorCategoria(itens: ItemInventario[]) {
  const grupos: { categoria: string; nome: string; itens: ItemInventario[] }[] = [];
  for (const item of itens) {
    let grupo = grupos.find((outro) => outro.categoria === item.category);
    if (!grupo) {
      grupo = { categoria: item.category, nome: nomeCategoriaItem(item.category), itens: [] };
      grupos.push(grupo);
    }
    grupo.itens.push(item);
  }
  return grupos;
}
