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
import JSZip from 'jszip';
import { and, desc, eq, inArray, isNotNull } from 'drizzle-orm';
import { isUUID } from 'class-validator';
import { ServicoBanco } from '../banco/banco.module.js';
import { aventuras, criaturasBestiario, entidadesAventura, fichasNpc, itensAventura, itensCatalogoAventura, mapasAventura, npcsAventura, pastasMapaAventura, pastasTextoAventura, pericias, type ElementoMapaPessoal, type ConteudoFicha } from '../banco/esquema.js';
import { normalizarConteudo } from '../fichas/fichas.conteudo.js';
import { validarElementosMapa } from '../mapas/mapas.elementos.js';
import { ServicoS3 } from '../armazenamento/s3.service.js';
import { LIMITE_HTML, LIMITE_IMAGEM_BYTES, MIMES_IMAGEM, sanitizarHtml } from './aventuras.conteudo.js';
import { ITENS_CATALOGO_PADRAO } from './itens-padrao.js';
import {
  LIMITE_ARQUIVOS_ZIP,
  LIMITE_MAPA_ZIP_BYTES,
  LIMITE_TEXTO_ZIP_BYTES,
  LIMITE_ZIP_BYTES,
  chaveId,
  detectarAventuraIdAntiga,
  encontrarEntradaZip,
  extrairConteudoHtml,
  lerImagensDoZip,
  listaRegistros,
  localizarMetadadosZip,
  mimePorArquivo,
  montarIndiceZip,
  objetoRegistro,
  textoCampo,
  valorCampo,
} from './aventuras.importacao.js';
import {
  montarZipAventura,
  type CriaturaExportacao,
  type ImagemExportacao,
  type MapaExportacao,
  type NpcExportacao,
  type TextoExportacao,
} from './aventuras.exportacao.js';
import type {
  CriarAventuraDto,
  CriarItemTextoDto,
  DuplicarAventuraDto,
  EntidadeDto,
  FavoritarAventuraDto,
  ItemCatalogoDto,
  MoverItemTextoDto,
  PastaTextoDto,
  RenomearAventuraDto,
  SalvarItemTextoDto,
} from './aventuras.dto.js';

const colunasItem = {
  id: itensAventura.id,
  type: itensAventura.tipo,
  title: itensAventura.titulo,
  folderId: itensAventura.pastaId,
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
  attacks: entidadesAventura.ataques,
  note: entidadesAventura.nota,
  createdAt: entidadesAventura.criadoEm,
  updatedAt: entidadesAventura.atualizadoEm,
};

function normalizarAtaquesEntidade(ataques: string[] | undefined) {
  return (ataques ?? [])
    .map((ataque) => ataque.trim())
    .filter(Boolean)
    .slice(0, 20)
    .map((ataque) => ataque.slice(0, 120));
}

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
      // Pastas de texto: a cópia recebe pastas novas e os itens são remapeados.
      const pastasTexto = await this.servicoBanco.banco
        .select({ id: pastasTextoAventura.id, nome: pastasTextoAventura.nome })
        .from(pastasTextoAventura)
        .where(eq(pastasTextoAventura.aventuraId, aventuraId));
      const mapaPastasTexto = new Map<string, string>();
      if (pastasTexto.length > 0) {
        const novasPastas = pastasTexto.map((pasta) => ({
          id: randomUUID(),
          aventuraId: nova.id,
          nome: pasta.nome,
        }));
        await this.servicoBanco.banco.insert(pastasTextoAventura).values(novasPastas);
        pastasTexto.forEach((pasta, indice) => mapaPastasTexto.set(pasta.id, novasPastas[indice].id));
      }

      // Entidades: gera novos ids para que os textos e os mapas da cópia apontem
      // para as entidades novas (inclusive os links `#entidade-...`).
      const entidades = await this.servicoBanco.banco
        .select({
          id: entidadesAventura.id,
          nome: entidadesAventura.nome,
          categoria: entidadesAventura.categoria,
          cr: entidadesAventura.cr,
          ca: entidadesAventura.ca,
          hp: entidadesAventura.hp,
          ataques: entidadesAventura.ataques,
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
          ataques: entidade.ataques,
          nota: entidade.nota,
        }));
        entidades.forEach((entidade, indice) => mapaEntidades.set(entidade.id, novasEntidades[indice].id));
        await this.servicoBanco.banco.insert(entidadesAventura).values(novasEntidades);
      }

      // Mapas: os ids novos são gerados antes dos textos para que os links
      // `/mapas/{id}` da cópia apontem para os mapas novos.
      const mapasOrigem = await this.servicoBanco.banco
        .select({ id: mapasAventura.id })
        .from(mapasAventura)
        .where(eq(mapasAventura.aventuraId, aventuraId));
      const mapaMapas = new Map<string, string>();
      for (const mapa of mapasOrigem) mapaMapas.set(mapa.id, randomUUID());

      // Textos: copia o HTML já sanitizado e reaponta os links internos para os novos ids.
      const itens = await this.servicoBanco.banco
        .select({
          id: itensAventura.id,
          pastaId: itensAventura.pastaId,
          titulo: itensAventura.titulo,
          conteudoHtml: itensAventura.conteudoHtml,
        })
        .from(itensAventura)
        .where(and(eq(itensAventura.aventuraId, aventuraId), eq(itensAventura.tipo, 'text')));
      const mapaItensTexto = new Map<string, string>();
      if (itens.length > 0) {
        for (const item of itens) mapaItensTexto.set(item.id, randomUUID());
        await this.servicoBanco.banco.insert(itensAventura).values(itens.map((item) => ({
          id: mapaItensTexto.get(item.id)!,
          aventuraId: nova.id,
          pastaId: item.pastaId ? mapaPastasTexto.get(item.pastaId) ?? null : null,
          tipo: 'text',
          titulo: item.titulo,
          conteudoHtml: this.remapearLinksTexto(
            item.conteudoHtml,
            aventuraId,
            nova.id,
            mapaItensTexto,
            mapaEntidades,
            mapaMapas,
          ),
        })));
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

      const mapCount = await this.duplicarMapas(aventuraId, nova.id, mapaMapas, mapaEntidades, mapaItens, mapaItensTexto);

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
    const [itens, pastas] = await Promise.all([
      this.servicoBanco.banco
        .select(colunasItem)
        .from(itensAventura)
        .where(eq(itensAventura.aventuraId, aventuraId))
        .orderBy(itensAventura.criadoEm),
      this.servicoBanco.banco
        .select({
          id: pastasTextoAventura.id,
          name: pastasTextoAventura.nome,
          createdAt: pastasTextoAventura.criadoEm,
          updatedAt: pastasTextoAventura.atualizadoEm,
        })
        .from(pastasTextoAventura)
        .where(eq(pastasTextoAventura.aventuraId, aventuraId))
        .orderBy(pastasTextoAventura.nome),
    ]);
    return {
      id: aventura.id,
      name: aventura.nome,
      favorite: aventura.favorito,
      createdAt: aventura.criadoEm,
      updatedAt: aventura.atualizadoEm,
      folders: pastas,
      items: itens,
    };
  }

  /**
   * Catálogo enxuto dos links dinâmicos do editor de texto: arquivos da
   * aventura, mapas, entidades, NPCs do mestre e criaturas do bestiário.
   */
  async catalogoLinks(usuarioId: string, aventuraId: string, podeMestre: boolean) {
    await this.exigirDono(usuarioId, aventuraId);
    const { banco } = this.servicoBanco;

    const [items, maps, entities, npcs, creatures] = await Promise.all([
      banco
        .select({
          id: itensAventura.id,
          title: itensAventura.titulo,
          type: itensAventura.tipo,
        })
        .from(itensAventura)
        .where(eq(itensAventura.aventuraId, aventuraId))
        .orderBy(itensAventura.titulo),
      banco
        .select({ id: mapasAventura.id, name: mapasAventura.nome })
        .from(mapasAventura)
        .where(eq(mapasAventura.aventuraId, aventuraId))
        .orderBy(mapasAventura.nome),
      banco
        .select({
          id: entidadesAventura.id,
          name: entidadesAventura.nome,
          category: entidadesAventura.categoria,
        })
        .from(entidadesAventura)
        .where(eq(entidadesAventura.aventuraId, aventuraId))
        .orderBy(entidadesAventura.nome),
      podeMestre
        ? banco
            .select({ id: fichasNpc.id, name: fichasNpc.nome, kind: fichasNpc.tipo })
            .from(fichasNpc)
            .where(eq(fichasNpc.usuarioId, usuarioId))
            .orderBy(fichasNpc.nome)
        : Promise.resolve([]),
      banco
        .select({
          id: criaturasBestiario.id,
          name: criaturasBestiario.nome,
          category: criaturasBestiario.categoria,
        })
        .from(criaturasBestiario)
        .orderBy(criaturasBestiario.nome),
    ]);

    return { items, maps, entities, npcs, creatures };
  }

  /**
   * Exporta a aventura em um ZIP: HTML dos textos, JSON dos mapas, imagens e
   * uma planilha Excel com NPCs/fichas, criaturas, entidades, itens etc.
   */
  async exportarZip(usuarioId: string, aventuraId: string) {
    const aventura = await this.exigirDono(usuarioId, aventuraId);
    const { banco } = this.servicoBanco;

    const [
      pastasTexto,
      itens,
      pastasMapa,
      mapas,
      npcs,
      criaturas,
      entidades,
      catalogo,
    ] = await Promise.all([
      banco
        .select({ id: pastasTextoAventura.id, name: pastasTextoAventura.nome })
        .from(pastasTextoAventura)
        .where(eq(pastasTextoAventura.aventuraId, aventuraId))
        .orderBy(pastasTextoAventura.nome),
      banco
        .select({
          id: itensAventura.id,
          type: itensAventura.tipo,
          title: itensAventura.titulo,
          folderId: itensAventura.pastaId,
          content: itensAventura.conteudoHtml,
          updatedAt: itensAventura.atualizadoEm,
        })
        .from(itensAventura)
        .where(eq(itensAventura.aventuraId, aventuraId))
        .orderBy(itensAventura.titulo),
      banco
        .select({ id: pastasMapaAventura.id, name: pastasMapaAventura.nome })
        .from(pastasMapaAventura)
        .where(eq(pastasMapaAventura.aventuraId, aventuraId))
        .orderBy(pastasMapaAventura.nome),
      banco
        .select({
          id: mapasAventura.id,
          name: mapasAventura.nome,
          folderId: mapasAventura.pastaId,
          width: mapasAventura.largura,
          height: mapasAventura.altura,
          elementCount: mapasAventura.elementCount,
          filePath: mapasAventura.arquivo,
          updatedAt: mapasAventura.atualizadoEm,
        })
        .from(mapasAventura)
        .where(eq(mapasAventura.aventuraId, aventuraId))
        .orderBy(mapasAventura.nome),
      banco
        .select({
          id: fichasNpc.id,
          name: fichasNpc.nome,
          kind: fichasNpc.tipo,
          content: fichasNpc.conteudo,
        })
        .from(npcsAventura)
        .innerJoin(fichasNpc, eq(npcsAventura.npcId, fichasNpc.id))
        .where(eq(npcsAventura.aventuraId, aventuraId))
        .orderBy(fichasNpc.nome),
      banco
        .select({
          name: criaturasBestiario.nome,
          category: criaturasBestiario.categoria,
          cr: criaturasBestiario.cr,
          ca: criaturasBestiario.ca,
          hp: criaturasBestiario.hp,
          attack: criaturasBestiario.ataque,
          note: criaturasBestiario.nota,
        })
        .from(criaturasBestiario)
        .orderBy(criaturasBestiario.categoria, criaturasBestiario.nome),
      this.listarEntidades(usuarioId, aventuraId),
      this.listarItensCatalogo(usuarioId, aventuraId),
    ]);

    const textos: TextoExportacao[] = itens
      .filter((item) => item.type === 'text')
      .map((item) => ({
        id: item.id,
        title: item.title,
        folderId: item.folderId,
        content: item.content ?? '',
        updatedAt: item.updatedAt,
      }));

    const mapasExportacao: MapaExportacao[] = [];
    for (const mapa of mapas) {
      let json = '';
      try {
        json = await readFile(this.resolverLocal(mapa.filePath), 'utf-8');
        JSON.parse(json);
      } catch {
        json = JSON.stringify({ versao: 2, chao: {}, elements: [] }, null, 2);
      }
      mapasExportacao.push({
        id: mapa.id,
        name: mapa.name,
        folderId: mapa.folderId,
        width: mapa.width,
        height: mapa.height,
        elementCount: mapa.elementCount,
        updatedAt: mapa.updatedAt,
        json,
      });
    }

    const imagens: ImagemExportacao[] = [];
    for (const item of itens.filter((item) => item.type === 'image')) {
      try {
        const imagem = await this.obterImagem(usuarioId, aventuraId, item.id);
        imagens.push({ id: item.id, title: item.title, mime: imagem.tipo, data: imagem.dados });
      } catch {
        // Imagem ausente (arquivo removido ou S3 indisponível): o ZIP continua.
      }
    }

    const { nomeArquivo, conteudo } = await montarZipAventura({
      aventura: {
        id: aventura.id,
        name: aventura.nome,
        createdAt: aventura.criadoEm,
        updatedAt: aventura.atualizadoEm,
      },
      pastasTexto,
      textos,
      pastasMapa,
      mapas: mapasExportacao,
      npcs: npcs as NpcExportacao[],
      criaturas: criaturas as CriaturaExportacao[],
      entidades: entidades.map((entidade) => ({
        id: entidade.id,
        name: entidade.name,
        category: entidade.category,
        cr: entidade.cr,
        ca: entidade.ca,
        hp: entidade.hp,
        attacks: entidade.attacks,
        note: entidade.note,
      })),
      catalogo: catalogo.map((item) => ({
        id: item.id,
        name: item.name,
        category: item.category,
        description: item.description,
        damage: item.damage,
        defense: item.defense,
        value: item.value,
        icon: item.icon,
      })),
      imagens,
    });
    return { nomeArquivo, conteudo };
  }

  /**
   * Importa uma aventura a partir do ZIP gerado por `exportarZip`: recria
   * pastas, textos, mapas, imagens, entidades, catálogo e NPCs vinculados.
   * Os ids são novos e os links/referências internos são reapontados.
   */
  async importarZip(usuarioId: string, arquivo?: Express.Multer.File) {
    if (!arquivo || arquivo.size === 0) {
      throw new BadRequestException('Envie o arquivo .zip da aventura.');
    }
    if (arquivo.size > LIMITE_ZIP_BYTES) {
      throw new PayloadTooLargeException('O ZIP deve ter no máximo 100 MB.');
    }

    let zip: JSZip;
    try {
      zip = await JSZip.loadAsync(arquivo.buffer);
    } catch {
      throw new BadRequestException('Arquivo ZIP inválido.');
    }

    const indice = montarIndiceZip(zip);
    if (indice.arquivos.size === 0) {
      throw new BadRequestException('O ZIP está vazio.');
    }
    if (indice.arquivos.size > LIMITE_ARQUIVOS_ZIP) {
      throw new BadRequestException('O ZIP contém arquivos demais para uma aventura.');
    }

    const localMetadados = localizarMetadadosZip(indice);
    if (!localMetadados) {
      throw new BadRequestException(
        'O ZIP não contém aventura.json. Use o arquivo gerado por “Baixar aventura (.zip)”.',
      );
    }

    let metaBruto: unknown;
    try {
      metaBruto = JSON.parse(await localMetadados.entrada.async('string'));
    } catch {
      throw new BadRequestException('O aventura.json do ZIP está inválido.');
    }
    const meta = objetoRegistro(metaBruto);
    if (!meta) throw new BadRequestException('O aventura.json do ZIP está inválido.');

    const raiz = localMetadados.raiz;
    const nomeZip = (arquivo.originalname ?? '')
      .replace(/\.zip$/i, '')
      .replace(/^aventura-/i, '')
      .trim();
    const nome = (
      textoCampo(meta, 'nome', 'name').trim()
      || nomeZip
      || 'Aventura importada'
    ).slice(0, 120);

    const { banco } = this.servicoBanco;

    // Prepara os ids novos e os mapas de remapeamento antes de gravar qualquer coisa.
    const mapaEntidadesId = new Map<string, string>();
    const mapaEntidadesNome = new Map<string, string>();
    const entidadesPreparadas: {
      id: string;
      nome: string;
      categoria: string;
      cr: number | null;
      ca: number | null;
      hp: string | null;
      ataques: string[];
      nota: string;
    }[] = [];
    for (const registro of listaRegistros(meta.entidades)) {
      const nomeEntidade = (textoCampo(registro, 'name', 'nome') || 'Entidade').trim().slice(0, 120) || 'Entidade';
      const categoria = (textoCampo(registro, 'category', 'categoria') || 'Entidade').trim().slice(0, 40) || 'Entidade';
      const crBruto = valorCampo(registro, 'cr');
      const crNumero = typeof crBruto === 'number' ? crBruto : Number(crBruto);
      const cr = crBruto !== undefined && crBruto !== '' && Number.isFinite(crNumero)
        ? Math.min(99, Math.max(0, crNumero))
        : null;
      const caBruto = valorCampo(registro, 'ca');
      const caNumero = typeof caBruto === 'number' ? caBruto : Number(caBruto);
      const ca = caBruto !== undefined && caBruto !== '' && Number.isFinite(caNumero)
        ? Math.min(999, Math.max(0, Math.trunc(caNumero)))
        : null;
      const hp = textoCampo(registro, 'hp').trim().slice(0, 60) || null;
      const ataquesBrutos = Array.isArray(registro.attacks) ? registro.attacks : [];
      let ataques = ataquesBrutos
        .filter((item): item is string => typeof item === 'string')
        .map((ataque) => ataque.trim())
        .filter(Boolean)
        .slice(0, 20)
        .map((ataque) => ataque.slice(0, 120));
      // Exportações antigas guardavam um único campo `attack`.
      if (ataques.length === 0) {
        const ataqueLegado = textoCampo(registro, 'attack', 'ataque').trim();
        if (ataqueLegado) ataques = [ataqueLegado.slice(0, 120)];
      }
      const nota = textoCampo(registro, 'note', 'nota').trim().slice(0, 2000);
      const id = randomUUID();
      entidadesPreparadas.push({ id, nome: nomeEntidade, categoria, cr, ca, hp, ataques, nota });
      if (!mapaEntidadesNome.has(nomeEntidade.toLowerCase())) {
        mapaEntidadesNome.set(nomeEntidade.toLowerCase(), id);
      }
      const antigoId = chaveId(valorCampo(registro, 'id'));
      if (antigoId && !mapaEntidadesId.has(antigoId)) mapaEntidadesId.set(antigoId, id);
    }

    const mapaCatalogoId = new Map<string, string>();
    const mapaCatalogoNome = new Map<string, string>();
    const catalogoPreparado: {
      id: string;
      nome: string;
      categoria: string;
      descricao: string;
      dano: string;
      defesa: number;
      valor: string;
      icone: string;
    }[] = [];
    for (const registro of listaRegistros(meta.catalogo)) {
      const nomeItem = textoCampo(registro, 'name', 'nome').trim().slice(0, 120);
      if (!nomeItem) continue;
      const categoria = (textoCampo(registro, 'category', 'categoria') || 'outro').trim().slice(0, 40) || 'outro';
      const descricao = textoCampo(registro, 'description', 'descricao').trim().slice(0, 2000);
      const dano = textoCampo(registro, 'damage', 'dano').trim().slice(0, 120);
      const defesaBruta = valorCampo(registro, 'defense', 'defesa');
      const defesaNumero = typeof defesaBruta === 'number' ? defesaBruta : Number(defesaBruta);
      const defesa = Number.isFinite(defesaNumero) ? Math.min(99, Math.max(0, Math.trunc(defesaNumero))) : 0;
      const valor = textoCampo(registro, 'value', 'valor').trim().slice(0, 80);
      const icone = textoCampo(registro, 'icon', 'icone').trim().slice(0, 12);
      const id = randomUUID();
      catalogoPreparado.push({ id, nome: nomeItem, categoria, descricao, dano, defesa, valor, icone });
      if (!mapaCatalogoNome.has(nomeItem.toLowerCase())) {
        mapaCatalogoNome.set(nomeItem.toLowerCase(), id);
      }
      const antigoId = chaveId(valorCampo(registro, 'id'));
      if (antigoId && !mapaCatalogoId.has(antigoId)) mapaCatalogoId.set(antigoId, id);
    }

    const mapaItensLinks = new Map<string, string>();
    const textosPreparados: {
      id: string;
      titulo: string;
      pasta: string;
      arquivo: string;
    }[] = [];
    for (const registro of listaRegistros(meta.textos)) {
      const arquivoTexto = textoCampo(registro, 'arquivo', 'file');
      if (!arquivoTexto) continue;
      const titulo = (textoCampo(registro, 'titulo', 'title') || 'Texto').trim().slice(0, 120) || 'Texto';
      const pasta = textoCampo(registro, 'pasta', 'folder').trim();
      const id = randomUUID();
      const antigoId = chaveId(valorCampo(registro, 'id'));
      if (antigoId && !mapaItensLinks.has(antigoId)) mapaItensLinks.set(antigoId, id);
      textosPreparados.push({ id, titulo, pasta, arquivo: arquivoTexto });
    }

    const mapaMapasId = new Map<string, string>();
    const mapaMapasNome = new Map<string, string>();
    const mapasPreparados: {
      id: string;
      nome: string;
      pasta: string;
      arquivo: string;
      largura: number;
      altura: number;
    }[] = [];
    for (const registro of listaRegistros(meta.mapas)) {
      const nomeMapa = (textoCampo(registro, 'nome', 'name') || 'Mapa').trim().slice(0, 120) || 'Mapa';
      const pasta = textoCampo(registro, 'pasta', 'folder').trim();
      const larguraBruta = Number(valorCampo(registro, 'largura', 'width'));
      const alturaBruta = Number(valorCampo(registro, 'altura', 'height'));
      const largura = Number.isFinite(larguraBruta) && larguraBruta > 0
        ? Math.min(1000, Math.trunc(larguraBruta))
        : 12;
      const altura = Number.isFinite(alturaBruta) && alturaBruta > 0
        ? Math.min(1000, Math.trunc(alturaBruta))
        : 8;
      const id = randomUUID();
      mapasPreparados.push({
        id,
        nome: nomeMapa,
        pasta,
        arquivo: textoCampo(registro, 'arquivo', 'file'),
        largura,
        altura,
      });
      if (!mapaMapasNome.has(nomeMapa.toLowerCase())) mapaMapasNome.set(nomeMapa.toLowerCase(), id);
      const antigoId = chaveId(valorCampo(registro, 'id'));
      if (antigoId && !mapaMapasId.has(antigoId)) mapaMapasId.set(antigoId, id);
    }

    const mapaNpcsId = new Map<string, string>();
    const mapaNpcsNome = new Map<string, string>();
    const npcsPreparados: {
      id: string;
      nome: string;
      tipo: 'npc' | 'aliado' | 'vilao';
      conteudo: ConteudoFicha;
    }[] = [];
    const npcsSemConteudo: { antigoId: string; nome: string; tipo: 'npc' | 'aliado' | 'vilao' }[] = [];
    const chavesPericias = (await banco
      .select({ chave: pericias.chave })
      .from(pericias)).map((linha) => linha.chave);

    for (const registro of listaRegistros(meta.npcs)) {
      const conteudoBruto = objetoRegistro(valorCampo(registro, 'conteudo', 'content'));
      const nomeNpc = (
        textoCampo(registro, 'nome', 'name')
        || (conteudoBruto ? textoCampo(conteudoBruto, 'characterName') : '')
        || 'NPC'
      ).trim().slice(0, 120) || 'NPC';
      const tipoBruto = textoCampo(registro, 'tipo', 'kind').trim().toLowerCase();
      const tipo: 'npc' | 'aliado' | 'vilao' = tipoBruto === 'aliado' || tipoBruto === 'vilao' ? tipoBruto : 'npc';
      const antigoId = chaveId(valorCampo(registro, 'id'));

      if (conteudoBruto) {
        const conteudo = normalizarConteudo(conteudoBruto, chavesPericias);
        conteudo.characterName = nomeNpc;
        const id = randomUUID();
        npcsPreparados.push({ id, nome: nomeNpc, tipo, conteudo });
        if (!mapaNpcsNome.has(nomeNpc.toLowerCase())) mapaNpcsNome.set(nomeNpc.toLowerCase(), id);
        if (antigoId && !mapaNpcsId.has(antigoId)) mapaNpcsId.set(antigoId, id);
      } else {
        // Exportações antigas não traziam a ficha; tenta reaproveitar uma ficha do mestre com o mesmo nome.
        npcsSemConteudo.push({ antigoId, nome: nomeNpc, tipo });
      }
    }

    const nomesPastasTexto = new Map<string, string>();
    const valoresPastasTexto: { id: string; aventuraId: string; nome: string }[] = [];
    function registrarPastaTexto(nomeBruto: string) {
      const nomePasta = nomeBruto.trim().slice(0, 120);
      if (!nomePasta) return null;
      const chave = nomePasta.toLowerCase();
      const existente = nomesPastasTexto.get(chave);
      if (existente) return existente;
      const id = randomUUID();
      nomesPastasTexto.set(chave, id);
      valoresPastasTexto.push({ id, aventuraId: '', nome: nomePasta });
      return id;
    }
    const pastasTextoMeta = Array.isArray(meta.pastasTexto) ? meta.pastasTexto : [];
    for (const entradaPasta of pastasTextoMeta) {
      const registro = objetoRegistro(entradaPasta);
      const nomePasta = typeof entradaPasta === 'string'
        ? entradaPasta
        : registro
          ? textoCampo(registro, 'name', 'nome')
          : '';
      if (nomePasta) registrarPastaTexto(nomePasta);
    }
    for (const texto of textosPreparados) {
      if (texto.pasta) registrarPastaTexto(texto.pasta);
    }

    const nomesPastasMapa = new Map<string, string>();
    const valoresPastasMapa: { id: string; aventuraId: string; nome: string }[] = [];
    function registrarPastaMapa(nomeBruto: string) {
      const nomePasta = nomeBruto.trim().slice(0, 120);
      if (!nomePasta) return null;
      const chave = nomePasta.toLowerCase();
      const existente = nomesPastasMapa.get(chave);
      if (existente) return existente;
      const id = randomUUID();
      nomesPastasMapa.set(chave, id);
      valoresPastasMapa.push({ id, aventuraId: '', nome: nomePasta });
      return id;
    }
    const pastasMapaMeta = Array.isArray(meta.pastasMapa) ? meta.pastasMapa : [];
    for (const entradaPasta of pastasMapaMeta) {
      const registro = objetoRegistro(entradaPasta);
      const nomePasta = typeof entradaPasta === 'string'
        ? entradaPasta
        : registro
          ? textoCampo(registro, 'name', 'nome')
          : '';
      if (nomePasta) registrarPastaMapa(nomePasta);
    }
    for (const mapa of mapasPreparados) {
      if (mapa.pasta) registrarPastaMapa(mapa.pasta);
    }

    const [nova] = await banco
      .insert(aventuras)
      .values({ usuarioId, nome })
      .returning({
        id: aventuras.id,
        name: aventuras.nome,
        favorite: aventuras.favorito,
        createdAt: aventuras.criadoEm,
        updatedAt: aventuras.atualizadoEm,
      });

    const imagensCriadas: { chaveS3: string | null; caminhoLocal: string | null }[] = [];
    const npcIdsCriados: string[] = [];

    try {
      for (const pasta of valoresPastasTexto) pasta.aventuraId = nova.id;
      for (const pasta of valoresPastasMapa) pasta.aventuraId = nova.id;

      if (entidadesPreparadas.length > 0) {
        await banco.insert(entidadesAventura).values(entidadesPreparadas.map((entidade) => ({
          id: entidade.id,
          aventuraId: nova.id,
          nome: entidade.nome,
          categoria: entidade.categoria,
          cr: entidade.cr,
          ca: entidade.ca,
          hp: entidade.hp,
          ataques: entidade.ataques,
          nota: entidade.nota,
        })));
      }

      if (catalogoPreparado.length > 0) {
        await banco.insert(itensCatalogoAventura).values(catalogoPreparado.map((item) => ({
          id: item.id,
          aventuraId: nova.id,
          nome: item.nome,
          categoria: item.categoria,
          descricao: item.descricao,
          dano: item.dano,
          defesa: item.defesa,
          valor: item.valor,
          icone: item.icone,
        })));
      } else {
        await this.inserirItensPadrao(nova.id);
      }

      if (valoresPastasTexto.length > 0) {
        await banco.insert(pastasTextoAventura).values(valoresPastasTexto);
      }
      if (valoresPastasMapa.length > 0) {
        await banco.insert(pastasMapaAventura).values(valoresPastasMapa);
      }

      let npcCount = 0;
      if (npcsPreparados.length > 0) {
        await banco.insert(fichasNpc).values(npcsPreparados.map((npc) => ({
          id: npc.id,
          usuarioId,
          nome: npc.nome,
          tipo: npc.tipo,
          conteudo: npc.conteudo,
        })));
        for (const npc of npcsPreparados) npcIdsCriados.push(npc.id);
        await banco.insert(npcsAventura).values(
          npcsPreparados.map((npc) => ({ aventuraId: nova.id, npcId: npc.id })),
        ).onConflictDoNothing();
        npcCount += npcsPreparados.length;
      }
      let ignoradosNpcs = 0;
      if (npcsSemConteudo.length > 0) {
        const existentes = await banco
          .select({ id: fichasNpc.id, nome: fichasNpc.nome })
          .from(fichasNpc)
          .where(eq(fichasNpc.usuarioId, usuarioId));
        const existentesPorNome = new Map(
          existentes.map((npc) => [npc.nome.trim().toLowerCase(), npc.id]),
        );
        for (const npc of npcsSemConteudo) {
          const existenteId = existentesPorNome.get(npc.nome.toLowerCase());
          if (!existenteId) {
            ignoradosNpcs += 1;
            continue;
          }
          if (npc.antigoId && !mapaNpcsId.has(npc.antigoId)) mapaNpcsId.set(npc.antigoId, existenteId);
          if (!mapaNpcsNome.has(npc.nome.toLowerCase())) mapaNpcsNome.set(npc.nome.toLowerCase(), existenteId);
          await banco.insert(npcsAventura)
            .values({ aventuraId: nova.id, npcId: existenteId })
            .onConflictDoNothing();
          npcCount += 1;
        }
      }

      // Imagens: sobem para o S3 (quando configurado) ou disco antes dos textos,
      // para que links de imagem nos textos apontem para os ids novos válidos.
      let imageCount = 0;
      const imagensMeta = await lerImagensDoZip(indice, raiz, meta);
      for (const imagemMeta of imagensMeta) {
        const entradaImagem = encontrarEntradaZip(indice, imagemMeta.arquivo, raiz);
        if (!entradaImagem) continue;
        let bytes: Buffer;
        try {
          bytes = await entradaImagem.async('nodebuffer');
        } catch {
          continue;
        }
        if (bytes.length === 0 || bytes.length > LIMITE_IMAGEM_BYTES) continue;
        const mimeCandidato = MIMES_IMAGEM.includes(imagemMeta.mime as (typeof MIMES_IMAGEM)[number])
          ? imagemMeta.mime
          : mimePorArquivo(imagemMeta.arquivo);
        if (!MIMES_IMAGEM.includes(mimeCandidato as (typeof MIMES_IMAGEM)[number])) continue;
        const mime = mimeCandidato;
        const itemId = randomUUID();
        let chaveS3: string | null = null;
        let caminhoLocal: string | null = null;

        if (this.s3?.configurado) {
          chaveS3 = `aventuras/${usuarioId}/${itemId}`;
          try {
            await this.s3.enviarObjeto({
              chave: chaveS3,
              corpo: bytes,
              tipoConteudo: mime,
              tamanhoConteudo: bytes.length,
            });
          } catch {
            continue;
          }
        } else {
          const extensao = EXTENSOES_IMAGEM[mime] ?? 'bin';
          caminhoLocal = `aventuras/${usuarioId}/${itemId}.${extensao}`;
          try {
            await this.gravarLocal(caminhoLocal, bytes);
          } catch {
            continue;
          }
        }

        imagensCriadas.push({ chaveS3, caminhoLocal });
        await banco.insert(itensAventura).values({
          id: itemId,
          aventuraId: nova.id,
          tipo: 'image',
          titulo: (imagemMeta.titulo || 'Imagem').slice(0, 120),
          imagemS3: chaveS3,
          imagemLocal: caminhoLocal,
          imagemDados: null,
          imagemMime: mime,
          imagemTamanho: bytes.length,
        });
        if (imagemMeta.antigoId && !mapaItensLinks.has(imagemMeta.antigoId)) {
          mapaItensLinks.set(imagemMeta.antigoId, itemId);
        }
        imageCount += 1;
      }

      // Textos: lê os HTMLs do ZIP, remove o invólucro da exportação, reaponta
      // links internos para os ids novos e sanitiza antes de gravar.
      const textosLidos: { preparado: typeof textosPreparados[number]; html: string }[] = [];
      for (const preparado of textosPreparados) {
        const entradaTexto = encontrarEntradaZip(indice, preparado.arquivo, raiz);
        if (!entradaTexto) continue;
        let bytes: Buffer;
        try {
          bytes = await entradaTexto.async('nodebuffer');
        } catch {
          continue;
        }
        if (bytes.length > LIMITE_TEXTO_ZIP_BYTES) continue;
        textosLidos.push({ preparado, html: bytes.toString('utf-8') });
      }
      let aventuraOrigemId = typeof meta.id === 'string' ? meta.id.trim() : '';
      if (!aventuraOrigemId) {
        aventuraOrigemId = detectarAventuraIdAntiga(textosLidos.map((texto) => texto.html));
      }
      const textosValues: {
        id: string;
        aventuraId: string;
        pastaId: string | null;
        tipo: 'text';
        titulo: string;
        conteudoHtml: string;
      }[] = [];
      for (const { preparado, html } of textosLidos) {
        let conteudo = extrairConteudoHtml(html);
        if (aventuraOrigemId) {
          conteudo = this.remapearLinksTexto(
            conteudo,
            aventuraOrigemId,
            nova.id,
            mapaItensLinks,
            mapaEntidadesId,
            mapaMapasId,
          ) ?? conteudo;
          conteudo = this.remapearLinksNpcImportado(conteudo, mapaNpcsId);
        }
        if (conteudo.length > LIMITE_HTML) conteudo = conteudo.slice(0, LIMITE_HTML);
        const pastaId = preparado.pasta
          ? nomesPastasTexto.get(preparado.pasta.trim().toLowerCase()) ?? null
          : null;
        textosValues.push({
          id: preparado.id,
          aventuraId: nova.id,
          pastaId,
          tipo: 'text',
          titulo: preparado.titulo,
          conteudoHtml: sanitizarHtml(conteudo),
        });
      }
      if (textosValues.length > 0) {
        await banco.insert(itensAventura).values(textosValues);
      }
      const textCount = textosValues.length;

      // Mapas: reaproveita o JSON original, remapeia referências e regrava em disco.
      const agora = new Date();
      const mapasValues: {
        id: string;
        aventuraId: string;
        pastaId: string | null;
        nome: string;
        largura: number;
        altura: number;
        arquivo: string;
        tamanho: number;
        versao: number;
        elementCount: number;
        criadoEm: Date;
        atualizadoEm: Date;
      }[] = [];
      for (const preparado of mapasPreparados) {
        let chao: Record<string, string> = {};
        let elements: ElementoMapaPessoal[] = [];
        if (preparado.arquivo) {
          const entradaMapa = encontrarEntradaZip(indice, preparado.arquivo, raiz);
          if (entradaMapa) {
            try {
              const bytes = await entradaMapa.async('nodebuffer');
              if (bytes.length <= LIMITE_MAPA_ZIP_BYTES) {
                const dado = JSON.parse(bytes.toString('utf-8')) as {
                  chao?: unknown;
                  elements?: unknown;
                  elementos?: unknown;
                };
                if (dado.chao && typeof dado.chao === 'object' && !Array.isArray(dado.chao)) {
                  chao = Object.fromEntries(
                    Object.entries(dado.chao as Record<string, unknown>)
                      .filter((entrada): entrada is [string, string] => typeof entrada[1] === 'string'),
                  );
                }
                const brutos = Array.isArray(dado.elements)
                  ? dado.elements
                  : Array.isArray(dado.elementos)
                    ? dado.elementos
                    : [];
                elements = brutos.filter(
                  (elemento): elemento is ElementoMapaPessoal =>
                    !!elemento && typeof elemento === 'object' && !Array.isArray(elemento),
                );
              }
            } catch {
              chao = {};
              elements = [];
            }
          }
        }

        const remapeados = elements.map((elemento) => this.remapearElementoImportado(elemento, {
          entidadesId: mapaEntidadesId,
          entidadesNome: mapaEntidadesNome,
          npcsId: mapaNpcsId,
          npcsNome: mapaNpcsNome,
          mapasId: mapaMapasId,
          mapasNome: mapaMapasNome,
          textosId: mapaItensLinks,
          catalogoId: mapaCatalogoId,
          catalogoNome: mapaCatalogoNome,
        }));

        let validados: ElementoMapaPessoal[];
        try {
          validados = validarElementosMapa(remapeados as unknown as Parameters<typeof validarElementosMapa>[0]);
        } catch {
          // Mapa vindo de exportação válida mas com formato legado: preserva os dados.
          validados = remapeados;
        }

        const payload = JSON.stringify({ versao: 2, chao, elements: validados }, null, 2);
        const caminhoRelativo = `mapas-aventura/${nova.id}/${preparado.id}.json`;
        await this.gravarLocal(caminhoRelativo, Buffer.from(payload, 'utf-8'));
        const pastaId = preparado.pasta
          ? nomesPastasMapa.get(preparado.pasta.trim().toLowerCase()) ?? null
          : null;
        mapasValues.push({
          id: preparado.id,
          aventuraId: nova.id,
          pastaId,
          nome: preparado.nome,
          largura: preparado.largura,
          altura: preparado.altura,
          arquivo: caminhoRelativo,
          tamanho: Buffer.byteLength(payload, 'utf-8'),
          versao: 2,
          elementCount: validados.length,
          criadoEm: agora,
          atualizadoEm: agora,
        });
      }
      if (mapasValues.length > 0) {
        await banco.insert(mapasAventura).values(mapasValues);
      }

      await this.tocarAventura(nova.id);

      return {
        ...nova,
        textCount,
        imageCount,
        mapCount: mapasValues.length,
        entityCount: entidadesPreparadas.length,
        npcCount,
        ignoredNpcCount: ignoradosNpcs,
        itemCount: catalogoPreparado.length,
        folderCount: valoresPastasTexto.length,
      };
    } catch (erro) {
      await banco.delete(aventuras).where(eq(aventuras.id, nova.id)).catch(() => undefined);
      await rm(resolve(process.cwd(), DIRETORIO_PUBLICO, 'mapas-aventura', nova.id), {
        recursive: true,
        force: true,
      }).catch(() => undefined);
      await this.excluirObjetos(imagensCriadas.map((imagem) => imagem.chaveS3)).catch(() => undefined);
      await this.excluirLocais(imagensCriadas.map((imagem) => imagem.caminhoLocal)).catch(() => undefined);
      if (npcIdsCriados.length > 0) {
        await banco.delete(fichasNpc).where(inArray(fichasNpc.id, npcIdsCriados)).catch(() => undefined);
      }
      throw erro;
    }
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
    if (dados.folderId) await this.exigirPasta(aventuraId, dados.folderId);
    const [item] = await this.servicoBanco.banco
      .insert(itensAventura)
      .values({
        aventuraId,
        pastaId: dados.folderId ?? null,
        tipo: 'text',
        titulo: dados.title.trim(),
        conteudoHtml: '',
      })
      .returning(colunasItem);
    await this.tocarAventura(aventuraId);
    return item;
  }

  async moverTexto(usuarioId: string, aventuraId: string, itemId: string, dados: MoverItemTextoDto) {
    await this.exigirDono(usuarioId, aventuraId);
    if (!isUUID(itemId)) throw new NotFoundException('Arquivo de texto não encontrado.');
    if (dados.folderId) await this.exigirPasta(aventuraId, dados.folderId);
    const [item] = await this.servicoBanco.banco
      .update(itensAventura)
      .set({ pastaId: dados.folderId ?? null, atualizadoEm: new Date() })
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

  async criarPastaTexto(usuarioId: string, aventuraId: string, dados: PastaTextoDto) {
    await this.exigirDono(usuarioId, aventuraId);
    const [pasta] = await this.servicoBanco.banco
      .insert(pastasTextoAventura)
      .values({ aventuraId, nome: dados.name.trim() })
      .returning({
        id: pastasTextoAventura.id,
        name: pastasTextoAventura.nome,
        createdAt: pastasTextoAventura.criadoEm,
        updatedAt: pastasTextoAventura.atualizadoEm,
      });
    await this.tocarAventura(aventuraId);
    return pasta;
  }

  async renomearPastaTexto(usuarioId: string, aventuraId: string, pastaId: string, dados: PastaTextoDto) {
    await this.exigirDono(usuarioId, aventuraId);
    if (!isUUID(pastaId)) throw new NotFoundException('Pasta não encontrada.');
    const [pasta] = await this.servicoBanco.banco
      .update(pastasTextoAventura)
      .set({ nome: dados.name.trim(), atualizadoEm: new Date() })
      .where(and(
        eq(pastasTextoAventura.id, pastaId),
        eq(pastasTextoAventura.aventuraId, aventuraId),
      ))
      .returning({
        id: pastasTextoAventura.id,
        name: pastasTextoAventura.nome,
        createdAt: pastasTextoAventura.criadoEm,
        updatedAt: pastasTextoAventura.atualizadoEm,
      });
    if (!pasta) throw new NotFoundException('Pasta não encontrada.');
    await this.tocarAventura(aventuraId);
    return pasta;
  }

  async excluirPastaTexto(usuarioId: string, aventuraId: string, pastaId: string) {
    await this.exigirDono(usuarioId, aventuraId);
    if (!isUUID(pastaId)) throw new NotFoundException('Pasta não encontrada.');
    const removidas = await this.servicoBanco.banco
      .delete(pastasTextoAventura)
      .where(and(
        eq(pastasTextoAventura.id, pastaId),
        eq(pastasTextoAventura.aventuraId, aventuraId),
      ))
      .returning({ id: pastasTextoAventura.id });
    if (removidas.length === 0) throw new NotFoundException('Pasta não encontrada.');
    await this.tocarAventura(aventuraId);
    return { removed: true };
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
        ataques: normalizarAtaquesEntidade(dados.attacks),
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
        ataques: normalizarAtaquesEntidade(dados.attacks),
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
    mapaIds: Map<string, string>,
    mapaEntidades: Map<string, string>,
    mapaItens: Map<string, string>,
    mapaTextos: Map<string, string>,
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

    // Os ids novos já foram gerados em `duplicar` para remapear os links dos textos.
    for (const mapa of mapas) {
      if (!mapaIds.has(mapa.id)) mapaIds.set(mapa.id, randomUUID());
    }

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

      const remapeados = elements.map((elemento) => this.remapearElemento(elemento, mapaEntidades, mapaIds, mapaItens, mapaTextos));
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
    mapaTextos: Map<string, string>,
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

    let texto = elemento.texto ?? null;
    if (texto) {
      const novoItemId = mapaTextos.get(texto.itemId);
      texto = novoItemId ? { ...texto, itemId: novoItemId } : null;
    }

    const lootItems = (elemento.lootItems ?? []).map((item) => {
      if (!item.itemId) return item;
      const novoId = mapaItens.get(item.itemId);
      return novoId ? { ...item, itemId: novoId } : { ...item, itemId: null };
    });

    return { ...elemento, referencia, destino, texto, lootItems };
  }

  /** Remapeia os vínculos de um elemento importado, aceitando fallback pelo nome. */
  private remapearElementoImportado(
    elemento: ElementoMapaPessoal,
    mapas: {
      entidadesId: Map<string, string>;
      entidadesNome: Map<string, string>;
      npcsId: Map<string, string>;
      npcsNome: Map<string, string>;
      mapasId: Map<string, string>;
      mapasNome: Map<string, string>;
      textosId: Map<string, string>;
      catalogoId: Map<string, string>;
      catalogoNome: Map<string, string>;
    },
  ): ElementoMapaPessoal {
    let referencia = elemento.referencia ?? null;
    if (referencia?.tipo === 'entidade') {
      const novoId = mapas.entidadesId.get(chaveId(referencia.id))
        ?? mapas.entidadesNome.get((referencia.nome ?? '').trim().toLowerCase());
      referencia = novoId ? { ...referencia, id: novoId } : null;
    } else if (referencia?.tipo === 'npc') {
      const novoId = mapas.npcsId.get(chaveId(referencia.id))
        ?? mapas.npcsNome.get((referencia.nome ?? '').trim().toLowerCase());
      referencia = novoId ? { ...referencia, id: novoId } : null;
    }

    let destino = elemento.destino ?? null;
    if (destino) {
      const novoMapaId = mapas.mapasId.get(chaveId(destino.mapaId))
        ?? mapas.mapasNome.get((destino.nome ?? '').trim().toLowerCase());
      destino = novoMapaId ? { ...destino, mapaId: novoMapaId } : null;
    }

    let texto = elemento.texto ?? null;
    if (texto) {
      const novoItemId = mapas.textosId.get(chaveId(texto.itemId));
      texto = novoItemId ? { ...texto, itemId: novoItemId } : null;
    }

    const lootItems = (Array.isArray(elemento.lootItems) ? elemento.lootItems : []).map((item) => {
      if (!item || !item.itemId) return item;
      const novoId = mapas.catalogoId.get(chaveId(item.itemId))
        ?? mapas.catalogoNome.get((item.nome ?? '').trim().toLowerCase());
      return novoId ? { ...item, itemId: novoId } : { ...item, itemId: null };
    });

    return { ...elemento, referencia, destino, texto, lootItems };
  }

  /** Reaponta links `/dnd/npcs/{id}` de NPCs recriados na importação. */
  private remapearLinksNpcImportado(html: string, mapaNpcs: Map<string, string>) {
    if (mapaNpcs.size === 0) return html;
    return html.replace(/\/dnd\/npcs\/([0-9a-f-]{36})/gi, (original, id: string) => {
      const novoId = mapaNpcs.get(id.toLowerCase());
      return novoId ? `/dnd/npcs/${novoId}` : original;
    });
  }

  private async exigirPasta(aventuraId: string, pastaId: string) {
    if (!isUUID(pastaId)) throw new NotFoundException('Pasta não encontrada.');
    const [pasta] = await this.servicoBanco.banco
      .select({ id: pastasTextoAventura.id })
      .from(pastasTextoAventura)
      .where(and(
        eq(pastasTextoAventura.id, pastaId),
        eq(pastasTextoAventura.aventuraId, aventuraId),
      ))
      .limit(1);
    if (!pasta) throw new NotFoundException('Pasta não encontrada.');
  }

  /**
   * Reaponta links internos (textos, imagens, mapas e entidades) para os ids da
   * cópia. NPCs e criaturas do bestiário são globais e não precisam ser remapeados.
   */
  private remapearLinksTexto(
    html: string | null,
    aventuraOrigemId: string,
    aventuraDestinoId: string,
    mapaItens: Map<string, string>,
    mapaEntidades: Map<string, string>,
    mapaMapas: Map<string, string>,
  ) {
    if (!html) return html;
    const origem = aventuraOrigemId.toLowerCase();

    const comItens = html.replace(
      /(\/dnd\/aventuras\/|\/api\/aventuras\/)([0-9a-f-]{36})(\/itens\/)([0-9a-f-]{36})/gi,
      (original, inicio: string, aventura: string, meio: string, item: string) => {
        if (aventura.toLowerCase() !== origem) return original;
        const novoId = mapaItens.get(item.toLowerCase());
        if (!novoId) return original;
        return `${inicio}${aventuraDestinoId}${meio}${novoId}`;
      },
    );

    const comMapas = comItens.replace(
      /(\/dnd\/aventuras\/)([0-9a-f-]{36})(\/mapas\/)([0-9a-f-]{36})/gi,
      (original, inicio: string, aventura: string, meio: string, mapa: string) => {
        if (aventura.toLowerCase() !== origem) return original;
        const novoId = mapaMapas.get(mapa.toLowerCase());
        if (!novoId) return original;
        return `${inicio}${aventuraDestinoId}${meio}${novoId}`;
      },
    );

    return comMapas.replace(
      new RegExp(`/dnd/aventuras/${aventuraOrigemId}/entidades#entidade-([0-9a-f-]{36})`, 'gi'),
      (original, entidadeId: string) => {
        const novoId = mapaEntidades.get(entidadeId.toLowerCase());
        if (!novoId) return original;
        return `/dnd/aventuras/${aventuraDestinoId}/entidades#entidade-${novoId}`;
      },
    );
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
