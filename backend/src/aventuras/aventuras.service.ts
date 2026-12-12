import {
  BadRequestException,
  Injectable,
  NotFoundException,
  Optional,
  PayloadTooLargeException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rm, unlink, writeFile } from 'node:fs/promises';
import { dirname, resolve, sep } from 'node:path';
import { and, desc, eq, inArray, isNotNull } from 'drizzle-orm';
import { isUUID } from 'class-validator';
import { ServicoBanco } from '../banco/banco.module.js';
import { aventuras, entidadesAventura, itensAventura, itensCatalogoAventura, mapasAventura, npcsAventura, pastasMapaAventura, type ElementoMapaPessoal } from '../banco/esquema.js';
import { ServicoS3 } from '../armazenamento/s3.service.js';
import { LIMITE_IMAGEM_BYTES, MIMES_IMAGEM, sanitizarHtml } from './aventuras.conteudo.js';
import { ITENS_CATALOGO_PADRAO } from './itens-padrao.js';
import type {
  CriarAventuraDto,
  CriarItemTextoDto,
  DuplicarAventuraDto,
  EntidadeDto,
  FavoritarAventuraDto,
  ItemCatalogoDto,
  RenomearAventuraDto,
  SalvarItemTextoDto,
} from './aventuras.dto.js';

const colunasItem = {
  id: itensAventura.id,
  type: itensAventura.tipo,
  title: itensAventura.titulo,
  mime: itensAventura.imagemMime,
  size: itensAventura.imagemTamanho,
  createdAt: itensAventura.criadoEm,
  updatedAt: itensAventura.atualizadoEm,
};

const colunasEntidade = {
  id: entidadesAventura.id,
  name: entidadesAventura.nome,
  category: entidadesAventura.categoria,
  cr: entidadesAventura.cr,
  ca: entidadesAventura.ca,
  hp: entidadesAventura.hp,
  attack: entidadesAventura.ataque,
  note: entidadesAventura.nota,
  createdAt: entidadesAventura.criadoEm,
  updatedAt: entidadesAventura.atualizadoEm,
};

const colunasItemCatalogo = {
  id: itensCatalogoAventura.id,
  name: itensCatalogoAventura.nome,
  category: itensCatalogoAventura.categoria,
  description: itensCatalogoAventura.descricao,
  damage: itensCatalogoAventura.dano,
  defense: itensCatalogoAventura.defesa,
  value: itensCatalogoAventura.valor,
  icon: itensCatalogoAventura.icone,
  createdAt: itensCatalogoAventura.criadoEm,
  updatedAt: itensCatalogoAventura.atualizadoEm,
};

const DIRETORIO_PUBLICO = process.env.ARQUIVOS_DIR?.trim() || 'public';

const EXTENSOES_IMAGEM: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

@Injectable()
export class ServicoAventuras {
  constructor(
    private readonly servicoBanco: ServicoBanco,
    @Optional() private readonly s3?: ServicoS3,
  ) {}

  async listar(usuarioId: string) {
    const { banco } = this.servicoBanco;
    const lista = await banco
      .select({
        id: aventuras.id,
        name: aventuras.nome,
        favorite: aventuras.favorito,
        createdAt: aventuras.criadoEm,
        updatedAt: aventuras.atualizadoEm,
      })
      .from(aventuras)
      .where(eq(aventuras.usuarioId, usuarioId))
      .orderBy(desc(aventuras.favorito), desc(aventuras.atualizadoEm));
    if (lista.length === 0) return [];

    const itens = await banco
      .select({ aventuraId: itensAventura.aventuraId, tipo: itensAventura.tipo })
      .from(itensAventura)
      .where(inArray(itensAventura.aventuraId, lista.map((aventura) => aventura.id)));

    return lista.map((aventura) => {
      const meusItens = itens.filter((item) => item.aventuraId === aventura.id);
      return {
        ...aventura,
        textCount: meusItens.filter((item) => item.tipo === 'text').length,
        imageCount: meusItens.filter((item) => item.tipo === 'image').length,
      };
    });
  }

  async criar(usuarioId: string, dados: CriarAventuraDto) {
    const [aventura] = await this.servicoBanco.banco
      .insert(aventuras)
      .values({ usuarioId, nome: dados.name.trim() })
      .returning({
        id: aventuras.id,
        name: aventuras.nome,
        createdAt: aventuras.criadoEm,
        updatedAt: aventuras.atualizadoEm,
      });
    // Toda aventura nasce com um catálogo inicial de itens para o mestre editar.
    await this.inserirItensPadrao(aventura.id);
    return { ...aventura, textCount: 0, imageCount: 0 };
  }

  async duplicar(usuarioId: string, aventuraId: string, dados: DuplicarAventuraDto) {
    const origem = await this.exigirDono(usuarioId, aventuraId);
    const nome = (dados.name?.trim() || `${origem.nome} (cópia)`).slice(0, 120);

    const [nova] = await this.servicoBanco.banco
      .insert(aventuras)
      .values({ usuarioId, nome })
      .returning({
        id: aventuras.id,
        name: aventuras.nome,
        favorite: aventuras.favorito,
        createdAt: aventuras.criadoEm,
        updatedAt: aventuras.atualizadoEm,
      });

    try {
      // Textos: copia o HTML já sanitizado. Imagens não entram na cópia.
      const itens = await this.servicoBanco.banco
        .select({ titulo: itensAventura.titulo, conteudoHtml: itensAventura.conteudoHtml })
        .from(itensAventura)
        .where(and(eq(itensAventura.aventuraId, aventuraId), eq(itensAventura.tipo, 'text')));
      if (itens.length > 0) {
        await this.servicoBanco.banco.insert(itensAventura).values(itens.map((item) => ({
          aventuraId: nova.id,
          tipo: 'text',
          titulo: item.titulo,
          conteudoHtml: item.conteudoHtml ?? '',
        })));
      }

      // Entidades: gera novos ids para que os mapas da cópia apontem para as entidades novas.
      const entidades = await this.servicoBanco.banco
        .select({
          id: entidadesAventura.id,
          nome: entidadesAventura.nome,
          categoria: entidadesAventura.categoria,
          cr: entidadesAventura.cr,
          ca: entidadesAventura.ca,
          hp: entidadesAventura.hp,
          ataque: entidadesAventura.ataque,
          nota: entidadesAventura.nota,
        })
        .from(entidadesAventura)
        .where(eq(entidadesAventura.aventuraId, aventuraId));

      const mapaEntidades = new Map<string, string>();
      if (entidades.length > 0) {
        const novasEntidades = entidades.map((entidade) => ({
          id: randomUUID(),
          aventuraId: nova.id,
          nome: entidade.nome,
          categoria: entidade.categoria,
          cr: entidade.cr,
          ca: entidade.ca,
          hp: entidade.hp,
          ataque: entidade.ataque,
          nota: entidade.nota,
        }));
        entidades.forEach((entidade, indice) => mapaEntidades.set(entidade.id, novasEntidades[indice].id));
        await this.servicoBanco.banco.insert(entidadesAventura).values(novasEntidades);
      }

      // NPCs: reusa as fichas da biblioteca do mestre, só recria o vínculo com a nova aventura.
      const vinculos = await this.servicoBanco.banco
        .select({ npcId: npcsAventura.npcId })
        .from(npcsAventura)
        .where(eq(npcsAventura.aventuraId, aventuraId));
      if (vinculos.length > 0) {
        await this.servicoBanco.banco
          .insert(npcsAventura)
          .values(vinculos.map((vinculo) => ({ aventuraId: nova.id, npcId: vinculo.npcId })))
          .onConflictDoNothing();
      }

      // Catálogo de itens: cada mapa da cópia aponta para os itens novos.
      const catalogo = await this.servicoBanco.banco
        .select({
          id: itensCatalogoAventura.id,
          nome: itensCatalogoAventura.nome,
          categoria: itensCatalogoAventura.categoria,
          descricao: itensCatalogoAventura.descricao,
          dano: itensCatalogoAventura.dano,
          defesa: itensCatalogoAventura.defesa,
          valor: itensCatalogoAventura.valor,
          icone: itensCatalogoAventura.icone,
        })
        .from(itensCatalogoAventura)
        .where(eq(itensCatalogoAventura.aventuraId, aventuraId));
      const mapaItens = new Map<string, string>();
      if (catalogo.length > 0) {
        const novosItens = catalogo.map((item) => ({
          id: randomUUID(),
          aventuraId: nova.id,
          nome: item.nome,
          categoria: item.categoria,
          descricao: item.descricao,
          dano: item.dano,
          defesa: item.defesa,
          valor: item.valor,
          icone: item.icone,
        }));
        catalogo.forEach((item, indice) => mapaItens.set(item.id, novosItens[indice].id));
        await this.servicoBanco.banco.insert(itensCatalogoAventura).values(novosItens);
      }

      const mapCount = await this.duplicarMapas(aventuraId, nova.id, mapaEntidades, mapaItens);

      return {
        ...nova,
        textCount: itens.length,
        imageCount: 0,
        entityCount: entidades.length,
        npcCount: vinculos.length,
        itemCount: catalogo.length,
        mapCount,
      };
    } catch (erro) {
      // Falha no meio da cópia: remove a aventura criada e os arquivos de mapa dela.
      await this.servicoBanco.banco.delete(aventuras).where(eq(aventuras.id, nova.id)).catch(() => undefined);
      await rm(resolve(process.cwd(), DIRETORIO_PUBLICO, 'mapas-aventura', nova.id), {
        recursive: true,
        force: true,
      }).catch(() => undefined);
      throw erro;
    }
  }

  async obter(usuarioId: string, aventuraId: string) {
    const aventura = await this.exigirDono(usuarioId, aventuraId);
    const itens = await this.servicoBanco.banco
      .select(colunasItem)
      .from(itensAventura)
      .where(eq(itensAventura.aventuraId, aventuraId))
      .orderBy(itensAventura.criadoEm);
    return {
      id: aventura.id,
      name: aventura.nome,
      favorite: aventura.favorito,
      createdAt: aventura.criadoEm,
      updatedAt: aventura.atualizadoEm,
      items: itens,
    };
  }

  async renomear(usuarioId: string, aventuraId: string, dados: RenomearAventuraDto) {
    await this.exigirDono(usuarioId, aventuraId);
    const [aventura] = await this.servicoBanco.banco
      .update(aventuras)
      .set({ nome: dados.name.trim(), atualizadoEm: new Date() })
      .where(eq(aventuras.id, aventuraId))
      .returning({ id: aventuras.id, name: aventuras.nome, updatedAt: aventuras.atualizadoEm });
    return aventura;
  }

  async favoritar(usuarioId: string, aventuraId: string, dados: FavoritarAventuraDto) {
    await this.exigirDono(usuarioId, aventuraId);
    const [aventura] = await this.servicoBanco.banco
      .update(aventuras)
      .set({ favorito: dados.favorite })
      .where(eq(aventuras.id, aventuraId))
      .returning({ id: aventuras.id, favorite: aventuras.favorito });
    return aventura;
  }

  async excluir(usuarioId: string, aventuraId: string) {
    await this.exigirDono(usuarioId, aventuraId);
    const arquivos = await this.servicoBanco.banco
      .select({ chave: itensAventura.imagemS3, local: itensAventura.imagemLocal })
      .from(itensAventura)
      .where(and(eq(itensAventura.aventuraId, aventuraId), isNotNull(itensAventura.imagemMime)));

    await this.servicoBanco.banco.delete(aventuras).where(eq(aventuras.id, aventuraId));
    await this.excluirObjetos(arquivos.map((linha) => linha.chave));
    await this.excluirLocais(arquivos.map((linha) => linha.local));
    // Os mapas da aventura ficam em disco e são removidos em cascata no banco;
    // apaga também a pasta de arquivos JSON correspondente.
    await rm(
      resolve(process.cwd(), DIRETORIO_PUBLICO, 'mapas-aventura', aventuraId),
      { recursive: true, force: true },
    ).catch(() => undefined);
    return { removed: true };
  }

  async criarTexto(usuarioId: string, aventuraId: string, dados: CriarItemTextoDto) {
    await this.exigirDono(usuarioId, aventuraId);
    const [item] = await this.servicoBanco.banco
      .insert(itensAventura)
      .values({
        aventuraId,
        tipo: 'text',
        titulo: dados.title.trim(),
        conteudoHtml: '',
      })
      .returning(colunasItem);
    await this.tocarAventura(aventuraId);
    return item;
  }

  async obterItem(usuarioId: string, aventuraId: string, itemId: string) {
    await this.exigirDono(usuarioId, aventuraId);
    if (!isUUID(itemId)) throw new NotFoundException('Arquivo não encontrado.');
    const [item] = await this.servicoBanco.banco
      .select({ ...colunasItem, content: itensAventura.conteudoHtml })
      .from(itensAventura)
      .where(and(eq(itensAventura.id, itemId), eq(itensAventura.aventuraId, aventuraId)))
      .limit(1);
    if (!item) throw new NotFoundException('Arquivo não encontrado.');
    return item;
  }

  async salvarTexto(usuarioId: string, aventuraId: string, itemId: string, dados: SalvarItemTextoDto) {
    await this.exigirDono(usuarioId, aventuraId);
    if (!isUUID(itemId)) throw new NotFoundException('Arquivo de texto não encontrado.');
    const [item] = await this.servicoBanco.banco
      .update(itensAventura)
      .set({
        titulo: dados.title.trim(),
        conteudoHtml: sanitizarHtml(dados.content),
        atualizadoEm: new Date(),
      })
      .where(and(
        eq(itensAventura.id, itemId),
        eq(itensAventura.aventuraId, aventuraId),
        eq(itensAventura.tipo, 'text'),
      ))
      .returning(colunasItem);
    if (!item) throw new NotFoundException('Arquivo de texto não encontrado.');
    await this.tocarAventura(aventuraId);
    return item;
  }

  async enviarImagem(usuarioId: string, aventuraId: string, arquivo?: Express.Multer.File) {
    await this.exigirDono(usuarioId, aventuraId);
    if (!arquivo || arquivo.size === 0) throw new BadRequestException('Envie uma imagem.');
    if (!MIMES_IMAGEM.includes(arquivo.mimetype as (typeof MIMES_IMAGEM)[number])) {
      throw new BadRequestException('Formato não suportado. Use PNG, JPEG, WEBP ou GIF.');
    }
    if (arquivo.size > LIMITE_IMAGEM_BYTES) {
      throw new PayloadTooLargeException('A imagem deve ter no máximo 4 MB.');
    }

    const itemId = randomUUID();
    let chaveS3: string | null = null;
    let caminhoLocal: string | null = null;

    if (this.s3?.configurado) {
      chaveS3 = `aventuras/${usuarioId}/${itemId}`;
      try {
        await this.s3.enviarObjeto({
          chave: chaveS3,
          corpo: arquivo.buffer,
          tipoConteudo: arquivo.mimetype,
          tamanhoConteudo: arquivo.size,
        });
      } catch {
        throw new ServiceUnavailableException('Não foi possível enviar a imagem para o S3.');
      }
    } else {
      const extensao = EXTENSOES_IMAGEM[arquivo.mimetype] ?? 'bin';
      caminhoLocal = `aventuras/${usuarioId}/${itemId}.${extensao}`;
      try {
        await this.gravarLocal(caminhoLocal, arquivo.buffer);
      } catch {
        throw new ServiceUnavailableException('Não foi possível salvar a imagem no servidor.');
      }
    }

    const [item] = await this.servicoBanco.banco
      .insert(itensAventura)
      .values({
        id: itemId,
        aventuraId,
        tipo: 'image',
        titulo: this.tituloDoArquivo(arquivo.originalname),
        imagemS3: chaveS3,
        imagemLocal: caminhoLocal,
        imagemDados: null,
        imagemMime: arquivo.mimetype,
        imagemTamanho: arquivo.size,
      })
      .returning(colunasItem);
    await this.tocarAventura(aventuraId);
    return item;
  }

  async obterImagem(usuarioId: string, aventuraId: string, itemId: string) {
    await this.exigirDono(usuarioId, aventuraId);
    if (!isUUID(itemId)) throw new NotFoundException('Imagem não encontrada.');
    const [item] = await this.servicoBanco.banco
      .select({
        chaveS3: itensAventura.imagemS3,
        local: itensAventura.imagemLocal,
        dados: itensAventura.imagemDados,
        mime: itensAventura.imagemMime,
      })
      .from(itensAventura)
      .where(and(
        eq(itensAventura.id, itemId),
        eq(itensAventura.aventuraId, aventuraId),
        eq(itensAventura.tipo, 'image'),
      ))
      .limit(1);
    if (!item) throw new NotFoundException('Imagem não encontrada.');

    const tipo = item.mime ?? 'application/octet-stream';
    if (item.chaveS3) {
      if (!this.s3?.configurado) throw new NotFoundException('Imagem não encontrada.');
      const objeto = await this.s3.obterObjeto(item.chaveS3).catch(() => null);
      const bytes = await objeto?.Body?.transformToByteArray().catch(() => null);
      if (!bytes) throw new NotFoundException('Imagem não encontrada.');
      return { dados: Buffer.from(bytes), tipo };
    }

    if (item.local) {
      const bytes = await this.lerLocal(item.local).catch(() => null);
      if (!bytes) throw new NotFoundException('Imagem não encontrada.');
      return { dados: bytes, tipo };
    }

    if (!item.dados) throw new NotFoundException('Imagem não encontrada.');
    return { dados: Buffer.from(item.dados, 'base64'), tipo };
  }

  async excluirItem(usuarioId: string, aventuraId: string, itemId: string) {
    await this.exigirDono(usuarioId, aventuraId);
    if (!isUUID(itemId)) throw new NotFoundException('Arquivo não encontrado.');
    const [item] = await this.servicoBanco.banco
      .select({ id: itensAventura.id, chaveS3: itensAventura.imagemS3, local: itensAventura.imagemLocal })
      .from(itensAventura)
      .where(and(eq(itensAventura.id, itemId), eq(itensAventura.aventuraId, aventuraId)))
      .limit(1);
    if (!item) throw new NotFoundException('Arquivo não encontrado.');

    await this.servicoBanco.banco.delete(itensAventura).where(eq(itensAventura.id, itemId));
    if (item.chaveS3) await this.excluirObjetos([item.chaveS3]);
    await this.excluirLocais([item.local]);
    await this.tocarAventura(aventuraId);
    return { removed: true };
  }

  async listarEntidades(usuarioId: string, aventuraId: string) {
    await this.exigirDono(usuarioId, aventuraId);
    return this.servicoBanco.banco
      .select(colunasEntidade)
      .from(entidadesAventura)
      .where(eq(entidadesAventura.aventuraId, aventuraId))
      .orderBy(entidadesAventura.nome);
  }

  async criarEntidade(usuarioId: string, aventuraId: string, dados: EntidadeDto) {
    await this.exigirDono(usuarioId, aventuraId);
    const [criada] = await this.servicoBanco.banco
      .insert(entidadesAventura)
      .values({
        aventuraId,
        nome: dados.name.trim(),
        categoria: dados.category.trim(),
        cr: dados.cr ?? null,
        ca: dados.ca ?? null,
        hp: dados.hp?.trim() || null,
        ataque: dados.attack?.trim() || null,
        nota: dados.note.trim(),
      })
      .returning(colunasEntidade);
    await this.tocarAventura(aventuraId);
    return criada;
  }

  async atualizarEntidade(usuarioId: string, aventuraId: string, entidadeId: string, dados: EntidadeDto) {
    await this.exigirDono(usuarioId, aventuraId);
    if (!isUUID(entidadeId)) throw new NotFoundException('Entidade não encontrada.');
    const [atualizada] = await this.servicoBanco.banco
      .update(entidadesAventura)
      .set({
        nome: dados.name.trim(),
        categoria: dados.category.trim(),
        cr: dados.cr ?? null,
        ca: dados.ca ?? null,
        hp: dados.hp?.trim() || null,
        ataque: dados.attack?.trim() || null,
        nota: dados.note.trim(),
        atualizadoEm: new Date(),
      })
      .where(and(eq(entidadesAventura.id, entidadeId), eq(entidadesAventura.aventuraId, aventuraId)))
      .returning(colunasEntidade);
    if (!atualizada) throw new NotFoundException('Entidade não encontrada.');
    await this.tocarAventura(aventuraId);
    return atualizada;
  }

  async excluirEntidade(usuarioId: string, aventuraId: string, entidadeId: string) {
    await this.exigirDono(usuarioId, aventuraId);
    if (!isUUID(entidadeId)) throw new NotFoundException('Entidade não encontrada.');
    const removidas = await this.servicoBanco.banco
      .delete(entidadesAventura)
      .where(and(eq(entidadesAventura.id, entidadeId), eq(entidadesAventura.aventuraId, aventuraId)))
      .returning({ id: entidadesAventura.id });
    if (removidas.length === 0) throw new NotFoundException('Entidade não encontrada.');
    await this.tocarAventura(aventuraId);
    return { removed: true };
  }

  async listarItensCatalogo(usuarioId: string, aventuraId: string) {
    await this.exigirDono(usuarioId, aventuraId);
    const itens = await this.servicoBanco.banco
      .select(colunasItemCatalogo)
      .from(itensCatalogoAventura)
      .where(eq(itensCatalogoAventura.aventuraId, aventuraId))
      .orderBy(itensCatalogoAventura.categoria, itensCatalogoAventura.nome);
    // Aventuras antigas (criadas antes do catálogo) recebem os itens padrão no
    // primeiro acesso, para o mestre já ter uma base para o loot.
    if (itens.length === 0) {
      const inseridos = await this.inserirItensPadrao(aventuraId);
      if (inseridos > 0) {
        return this.servicoBanco.banco
          .select(colunasItemCatalogo)
          .from(itensCatalogoAventura)
          .where(eq(itensCatalogoAventura.aventuraId, aventuraId))
          .orderBy(itensCatalogoAventura.categoria, itensCatalogoAventura.nome);
      }
    }
    return itens;
  }

  async criarItemCatalogo(usuarioId: string, aventuraId: string, dados: ItemCatalogoDto) {
    await this.exigirDono(usuarioId, aventuraId);
    const [criado] = await this.servicoBanco.banco
      .insert(itensCatalogoAventura)
      .values({
        aventuraId,
        nome: dados.name.trim(),
        categoria: dados.category.trim(),
        descricao: dados.description?.trim() ?? '',
        dano: dados.damage?.trim() ?? '',
        defesa: dados.defense ?? 0,
        valor: dados.value?.trim() ?? '',
        icone: dados.icon?.trim() ?? '',
      })
      .returning(colunasItemCatalogo);
    await this.tocarAventura(aventuraId);
    return criado;
  }

  async atualizarItemCatalogo(usuarioId: string, aventuraId: string, itemId: string, dados: ItemCatalogoDto) {
    await this.exigirDono(usuarioId, aventuraId);
    if (!isUUID(itemId)) throw new NotFoundException('Item não encontrado.');
    const [atualizado] = await this.servicoBanco.banco
      .update(itensCatalogoAventura)
      .set({
        nome: dados.name.trim(),
        categoria: dados.category.trim(),
        descricao: dados.description?.trim() ?? '',
        dano: dados.damage?.trim() ?? '',
        defesa: dados.defense ?? 0,
        valor: dados.value?.trim() ?? '',
        icone: dados.icon?.trim() ?? '',
        atualizadoEm: new Date(),
      })
      .where(and(
        eq(itensCatalogoAventura.id, itemId),
        eq(itensCatalogoAventura.aventuraId, aventuraId),
      ))
      .returning(colunasItemCatalogo);
    if (!atualizado) throw new NotFoundException('Item não encontrado.');
    await this.tocarAventura(aventuraId);
    return atualizado;
  }

  async excluirItemCatalogo(usuarioId: string, aventuraId: string, itemId: string) {
    await this.exigirDono(usuarioId, aventuraId);
    if (!isUUID(itemId)) throw new NotFoundException('Item não encontrado.');
    const removidos = await this.servicoBanco.banco
      .delete(itensCatalogoAventura)
      .where(and(
        eq(itensCatalogoAventura.id, itemId),
        eq(itensCatalogoAventura.aventuraId, aventuraId),
      ))
      .returning({ id: itensCatalogoAventura.id });
    if (removidos.length === 0) throw new NotFoundException('Item não encontrado.');
    await this.tocarAventura(aventuraId);
    return { removed: true };
  }

  /** Recoloca no catálogo os itens padrão que ainda não existem (pelo nome). */
  async restaurarItensPadrao(usuarioId: string, aventuraId: string) {
    await this.exigirDono(usuarioId, aventuraId);
    const inseridos = await this.inserirItensPadrao(aventuraId);
    await this.tocarAventura(aventuraId);
    return { inserted: inseridos };
  }

  private async inserirItensPadrao(aventuraId: string) {
    const existentes = await this.servicoBanco.banco
      .select({ nome: itensCatalogoAventura.nome })
      .from(itensCatalogoAventura)
      .where(eq(itensCatalogoAventura.aventuraId, aventuraId));
    const nomes = new Set(existentes.map((item) => item.nome.toLowerCase()));
    const novos = ITENS_CATALOGO_PADRAO.filter((item) => !nomes.has(item.nome.toLowerCase()));
    if (novos.length === 0) return 0;
    await this.servicoBanco.banco.insert(itensCatalogoAventura).values(novos.map((item) => ({
      aventuraId,
      nome: item.nome,
      categoria: item.categoria,
      descricao: item.descricao,
      dano: item.dano,
      defesa: item.defesa,
      valor: item.valor,
      icone: item.icone,
    })));
    return novos.length;
  }

  private async duplicarMapas(
    aventuraOrigemId: string,
    aventuraDestinoId: string,
    mapaEntidades: Map<string, string>,
    mapaItens: Map<string, string>,
  ) {
    const { banco } = this.servicoBanco;

    const pastas = await banco
      .select({ id: pastasMapaAventura.id, nome: pastasMapaAventura.nome })
      .from(pastasMapaAventura)
      .where(eq(pastasMapaAventura.aventuraId, aventuraOrigemId));
    const mapaPastas = new Map<string, string>();
    if (pastas.length > 0) {
      const novasPastas = pastas.map((pasta) => ({
        id: randomUUID(),
        aventuraId: aventuraDestinoId,
        nome: pasta.nome,
      }));
      await banco.insert(pastasMapaAventura).values(novasPastas);
      pastas.forEach((pasta, indice) => mapaPastas.set(pasta.id, novasPastas[indice].id));
    }

    const mapas = await banco
      .select({
        id: mapasAventura.id,
        pastaId: mapasAventura.pastaId,
        nome: mapasAventura.nome,
        largura: mapasAventura.largura,
        altura: mapasAventura.altura,
        arquivo: mapasAventura.arquivo,
        versao: mapasAventura.versao,
      })
      .from(mapasAventura)
      .where(eq(mapasAventura.aventuraId, aventuraOrigemId));
    if (mapas.length === 0) return 0;

    const mapaIds = new Map<string, string>();
    for (const mapa of mapas) mapaIds.set(mapa.id, randomUUID());

    const tamanhos = new Map<string, number>();
    const contagens = new Map<string, number>();
    for (const mapa of mapas) {
      const novoId = mapaIds.get(mapa.id)!;
      let chao: Record<string, string> = {};
      let elements: ElementoMapaPessoal[] = [];
      try {
        const bruto = await readFile(this.resolverLocal(mapa.arquivo));
        const dado = JSON.parse(bruto.toString('utf-8')) as {
          chao?: Record<string, string>;
          elements?: ElementoMapaPessoal[];
        };
        chao = dado.chao ?? {};
        elements = dado.elements ?? [];
      } catch {
        // Arquivo ausente ou inválido: a cópia fica com um mapa vazio em vez de falhar.
      }

      const remapeados = elements.map((elemento) => this.remapearElemento(elemento, mapaEntidades, mapaIds, mapaItens));
      const payload = JSON.stringify({ versao: 2, chao, elements: remapeados }, null, 2);
      await this.gravarLocal(
        `mapas-aventura/${aventuraDestinoId}/${novoId}.json`,
        Buffer.from(payload, 'utf-8'),
      );
      tamanhos.set(novoId, Buffer.byteLength(payload, 'utf-8'));
      contagens.set(novoId, remapeados.length);
    }

    await banco.insert(mapasAventura).values(mapas.map((mapa) => {
      const novoId = mapaIds.get(mapa.id)!;
      return {
        id: novoId,
        aventuraId: aventuraDestinoId,
        pastaId: mapa.pastaId ? mapaPastas.get(mapa.pastaId) ?? null : null,
        nome: mapa.nome,
        largura: mapa.largura,
        altura: mapa.altura,
        arquivo: `mapas-aventura/${aventuraDestinoId}/${novoId}.json`,
        tamanho: tamanhos.get(novoId) ?? 0,
        versao: mapa.versao,
        elementCount: contagens.get(novoId) ?? 0,
      };
    }));

    return mapas.length;
  }

  /** Reaponta referências de entidade, itens de loot e destinos de mapa para os novos ids da cópia. */
  private remapearElemento(
    elemento: ElementoMapaPessoal,
    mapaEntidades: Map<string, string>,
    mapaIds: Map<string, string>,
    mapaItens: Map<string, string>,
  ): ElementoMapaPessoal {
    let referencia = elemento.referencia ?? null;
    if (referencia?.tipo === 'entidade') {
      const novoId = mapaEntidades.get(referencia.id);
      referencia = novoId ? { ...referencia, id: novoId } : null;
    }

    let destino = elemento.destino ?? null;
    if (destino) {
      const novoMapaId = mapaIds.get(destino.mapaId);
      destino = novoMapaId ? { ...destino, mapaId: novoMapaId } : null;
    }

    const lootItems = (elemento.lootItems ?? []).map((item) => {
      if (!item.itemId) return item;
      const novoId = mapaItens.get(item.itemId);
      return novoId ? { ...item, itemId: novoId } : { ...item, itemId: null };
    });

    return { ...elemento, referencia, destino, lootItems };
  }

  private tituloDoArquivo(nome: string | undefined) {
    const titulo = (nome ?? '').trim();
    return (titulo || 'Imagem').slice(0, 120);
  }

  private async excluirObjetos(chaves: (string | null)[]) {
    if (!this.s3?.configurado) return;
    await Promise.allSettled(
      chaves
        .filter((chave): chave is string => typeof chave === 'string')
        .map((chave) => this.s3!.excluirObjeto(chave)),
    );
  }

  private resolverLocal(relativo: string) {
    const base = resolve(process.cwd(), DIRETORIO_PUBLICO);
    const absoluto = resolve(base, relativo);
    if (absoluto !== base && !absoluto.startsWith(`${base}${sep}`)) {
      throw new NotFoundException('Imagem não encontrada.');
    }
    return absoluto;
  }

  private async gravarLocal(relativo: string, conteudo: Buffer) {
    const absoluto = this.resolverLocal(relativo);
    await mkdir(dirname(absoluto), { recursive: true });
    await writeFile(absoluto, conteudo);
  }

  private lerLocal(relativo: string) {
    return readFile(this.resolverLocal(relativo));
  }

  private async excluirLocais(caminhos: (string | null)[]) {
    await Promise.allSettled(
      caminhos
        .filter((caminho): caminho is string => typeof caminho === 'string')
        .map((caminho) => unlink(this.resolverLocal(caminho))),
    );
  }

  private tocarAventura(aventuraId: string) {
    return this.servicoBanco.banco
      .update(aventuras)
      .set({ atualizadoEm: new Date() })
      .where(eq(aventuras.id, aventuraId));
  }

  private async exigirDono(usuarioId: string, aventuraId: string) {
    if (!isUUID(aventuraId)) throw new NotFoundException('Aventura não encontrada.');
    const [aventura] = await this.servicoBanco.banco
      .select({
        id: aventuras.id,
        usuarioId: aventuras.usuarioId,
        nome: aventuras.nome,
        favorito: aventuras.favorito,
        criadoEm: aventuras.criadoEm,
        atualizadoEm: aventuras.atualizadoEm,
      })
      .from(aventuras)
      .where(eq(aventuras.id, aventuraId))
      .limit(1);
    if (!aventura || aventura.usuarioId !== usuarioId) {
      throw new NotFoundException('Aventura não encontrada.');
    }
    return aventura;
  }
}
