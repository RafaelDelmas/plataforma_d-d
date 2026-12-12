import { boolean, index, integer, jsonb, pgEnum, pgTable, primaryKey, real, text, timestamp, unique, uuid, varchar } from 'drizzle-orm/pg-core';

export const perfilUsuario = pgEnum('user_role', ['admin', 'user']);
export const statusConvite = pgEnum('invite_status', ['pending', 'accepted', 'declined']);
export const statusSessao = pgEnum('session_status', ['scheduled', 'active', 'finished']);

export const usuarios = pgTable('users', {
  id: uuid('id').defaultRandom().primaryKey(),
  nome: varchar('name', { length: 100 }).notNull(),
  email: varchar('email', { length: 254 }).notNull().unique(),
  hashSenha: text('password_hash').notNull(),
  perfil: perfilUsuario('role').default('user').notNull(),
  mestre: boolean('is_master').default(false).notNull(),
  criadoEm: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const sessoes = pgTable('sessions', {
  id: uuid('id').primaryKey(),
  usuarioId: uuid('user_id').notNull().references(() => usuarios.id, { onDelete: 'cascade' }),
  expiraEm: timestamp('expires_at', { withTimezone: true }).notNull(),
}, (tabela) => [index('sessions_expires_at_idx').on(tabela.expiraEm)]);

export type ItemIniciativa = { nome: string; valor: number };
export type IniciativaMesa = { ordem: ItemIniciativa[]; turno: number };

// Mapa de combate: quadro simples e ao vivo da sessão. O mestre posiciona os
// tokens dos jogadores, inimigos e aliados; os participantes só visualizam.
export type TipoTokenCombate = 'jogador' | 'inimigo' | 'aliado';

export type TokenCombate = {
  id: string;
  name: string;
  kind: TipoTokenCombate;
  column: number;
  row: number;
  usuarioId?: string | null;
};

export type MapaCombate = {
  width: number;
  height: number;
  tokens: TokenCombate[];
};

// Biblioteca pessoal de aventuras: cada aventura é uma "pasta" do usuário com
// arquivos de texto (HTML editado no frontend) e imagens. As imagens ficam no
// S3 quando configurado; sem S3, os bytes ficam em public/ no servidor.
export const aventuras = pgTable('adventures', {
  id: uuid('id').defaultRandom().primaryKey(),
  usuarioId: uuid('user_id').notNull().references(() => usuarios.id, { onDelete: 'cascade' }),
  nome: varchar('name', { length: 120 }).notNull(),
  favorito: boolean('favorite').default(false).notNull(),
  criadoEm: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  atualizadoEm: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
}, (tabela) => [index('adventures_user_idx').on(tabela.usuarioId)]);

export const sessoesJogo = pgTable('game_sessions', {
  id: uuid('id').defaultRandom().primaryKey(),
  nome: varchar('name', { length: 120 }).notNull(),
  donoId: uuid('owner_id').notNull().references(() => usuarios.id, { onDelete: 'cascade' }),
  aventuraId: uuid('adventure_id').references(() => aventuras.id, { onDelete: 'set null' }),
  status: statusSessao('status').default('scheduled').notNull(),
  inicioEm: timestamp('starts_at', { withTimezone: true }),
  iniciativa: jsonb('initiative').$type<IniciativaMesa | null>(),
  notasMesa: text('table_notes'),
  xp: jsonb('xp').$type<Record<string, number> | null>(),
  combatMap: jsonb('combat_map').$type<MapaCombate | null>(),
  criadoEm: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (tabela) => [index('game_sessions_adventure_idx').on(tabela.aventuraId)]);

export const convites = pgTable('session_invites', {
  id: uuid('id').defaultRandom().primaryKey(),
  sessaoId: uuid('session_id').notNull().references(() => sessoesJogo.id, { onDelete: 'cascade' }),
  usuarioId: uuid('user_id').notNull().references(() => usuarios.id, { onDelete: 'cascade' }),
  convidadoPor: uuid('invited_by').notNull().references(() => usuarios.id, { onDelete: 'cascade' }),
  status: statusConvite('status').default('pending').notNull(),
  criadoEm: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (tabela) => [unique('session_invites_session_user_unique').on(tabela.sessaoId, tabela.usuarioId)]);

export type ChaveAtributo = 'strength' | 'dexterity' | 'constitution' | 'intelligence' | 'wisdom' | 'charisma';

export type ConteudoFicha = {
  characterName: string;
  race: string;
  characterClass: string;
  background: string;
  level: number;
  attributes: Record<ChaveAtributo, number>;
  hitPoints: { current: number; maximum: number };
  defenseExtras: { base: number; ac: number; fortitude: number; reflex: number; will: number };
  initiative: number;
  speed: number;
  savingThrows: ChaveAtributo[];
  skills: { key: string; value: number }[];
  powers: { name: string; description: string; level: number | null }[];
  languages: string[];
  history: string;
  notes: string;
};

export const fichas = pgTable('character_sheets', {
  id: uuid('id').defaultRandom().primaryKey(),
  usuarioId: uuid('user_id').notNull().unique().references(() => usuarios.id, { onDelete: 'cascade' }),
  conteudo: jsonb('content').$type<ConteudoFicha>().notNull(),
  conteudoPendente: jsonb('pending_content').$type<ConteudoFicha>(),
  pendenteEm: timestamp('pending_at', { withTimezone: true }),
  criadoEm: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  atualizadoEm: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

// Fichas de NPCs e aliados do mestre: uma biblioteca pessoal (não vinculada a
// uma aventura específica) que pode ser reaproveitada e duplicada. O conteúdo
// usa o mesmo JSON da ficha de personagem, então o editor é compartilhado.
export type TipoNpc = 'npc' | 'aliado';

export const fichasNpc = pgTable('npc_sheets', {
  id: uuid('id').defaultRandom().primaryKey(),
  usuarioId: uuid('user_id').notNull().references(() => usuarios.id, { onDelete: 'cascade' }),
  nome: varchar('name', { length: 120 }).notNull(),
  tipo: varchar('kind', { length: 12 }).$type<TipoNpc>().default('npc').notNull(),
  conteudo: jsonb('content').$type<ConteudoFicha>().notNull(),
  criadoEm: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  atualizadoEm: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
}, (tabela) => [index('npc_sheets_user_idx').on(tabela.usuarioId)]);

// Vínculo entre a ficha de NPC/aliado e uma aventura do mesmo mestre.
export const npcsAventura = pgTable('adventure_npcs', {
  aventuraId: uuid('adventure_id').notNull().references(() => aventuras.id, { onDelete: 'cascade' }),
  npcId: uuid('npc_id').notNull().references(() => fichasNpc.id, { onDelete: 'cascade' }),
  criadoEm: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (tabela) => [
  primaryKey({ columns: [tabela.aventuraId, tabela.npcId] }),
  index('adventure_npcs_adventure_idx').on(tabela.aventuraId),
  index('adventure_npcs_npc_idx').on(tabela.npcId),
]);

export const condicoes = pgTable('session_conditions', {
  id: uuid('id').defaultRandom().primaryKey(),
  sessaoId: uuid('session_id').notNull().references(() => sessoesJogo.id, { onDelete: 'cascade' }),
  usuarioId: uuid('user_id').notNull().references(() => usuarios.id, { onDelete: 'cascade' }),
  texto: varchar('text', { length: 200 }).notNull(),
  criadoPor: uuid('created_by').notNull().references(() => usuarios.id, { onDelete: 'cascade' }),
  criadoEm: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const rolagens = pgTable('session_rolls', {
  id: uuid('id').defaultRandom().primaryKey(),
  sessaoId: uuid('session_id').notNull().references(() => sessoesJogo.id, { onDelete: 'cascade' }),
  usuarioId: uuid('user_id').notNull().references(() => usuarios.id, { onDelete: 'cascade' }),
  faces: integer('faces').notNull(),
  modificador: integer('modifier').default(0).notNull(),
  modo: varchar('mode', { length: 12 }).default('normal').notNull(),
  resultado: integer('result').notNull(),
  total: integer('total').notNull(),
  criadoEm: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (tabela) => [index('session_rolls_session_idx').on(tabela.sessaoId, tabela.criadoEm)]);

export const mensagens = pgTable('session_messages', {
  id: uuid('id').defaultRandom().primaryKey(),
  sessaoId: uuid('session_id').notNull().references(() => sessoesJogo.id, { onDelete: 'cascade' }),
  usuarioId: uuid('user_id').notNull().references(() => usuarios.id, { onDelete: 'cascade' }),
  texto: varchar('text', { length: 500 }).notNull(),
  criadoEm: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (tabela) => [index('session_messages_session_idx').on(tabela.sessaoId, tabela.criadoEm)]);

export const itensAventura = pgTable('adventure_items', {
  id: uuid('id').defaultRandom().primaryKey(),
  aventuraId: uuid('adventure_id').notNull().references(() => aventuras.id, { onDelete: 'cascade' }),
  tipo: varchar('type', { length: 12 }).notNull(),
  titulo: varchar('title', { length: 120 }).notNull(),
  conteudoHtml: text('html_content'),
  imagemS3: text('image_s3_key'),
  imagemLocal: text('image_local_path'),
  imagemDados: text('image_data'),
  imagemMime: varchar('image_mime', { length: 80 }),
  imagemTamanho: integer('image_size'),
  criadoEm: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  atualizadoEm: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
}, (tabela) => [index('adventure_items_adventure_idx').on(tabela.aventuraId, tabela.criadoEm)]);

export type TipoItemAventura = 'text' | 'image';

// Biblioteca pessoal de mapas: cada usuário organiza os próprios mapas em
// pastas opcionais. O conteúdo do mapa (grade + elementos) fica num arquivo
// JSON em disco (public/ por padrão, ou ARQUIVOS_DIR). O banco guarda apenas
// metadados: nome, pasta, dimensões, caminho do arquivo, tamanho e versão.
export type TipoElementoMapa = 'sprite' | 'titulo';

// Vínculo de um elemento do mapa com o bestiário (criatura) ou com o catálogo
// de entidades de uma aventura. O nome fica gravado junto para o mapa continuar
// legível caso o item de origem seja removido. Criaturas nativas do bestiário
// (sem registro no banco) usam o id "base:<nome>".
export type ReferenciaElementoMapa = {
  tipo: 'criatura' | 'entidade';
  id: string;
  nome: string;
};

// Direcionamento para outro mapa da mesma aventura: clicar no elemento oferece
// abrir o mapa de destino em outra janela.
export type DestinoElementoMapa = {
  mapaId: string;
  nome: string;
};

export type ElementoMapaPessoal = {
  id: string;
  name: string;
  tipo: TipoElementoMapa;
  icon: string | null;
  cor: string | null;
  titulo: string | null;
  // Tamanho da fonte do título em pixels de mundo (null = padrão).
  fonte?: number | null;
  // Sprite personalizado enviado pelo usuário (id em custom_sprites).
  spriteId?: string | null;
  column: number;
  row: number;
  hpCurrent: number | null;
  hpMax: number | null;
  loot: string | null;
  attacks: string | null;
  notes: string | null;
  referencia?: ReferenciaElementoMapa | null;
  destino?: DestinoElementoMapa | null;
};

export const pastasMapaPessoal = pgTable('personal_map_folders', {
  id: uuid('id').defaultRandom().primaryKey(),
  usuarioId: uuid('user_id').notNull().references(() => usuarios.id, { onDelete: 'cascade' }),
  nome: varchar('name', { length: 120 }).notNull(),
  criadoEm: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  atualizadoEm: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
}, (tabela) => [index('personal_map_folders_user_idx').on(tabela.usuarioId)]);

export const mapasPessoais = pgTable('personal_maps', {
  id: uuid('id').defaultRandom().primaryKey(),
  usuarioId: uuid('user_id').notNull().references(() => usuarios.id, { onDelete: 'cascade' }),
  pastaId: uuid('folder_id').references(() => pastasMapaPessoal.id, { onDelete: 'set null' }),
  nome: varchar('name', { length: 120 }).notNull(),
  largura: integer('width').default(12).notNull(),
  altura: integer('height').default(8).notNull(),
  arquivo: text('file_path').notNull(),
  tamanho: integer('file_size').notNull(),
  versao: integer('version').default(1).notNull(),
  elementCount: integer('element_count').default(0).notNull(),
  favorito: boolean('favorite').default(false).notNull(),
  criadoEm: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  atualizadoEm: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
}, (tabela) => [
  index('personal_maps_user_idx').on(tabela.usuarioId),
  index('personal_maps_folder_idx').on(tabela.pastaId),
]);

// Sprites personalizados do usuário (imagens avulsas para usar nos mapas).
// Guarda apenas os metadados; a imagem fica no S3 quando configurado, ou em
// disco sob ARQUIVOS_DIR/public. O elemento do mapa aponta para o id.
export const spritesPersonalizados = pgTable('custom_sprites', {
  id: uuid('id').defaultRandom().primaryKey(),
  usuarioId: uuid('user_id').notNull().references(() => usuarios.id, { onDelete: 'cascade' }),
  nome: varchar('name', { length: 120 }).notNull(),
  imagemS3: text('image_s3_key'),
  imagemLocal: text('image_local_path'),
  imagemMime: varchar('image_mime', { length: 60 }).notNull(),
  imagemTamanho: integer('image_size').notNull(),
  criadoEm: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (tabela) => [index('custom_sprites_user_idx').on(tabela.usuarioId)]);

export const pericias = pgTable('character_skills', {
  id: uuid('id').defaultRandom().primaryKey(),
  chave: varchar('skill_key', { length: 60 }).notNull().unique(),
  nome: varchar('name', { length: 120 }).notNull(),
  atributo: varchar('ability', { length: 12 }).notNull(),
  criadoEm: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const criaturasBestiario = pgTable('bestiary_creatures', {
  id: uuid('id').defaultRandom().primaryKey(),
  nome: varchar('name', { length: 120 }).notNull(),
  categoria: varchar('category', { length: 40 }).notNull(),
  cr: real('cr').notNull(),
  ca: integer('ca').notNull(),
  hp: varchar('hp', { length: 60 }).notNull(),
  ataque: varchar('attack', { length: 120 }).notNull(),
  nota: varchar('note', { length: 300 }).notNull(),
  criadoEm: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const entidadesAventura = pgTable('adventure_entities', {
  id: uuid('id').defaultRandom().primaryKey(),
  aventuraId: uuid('adventure_id').notNull().references(() => aventuras.id, { onDelete: 'cascade' }),
  nome: varchar('name', { length: 120 }).notNull(),
  categoria: varchar('category', { length: 40 }).notNull(),
  cr: real('cr'),
  ca: integer('ca'),
  hp: varchar('hp', { length: 60 }),
  ataque: varchar('attack', { length: 120 }),
  nota: varchar('note', { length: 2000 }).default('').notNull(),
  criadoEm: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  atualizadoEm: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
}, (tabela) => [index('adventure_entities_adventure_idx').on(tabela.aventuraId)]);

// Mapas do criador de aventuras: pertencem à aventura (não ao usuário) e são
// organizados em pastas próprias. Como nos mapas pessoais, o conteúdo fica num
// arquivo JSON em disco e o banco guarda apenas os metadados.
export const pastasMapaAventura = pgTable('adventure_map_folders', {
  id: uuid('id').defaultRandom().primaryKey(),
  aventuraId: uuid('adventure_id').notNull().references(() => aventuras.id, { onDelete: 'cascade' }),
  nome: varchar('name', { length: 120 }).notNull(),
  criadoEm: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  atualizadoEm: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
}, (tabela) => [index('adventure_map_folders_adventure_idx').on(tabela.aventuraId)]);

export const mapasAventura = pgTable('adventure_maps', {
  id: uuid('id').defaultRandom().primaryKey(),
  aventuraId: uuid('adventure_id').notNull().references(() => aventuras.id, { onDelete: 'cascade' }),
  pastaId: uuid('folder_id').references(() => pastasMapaAventura.id, { onDelete: 'set null' }),
  nome: varchar('name', { length: 120 }).notNull(),
  largura: integer('width').default(12).notNull(),
  altura: integer('height').default(8).notNull(),
  arquivo: text('file_path').notNull(),
  tamanho: integer('file_size').notNull(),
  versao: integer('version').default(1).notNull(),
  elementCount: integer('element_count').default(0).notNull(),
  criadoEm: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  atualizadoEm: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
}, (tabela) => [
  index('adventure_maps_adventure_idx').on(tabela.aventuraId),
  index('adventure_maps_folder_idx').on(tabela.pastaId),
]);
