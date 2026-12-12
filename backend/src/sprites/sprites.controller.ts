import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Header,
  Param,
  Post,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { SessaoAtual, type SessaoAtiva } from '../autenticacao/sessao.js';
import { CriarSpriteDto } from './sprites.dto.js';
import { ServicoSprites } from './sprites.service.js';

const LIMITE_SPRITE_BYTES = 4 * 1024 * 1024;
const MIMES_IMAGEM = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'] as const;

@Controller('sprites')
export class ControladorSprites {
  constructor(private readonly sprites: ServicoSprites) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  listar(@SessaoAtual() sessao: SessaoAtiva) {
    return this.sprites.listar(sessao.usuario.id);
  }

  @Post()
  @Header('Cache-Control', 'no-store')
  @UseInterceptors(FileInterceptor('file', {
    limits: { fileSize: LIMITE_SPRITE_BYTES, files: 1 },
    fileFilter: (_requisicao, arquivo, retorno) => {
      if (MIMES_IMAGEM.includes(arquivo.mimetype as (typeof MIMES_IMAGEM)[number])) {
        retorno(null, true);
        return;
      }
      retorno(new BadRequestException('Formato não suportado. Use PNG, JPEG, WEBP ou GIF.'), false);
    },
  }))
  criar(
    @SessaoAtual() sessao: SessaoAtiva,
    @Body() dados: CriarSpriteDto,
    @UploadedFile() arquivo?: Express.Multer.File,
  ) {
    return this.sprites.criar(sessao.usuario.id, dados, arquivo);
  }

  @Get(':id/image')
  @Header('Cache-Control', 'private, max-age=86400')
  async obterImagem(@SessaoAtual() sessao: SessaoAtiva, @Param('id') id: string) {
    const imagem = await this.sprites.obterImagem(sessao.usuario.id, id);
    return new StreamableFile(imagem.dados, {
      type: imagem.tipo,
      length: imagem.dados.length,
    });
  }

  @Delete(':id')
  @Header('Cache-Control', 'no-store')
  excluir(@SessaoAtual() sessao: SessaoAtiva, @Param('id') id: string) {
    return this.sprites.excluir(sessao.usuario.id, id);
  }
}
