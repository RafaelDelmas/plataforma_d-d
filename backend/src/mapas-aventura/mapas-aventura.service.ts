import {
  ConflictException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { isUUID } from 'class-validator';
import { and, desc, eq } from 'drizzle-orm';
import { mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises';
import { resolve, sep } from 'node:path';
import { ServicoBanco } from '../banco/banco.module.js';
import {
  aventuras,
  mapasAventura,
  pastasMapaAventura,
  type ElementoMapaPessoal,
} from '../banco/esquema.js';
import { validarElementosMapa } from '../mapas/mapas.elementos.js';
import type {
  AtualizarMapaAventuraDto,
  CriarMapaAventuraDto,
  CriarPastaMapaAventuraDto,
  RenomearPastaMapaAventuraDto,
  SalvarMapaAventuraDto,
} from './mapas-aventura.dto.js';

const DIRETORIO_PUBLICO = process.env.ARQUIVOS_DIR?.trim() || 'public';
const PASTA_MAPAS = 'mapas-aventura';

type ConteudoMapaArquivo = {
  versao?: number;
  chao?: Record<string, string>;
  elements?: ElementoMapaPessoal[];
};

const colunasMapa = {
  id: mapasAventura.id,
  name: mapasAventura.nome,
  folderId: mapasAventura.pastaId,
  width: mapasAventura.largura,
  height: mapasAventura.altura,
  arquivo: mapasAventura.arquivo,
  tamanho: mapasAventura.tamanho,
  versao: mapasAventura.versao,
  elementCount: mapasAventura.elementCount,
  createdAt: mapasAventura.criadoEm,
  updatedAt: mapasAventura.atualizadoEm,
};

const colunasPasta = {
  id: pastasMapaAventura.id,
  name: pastasMapaAventura.nome,
  createdAt: pastasMapaAventura.criadoEm,
  updatedAt: pastasMapaAventura.atualizadoEm,
};

@Injectable()
export class ServicoMapasAventura {
  constructor(private readonly servicoBanco: ServicoBanco) {}

  private diretorioMapas(aventuraId: string) {
    return resolve(process.cwd(), DIRETORIO_PUBLICO, PASTA_MAPAS, aventuraId);
  }

  private caminhoArquivo(aventuraId: string, mapaId: string) {
    const base = resolve(process.cwd(), DIRETORIO_PUBLICO, PASTA_MAPAS);
    const alvo = resolve(base, aventuraId, `${mapaId}.json`);
    if (alvo !== base && !alvo.startsWith(`${base}${sep}`)) {
      throw new NotFoundException('Mapa não encontrado.');
    }
    return alvo;
  }

  private async lerArquivoMapa(aventuraId: string, mapaId: string) {
    const caminho = this.caminhoArquivo(aventuraId, mapaId);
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
    aventuraId: string,
    mapaId: string,
    chao: Record<string, string>,
    elementos: ElementoMapaPessoal[],
  ) {
    const diretorio = this.diretorioMapas(aventuraId);
    await mkdir(diretorio, { recursive: true });
    const caminho = this.caminhoArquivo(aventuraId, mapaId);
    const temporario = `${caminho}.tmp`;
    const payload = { versao: 2, chao, elements: elementos };
    await writeFile(temporario, JSON.stringify(payload, null, 2), 'utf-8');
    await rename(temporario, caminho);
  }

  async listarPastas(usuarioId: string, aventuraId: string) {
    await this.exigirDono(usuarioId, aventuraId);
    const { banco } = this.servicoBanco;
    const pastas = await banco
      .select(colunasPasta)
      .from(pastasMapaAventura)
      .where(eq(pastasMapaAventura.aventuraId, aventuraId))
      .orderBy(desc(pastasMapaAventura.atualizadoEm));

    if (pastas.length === 0) return [];
    const mapas = await banco
      .select({ pastaId: mapasAventura.pastaId })
      .from(mapasAventura)
      .where(eq(mapasAventura.aventuraId, aventuraId));

    return pastas.map((pasta) => ({
      ...pasta,
      mapCount: mapas.filter((mapa) => mapa.pastaId === pasta.id).length,
    }));
  }

  async criarPasta(usuarioId: string, aventuraId: string, dados: CriarPastaMapaAventuraDto) {
    await this.exigirDono(usuarioId, aventuraId);
    const [pasta] = await this.servicoBanco.banco
      .insert(pastasMapaAventura)
      .values({ aventuraId, nome: this.nomeValido(dados.name, 'pasta') })
      .returning(colunasPasta);
    await this.tocarAventura(aventuraId);
    return { ...pasta, mapCount: 0 };
  }

  async renomearPasta(
    usuarioId: string,
    aventuraId: string,
    pastaId: string,
    dados: RenomearPastaMapaAventuraDto,
  ) {
    await this.exigirDono(usuarioId, aventuraId);
    await this.exigirPasta(aventuraId, pastaId);
    const [pasta] = await this.servicoBanco.banco
      .update(pastasMapaAventura)
      .set({ nome: this.nomeValido(dados.name, 'pasta'), atualizadoEm: new Date() })
      .where(eq(pastasMapaAventura.id, pastaId))
      .returning(colunasPasta);
    await this.tocarAventura(aventuraId);
    return pasta;
  }

  async excluirPasta(usuarioId: string, aventuraId: string, pastaId: string) {
    await this.exigirDono(usuarioId, aventuraId);
    await this.exigirPasta(aventuraId, pastaId);
    await this.servicoBanco.banco
      .update(mapasAventura)
      .set({ pastaId: null, atualizadoEm: new Date() })
      .where(eq(mapasAventura.pastaId, pastaId));
    await this.servicoBanco.banco
      .delete(pastasMapaAventura)
      .where(eq(pastasMapaAventura.id, pastaId));
    await this.tocarAventura(aventuraId);
    return { removed: true };
  }

  async listarMapas(usuarioId: string, aventuraId: string) {
    await this.exigirDono(usuarioId, aventuraId);
    return this.servicoBanco.banco
      .select(colunasMapa)
      .from(mapasAventura)
      .where(eq(mapasAventura.aventuraId, aventuraId))
      .orderBy(desc(mapasAventura.atualizadoEm));
  }

  async criarMapa(usuarioId: string, aventuraId: string, dados: CriarMapaAventuraDto) {
    await this.exigirDono(usuarioId, aventuraId);
    const pastaId = dados.folderId ?? null;
    if (pastaId) await this.exigirPasta(aventuraId, pastaId);

    const mapaId = randomUUID();
    const caminhoRelativo = `${PASTA_MAPAS}/${aventuraId}/${mapaId}.json`;
    const agora = new Date();

    const [mapa] = await this.servicoBanco.banco
      .insert(mapasAventura)
      .values({
        id: mapaId,
        aventuraId,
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
      await this.gravarArquivoMapa(aventuraId, mapaId, {}, []);
    } catch {
      await this.servicoBanco.banco.delete(mapasAventura).where(eq(mapasAventura.id, mapaId));
      throw new ServiceUnavailableException('Não foi possível criar o arquivo do mapa.');
    }

    await this.tocarAventura(aventuraId);
    return { ...mapa, chao: {}, elements: [] };
  }

  async obterMapa(usuarioId: string, aventuraId: string, mapaId: string) {
    await this.exigirDono(usuarioId, aventuraId);
    const mapa = await this.exigirMapa(aventuraId, mapaId);
    const { chao, elements } = await this.lerArquivoMapa(aventuraId, mapaId);
    return { ...mapa, chao, elements };
  }

  async salvarMapa(
    usuarioId: string,
    aventuraId: string,
    mapaId: string,
    dados: SalvarMapaAventuraDto,
  ) {
    await this.exigirDono(usuarioId, aventuraId);
    const mapa = await this.exigirMapa(aventuraId, mapaId);
    const elementos = validarElementosMapa(dados.elements);
    const chao = dados.chao ?? {};

    await this.servicoBanco.banco
      .update(mapasAventura)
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
      .where(eq(mapasAventura.id, mapaId));

    try {
      await this.gravarArquivoMapa(aventuraId, mapaId, chao, elementos);
    } catch {
      throw new ServiceUnavailableException('Não foi possível salvar o arquivo do mapa.');
    }

    await this.tocarAventura(aventuraId);
    const atualizado = await this.exigirMapa(aventuraId, mapaId);
    const { chao: chaoSalvo, elements: elementosSalvos } = await this.lerArquivoMapa(
      aventuraId,
      mapaId,
    );
    return { ...atualizado, chao: chaoSalvo, elements: elementosSalvos };
  }

  async atualizarMapa(
    usuarioId: string,
    aventuraId: string,
    mapaId: string,
    dados: AtualizarMapaAventuraDto,
  ) {
    await this.exigirDono(usuarioId, aventuraId);
    await this.exigirMapa(aventuraId, mapaId);

    const alteracoes: {
      nome?: string;
      pastaId?: string | null;
      atualizadoEm: Date;
    } = {
      atualizadoEm: new Date(),
    };
    if (dados.name !== undefined) alteracoes.nome = this.nomeValido(dados.name, 'mapa');
    if (dados.folderId !== undefined) {
      if (dados.folderId !== null) await this.exigirPasta(aventuraId, dados.folderId);
      alteracoes.pastaId = dados.folderId;
    }

    await this.servicoBanco.banco
      .update(mapasAventura)
      .set(alteracoes)
      .where(eq(mapasAventura.id, mapaId));

    await this.tocarAventura(aventuraId);
    const mapa = await this.exigirMapa(aventuraId, mapaId);
    const { chao, elements } = await this.lerArquivoMapa(aventuraId, mapaId);
    return { ...mapa, chao, elements };
  }

  async excluirMapa(usuarioId: string, aventuraId: string, mapaId: string) {
    await this.exigirDono(usuarioId, aventuraId);
    const mapa = await this.exigirMapa(aventuraId, mapaId);
    await this.servicoBanco.banco.delete(mapasAventura).where(eq(mapasAventura.id, mapaId));
    try {
      const caminho = resolve(process.cwd(), DIRETORIO_PUBLICO, mapa.arquivo as string);
      await unlink(caminho).catch(() => undefined);
    } catch {
      // Ignorar erro ao excluir arquivo; o registro no banco já foi removido.
    }
    await this.tocarAventura(aventuraId);
    return { removed: true };
  }

  private nomeValido(nome: string, tipo: string) {
    const limpo = nome.trim();
    if (!limpo) throw new ConflictException(`Informe um nome para a ${tipo}.`);
    return limpo;
  }

  private async tocarAventura(aventuraId: string) {
    await this.servicoBanco.banco
      .update(aventuras)
      .set({ atualizadoEm: new Date() })
      .where(eq(aventuras.id, aventuraId));
  }

  private async exigirDono(usuarioId: string, aventuraId: string) {
    if (!isUUID(aventuraId)) throw new NotFoundException('Aventura não encontrada.');
    const [aventura] = await this.servicoBanco.banco
      .select({ id: aventuras.id, usuarioId: aventuras.usuarioId })
      .from(aventuras)
      .where(eq(aventuras.id, aventuraId))
      .limit(1);
    if (!aventura || aventura.usuarioId !== usuarioId) {
      throw new NotFoundException('Aventura não encontrada.');
    }
    return { id: aventura.id };
  }

  private async exigirPasta(aventuraId: string, pastaId: string) {
    if (!isUUID(pastaId)) throw new NotFoundException('Pasta não encontrada.');
    const [pasta] = await this.servicoBanco.banco
      .select({
        id: pastasMapaAventura.id,
        aventuraId: pastasMapaAventura.aventuraId,
      })
      .from(pastasMapaAventura)
      .where(and(eq(pastasMapaAventura.id, pastaId), eq(pastasMapaAventura.aventuraId, aventuraId)))
      .limit(1);
    if (!pasta) throw new NotFoundException('Pasta não encontrada.');
    return { id: pasta.id };
  }

  private async exigirMapa(aventuraId: string, mapaId: string) {
    if (!isUUID(mapaId)) throw new NotFoundException('Mapa não encontrado.');
    const [mapa] = await this.servicoBanco.banco
      .select(colunasMapa)
      .from(mapasAventura)
      .where(and(eq(mapasAventura.id, mapaId), eq(mapasAventura.aventuraId, aventuraId)))
      .limit(1);
    if (!mapa) throw new NotFoundException('Mapa não encontrado.');
    return mapa;
  }
}
