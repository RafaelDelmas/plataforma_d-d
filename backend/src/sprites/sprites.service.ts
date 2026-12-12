import {
  BadRequestException,
  Injectable,
  NotFoundException,
  Optional,
  PayloadTooLargeException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { dirname, resolve, sep } from 'node:path';
import { isUUID } from 'class-validator';
import { desc, eq, and } from 'drizzle-orm';
import { ServicoBanco } from '../banco/banco.module.js';
import { spritesPersonalizados } from '../banco/esquema.js';
import { ServicoS3 } from '../armazenamento/s3.service.js';
import type { CriarSpriteDto } from './sprites.dto.js';

const DIRETORIO_PUBLICO = process.env.ARQUIVOS_DIR?.trim() || 'public';
const LIMITE_SPRITE_BYTES = 4 * 1024 * 1024;
const MIMES_IMAGEM = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'] as const;

const EXTENSOES_IMAGEM: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

const colunasSprite = {
  id: spritesPersonalizados.id,
  name: spritesPersonalizados.nome,
  mime: spritesPersonalizados.imagemMime,
  size: spritesPersonalizados.imagemTamanho,
  createdAt: spritesPersonalizados.criadoEm,
};

@Injectable()
export class ServicoSprites {
  constructor(
    private readonly servicoBanco: ServicoBanco,
    @Optional() private readonly s3?: ServicoS3,
  ) {}

  listar(usuarioId: string) {
    return this.servicoBanco.banco
      .select(colunasSprite)
      .from(spritesPersonalizados)
      .where(eq(spritesPersonalizados.usuarioId, usuarioId))
      .orderBy(desc(spritesPersonalizados.criadoEm));
  }

  async criar(usuarioId: string, dados: CriarSpriteDto, arquivo?: Express.Multer.File) {
    if (!arquivo || arquivo.size === 0) throw new BadRequestException('Envie uma imagem.');
    if (!MIMES_IMAGEM.includes(arquivo.mimetype as (typeof MIMES_IMAGEM)[number])) {
      throw new BadRequestException('Formato não suportado. Use PNG, JPEG, WEBP ou GIF.');
    }
    if (arquivo.size > LIMITE_SPRITE_BYTES) {
      throw new PayloadTooLargeException('A imagem deve ter no máximo 4 MB.');
    }

    const spriteId = randomUUID();
    let chaveS3: string | null = null;
    let caminhoLocal: string | null = null;

    if (this.s3?.configurado) {
      chaveS3 = `sprites/${usuarioId}/${spriteId}`;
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
      caminhoLocal = `sprites/${usuarioId}/${spriteId}.${extensao}`;
      try {
        await this.gravarLocal(caminhoLocal, arquivo.buffer);
      } catch {
        throw new ServiceUnavailableException('Não foi possível salvar a imagem no servidor.');
      }
    }

    const nome = (dados.name ?? '').trim() || this.tituloDoArquivo(arquivo.originalname);
    const [sprite] = await this.servicoBanco.banco
      .insert(spritesPersonalizados)
      .values({
        id: spriteId,
        usuarioId,
        nome,
        imagemS3: chaveS3,
        imagemLocal: caminhoLocal,
        imagemMime: arquivo.mimetype,
        imagemTamanho: arquivo.size,
      })
      .returning(colunasSprite);
    return sprite;
  }

  async obterImagem(usuarioId: string, spriteId: string) {
    if (!isUUID(spriteId)) throw new NotFoundException('Sprite não encontrado.');
    const [sprite] = await this.servicoBanco.banco
      .select({
        chaveS3: spritesPersonalizados.imagemS3,
        local: spritesPersonalizados.imagemLocal,
        mime: spritesPersonalizados.imagemMime,
      })
      .from(spritesPersonalizados)
      .where(and(
        eq(spritesPersonalizados.id, spriteId),
        eq(spritesPersonalizados.usuarioId, usuarioId),
      ))
      .limit(1);
    if (!sprite) throw new NotFoundException('Sprite não encontrado.');

    const tipo = sprite.mime ?? 'application/octet-stream';
    if (sprite.chaveS3) {
      if (!this.s3?.configurado) throw new NotFoundException('Sprite não encontrado.');
      const objeto = await this.s3.obterObjeto(sprite.chaveS3).catch(() => null);
      const bytes = await objeto?.Body?.transformToByteArray().catch(() => null);
      if (!bytes) throw new NotFoundException('Sprite não encontrado.');
      return { dados: Buffer.from(bytes), tipo };
    }

    if (!sprite.local) throw new NotFoundException('Sprite não encontrado.');
    const bytes = await this.lerLocal(sprite.local).catch(() => null);
    if (!bytes) throw new NotFoundException('Sprite não encontrado.');
    return { dados: bytes, tipo };
  }

  async excluir(usuarioId: string, spriteId: string) {
    if (!isUUID(spriteId)) throw new NotFoundException('Sprite não encontrado.');
    const [sprite] = await this.servicoBanco.banco
      .select({
        id: spritesPersonalizados.id,
        chaveS3: spritesPersonalizados.imagemS3,
        local: spritesPersonalizados.imagemLocal,
      })
      .from(spritesPersonalizados)
      .where(and(
        eq(spritesPersonalizados.id, spriteId),
        eq(spritesPersonalizados.usuarioId, usuarioId),
      ))
      .limit(1);
    if (!sprite) throw new NotFoundException('Sprite não encontrado.');

    await this.servicoBanco.banco
      .delete(spritesPersonalizados)
      .where(eq(spritesPersonalizados.id, spriteId));

    if (sprite.chaveS3 && this.s3?.configurado) {
      await this.s3.excluirObjeto(sprite.chaveS3).catch(() => undefined);
    }
    if (sprite.local) {
      await unlink(this.resolverLocal(sprite.local)).catch(() => undefined);
    }
    return { removed: true };
  }

  private tituloDoArquivo(nome: string | undefined) {
    const titulo = (nome ?? '').trim();
    return (titulo || 'Sprite').slice(0, 120);
  }

  private resolverLocal(relativo: string) {
    const base = resolve(process.cwd(), DIRETORIO_PUBLICO);
    const absoluto = resolve(base, relativo);
    if (absoluto !== base && !absoluto.startsWith(`${base}${sep}`)) {
      throw new NotFoundException('Sprite não encontrado.');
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
}
