export type TipoItemAventura = 'text' | 'image';

export type ItemAventura = {
  id: string;
  type: TipoItemAventura;
  title: string;
  folderId: string | null;
  mime: string | null;
  size: number | null;
  createdAt: string;
  updatedAt: string;
};

export type ItemTextoAventura = ItemAventura & { content: string | null };

export type ResumoAventura = {
  id: string;
  name: string;
  textCount: number;
  imageCount: number;
  favorite: boolean;
  createdAt: string;
  updatedAt: string;
};

export type PastaTextoAventura = {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
};

export type Aventura = {
  id: string;
  name: string;
  favorite: boolean;
  createdAt: string;
  updatedAt: string;
  folders: PastaTextoAventura[];
  items: ItemAventura[];
};

/** Entrada do catálogo de entidades da aventura (NPCs, criaturas, objetos...). */
export type EntidadeAventura = {
  id: string;
  name: string;
  category: string;
  cr: number | null;
  ca: number | null;
  hp: string | null;
  attack: string | null;
  note: string;
  createdAt: string;
  updatedAt: string;
};
