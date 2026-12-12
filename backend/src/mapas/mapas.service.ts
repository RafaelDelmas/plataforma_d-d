import {
  ConflictException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { isUUID } from 'class-validator';
import { desc, eq } from 'drizzle-orm';
import { mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises';
import { resolve, sep } from 'node:path';
import { ServicoBanco } from '../banco/banco.module.js';
import {
  mapasPessoais,
  pastasMapaPessoal,
  type ElementoMapaPessoal,
} from '../banco/esquema.js';
import type {
  AtualizarMapaPessoalDto,
  CriarMapaPessoalDto,
  CriarPastaMapaDto,
  FavoritarMapaDto,
  RenomearPastaMapaDto,
  SalvarMapaPessoalDto,
} from './mapas.dto.js';
import { validarElementosMapa } from './mapas.elementos.js';

const DIRETORIO_PUBLICO = process.env.ARQUIVOS_DIR?.trim() || 'public';

type ConteudoMapaArquivo = {
  versao?: number;
  chao?: Record<string, string>;
  elements?: ElementoMapaPessoal[];
};

const colunasMapa = {
  id: mapasPessoais.id,
  name: mapasPessoais.nome,
  folderId: mapasPessoais.pastaId,
  width: mapasPessoais.largura,
  height: mapasPessoais.altura,
  arquivo: mapasPessoais.arquivo,
  tamanho: mapasPessoais.tamanho,
  versao: mapasPessoais.versao,
  elementCount: mapasPessoais.elementCount,
  favorite: mapasPessoais.favorito,
  createdAt: mapasPessoais.criadoEm,
  updatedAt: mapasPessoais.atualizadoEm,
};

@Injectable()
export class ServicoMapas {
  constructor(private readonly servicoBanco: ServicoBanco) {}

  private diretorioMapas(usuarioId: string) {
    return resolve(process.cwd(), DIRETORIO_PUBLICO, 'mapas', usuarioId);
  }

  private caminhoArquivo(usuarioId: string, mapaId: string) {
    const base = resolve(process.cwd(), DIRETORIO_PUBLICO, 'mapas');
    const alvo = resolve(base, usuarioId, `${mapaId}.json`);
    if (alvo !== base && !alvo.startsWith(`${base}${sep}`)) {
      throw new NotFoundException('Mapa não encontrado.');
    }
    return alvo;
  }

  private async lerArquivoMapa(usuarioId: string, mapaId: string) {
    const caminho = this.caminhoArquivo(usuarioId, mapaId);
    let conteudo: Buffer;
    try {
      conteudo = await readFile(caminho);
    } catch {
      throw new NotFoundException('Arquivo do mapa não encontrado.');
    }
    try {
      const dado = JSON.parse(conteudo.toString('utf-8')) as ConteudoMapaArquivo;
      return {
        chao: dado.chao ?? {},
        elements: dado.elements ?? [],
      };
    } catch {
      throw new ServiceUnavailableException('Arquivo do mapa está corrompido.');
    }
  }

  private async gravarArquivoMapa(
    usuarioId: string,
    mapaId: string,
    chao: Record<string, string>,
    elementos: ElementoMapaPessoal[],
  ) {
    const diretorio = this.diretorioMapas(usuarioId);
    await mkdir(diretorio, { recursive: true });
    const caminho = this.caminhoArquivo(usuarioId, mapaId);
    const temporario = `${caminho}.tmp`;
    const payload = { versao: 2, chao, elements: elementos };
    await writeFile(temporario, JSON.stringify(payload, null, 2), 'utf-8');
    await rename(temporario, caminho);
    const stats = await this.servicoBanco.banco
      .select({ tamanho: mapasPessoais.tamanho })
      .from(mapasPessoais)
      .where(eq(mapasPessoais.id, mapaId))
      .limit(1);
    return stats[0]?.tamanho ?? 0;
  }

  async listarPastas(usuarioId: string) {
    const { banco } = this.servicoBanco;
    const pastas = await banco
      .select({
        id: pastasMapaPessoal.id,
        name: pastasMapaPessoal.nome,
        createdAt: pastasMapaPessoal.criadoEm,
        updatedAt: pastasMapaPessoal.atualizadoEm,
      })
      .from(pastasMapaPessoal)
      .where(eq(pastasMapaPessoal.usuarioId, usuarioId))
      .orderBy(desc(pastasMapaPessoal.atualizadoEm));

    if (pastas.length === 0) return [];
    const mapas = await banco
      .select({ pastaId: mapasPessoais.pastaId })
      .from(mapasPessoais)
      .where(eq(mapasPessoais.usuarioId, usuarioId));

    return pastas.map((pasta) => ({
      ...pasta,
      mapCount: mapas.filter((mapa) => mapa.pastaId === pasta.id).length,
    }));
  }

  async criarPasta(usuarioId: string, dados: CriarPastaMapaDto) {
    const nome = this.nomeValido(dados.name, 'pasta');
    const [pasta] = await this.servicoBanco.banco
      .insert(pastasMapaPessoal)
      .values({ usuarioId, nome })
      .returning({
        id: pastasMapaPessoal.id,
        name: pastasMapaPessoal.nome,
        createdAt: pastasMapaPessoal.criadoEm,
        updatedAt: pastasMapaPessoal.atualizadoEm,
      });
    return { ...pasta, mapCount: 0 };
  }

  async renomearPasta(usuarioId: string, pastaId: string, dados: RenomearPastaMapaDto) {
    await this.exigirPasta(usuarioId, pastaId);
    const [pasta] = await this.servicoBanco.banco
      .update(pastasMapaPessoal)
      .set({ nome: this.nomeValido(dados.name, 'pasta'), atualizadoEm: new Date() })
      .where(eq(pastasMapaPessoal.id, pastaId))
      .returning({
        id: pastasMapaPessoal.id,
        name: pastasMapaPessoal.nome,
        createdAt: pastasMapaPessoal.criadoEm,
        updatedAt: pastasMapaPessoal.atualizadoEm,
      });
    return pasta;
  }

  async excluirPasta(usuarioId: string, pastaId: string) {
    await this.exigirPasta(usuarioId, pastaId);
    await this.servicoBanco.banco
      .update(mapasPessoais)
      .set({ pastaId: null, atualizadoEm: new Date() })
      .where(eq(mapasPessoais.pastaId, pastaId));
    await this.servicoBanco.banco
      .delete(pastasMapaPessoal)
      .where(eq(pastasMapaPessoal.id, pastaId));
    return { removed: true };
  }

  async listar(usuarioId: string) {
    const lista = await this.servicoBanco.banco
      .select(colunasMapa)
      .from(mapasPessoais)
      .where(eq(mapasPessoais.usuarioId, usuarioId))
      .orderBy(desc(mapasPessoais.favorito), desc(mapasPessoais.atualizadoEm));

    return lista;
  }

  async criar(usuarioId: string, dados: CriarMapaPessoalDto) {
    const pastaId = dados.folderId ?? null;
    if (pastaId) await this.exigirPasta(usuarioId, pastaId);

    const mapaId = randomUUID();
    const caminhoRelativo = `mapas/${usuarioId}/${mapaId}.json`;
    const agora = new Date();

    const [mapa] = await this.servicoBanco.banco
      .insert(mapasPessoais)
      .values({
        id: mapaId,
        usuarioId,
        pastaId,
        nome: this.nomeValido(dados.name, 'mapa'),
        largura: 12,
        altura: 8,
        arquivo: caminhoRelativo,
        tamanho: 0,
        versao: 2,
        elementCount: 0,
        criadoEm: agora,
        atualizadoEm: agora,
      })
      .returning(colunasMapa);

    try {
      await this.gravarArquivoMapa(usuarioId, mapaId, {}, []);
    } catch {
      await this.servicoBanco.banco.delete(mapasPessoais).where(eq(mapasPessoais.id, mapaId));
      throw new ServiceUnavailableException('Não foi possível criar o arquivo do mapa.');
    }

    return { ...mapa, chao: {}, elements: [] };
  }

  async obter(usuarioId: string, mapaId: string) {
    const mapa = await this.exigirMapa(usuarioId, mapaId);
    const { chao, elements } = await this.lerArquivoMapa(usuarioId, mapaId);
    return { ...mapa, chao, elements };
  }

  async salvar(usuarioId: string, mapaId: string, dados: SalvarMapaPessoalDto) {
    const mapa = await this.exigirMapa(usuarioId, mapaId);
    const elementos = validarElementosMapa(dados.elements);
    const chao = dados.chao ?? {};

    await this.servicoBanco.banco
      .update(mapasPessoais)
      .set({
        nome: this.nomeValido(dados.name, 'mapa'),
        tamanho: Buffer.byteLength(
          JSON.stringify({ versao: 2, chao, elements: elementos }, null, 2),
          'utf-8',
        ),
        versao: (mapa.versao ?? 0) + 1,
        elementCount: elementos.length,
        atualizadoEm: new Date(),
      })
      .where(eq(mapasPessoais.id, mapaId));

    try {
      await this.gravarArquivoMapa(usuarioId, mapaId, chao, elementos);
    } catch {
      throw new ServiceUnavailableException('Não foi possível salvar o arquivo do mapa.');
    }

    const atualizado = await this.exigirMapa(usuarioId, mapaId);
    const { chao: chaoSalvo, elements: elementosSalvos } = await this.lerArquivoMapa(
      usuarioId,
      mapaId,
    );
    return { ...atualizado, chao: chaoSalvo, elements: elementosSalvos };
  }

  async atualizar(usuarioId: string, mapaId: string, dados: AtualizarMapaPessoalDto) {
    await this.exigirMapa(usuarioId, mapaId);

    const alteracoes: {
      nome?: string;
      pastaId?: string | null;
      atualizadoEm: Date;
    } = {
      atualizadoEm: new Date(),
    };
    if (dados.name !== undefined) alteracoes.nome = this.nomeValido(dados.name, 'mapa');
    if (dados.folderId !== undefined) {
      if (dados.folderId !== null) await this.exigirPasta(usuarioId, dados.folderId);
      alteracoes.pastaId = dados.folderId;
    }

    await this.servicoBanco.banco
      .update(mapasPessoais)
      .set(alteracoes)
      .where(eq(mapasPessoais.id, mapaId));

    const mapa = await this.exigirMapa(usuarioId, mapaId);
    const { chao, elements } = await this.lerArquivoMapa(usuarioId, mapaId);
    return { ...mapa, chao, elements };
  }

  async favoritar(usuarioId: string, mapaId: string, dados: FavoritarMapaDto) {
    await this.exigirMapa(usuarioId, mapaId);
    const [mapa] = await this.servicoBanco.banco
      .update(mapasPessoais)
      .set({ favorito: dados.favorite })
      .where(eq(mapasPessoais.id, mapaId))
      .returning({ id: mapasPessoais.id, favorite: mapasPessoais.favorito });
    return mapa;
  }

  async excluir(usuarioId: string, mapaId: string) {
    const mapa = await this.exigirMapa(usuarioId, mapaId);
    await this.servicoBanco.banco.delete(mapasPessoais).where(eq(mapasPessoais.id, mapaId));
    try {
      const caminho = resolve(process.cwd(), DIRETORIO_PUBLICO, mapa.arquivo as string);
      await unlink(caminho).catch(() => undefined);
    } catch {
      // Ignorar erro ao excluir arquivo; o registro no banco já foi removido.
    }
    return { removed: true };
  }

  private nomeValido(nome: string, tipo: string) {
    const limpo = nome.trim();
    if (!limpo) throw new ConflictException(`Informe um nome para a ${tipo}.`);
    return limpo;
  }

  private async exigirPasta(usuarioId: string, pastaId: string) {
    if (!isUUID(pastaId)) throw new NotFoundException('Pasta não encontrada.');
    const [pasta] = await this.servicoBanco.banco
      .select({
        id: pastasMapaPessoal.id,
        nome: pastasMapaPessoal.nome,
        usuarioId: pastasMapaPessoal.usuarioId,
      })
      .from(pastasMapaPessoal)
      .where(eq(pastasMapaPessoal.id, pastaId))
      .limit(1);
    if (!pasta || pasta.usuarioId !== usuarioId) throw new NotFoundException('Pasta não encontrada.');
    return { id: pasta.id, nome: pasta.nome };
  }

  private async exigirMapa(usuarioId: string, mapaId: string) {
    if (!isUUID(mapaId)) throw new NotFoundException('Mapa não encontrado.');
    const [mapa] = await this.servicoBanco.banco
      .select({ ...colunasMapa, usuarioId: mapasPessoais.usuarioId })
      .from(mapasPessoais)
      .where(eq(mapasPessoais.id, mapaId))
      .limit(1);
    if (!mapa || mapa.usuarioId !== usuarioId) throw new NotFoundException('Mapa não encontrado.');
    const { id, name, folderId, width, height, arquivo, tamanho, versao, elementCount, favorite, createdAt, updatedAt } = mapa;
    return {
      id,
      name,
      folderId,
      width,
      height,
      arquivo,
      tamanho,
      versao,
      elementCount,
      favorite,
      createdAt,
      updatedAt,
    };
  }
}
