import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Header,
  Param,
  Patch,
  Post,
  Put,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { SessaoAtual, type SessaoAtiva } from '../autenticacao/sessao.js';
import { LIMITE_IMAGEM_BYTES, MIMES_IMAGEM } from './aventuras.conteudo.js';
import { LIMITE_ZIP_BYTES } from './aventuras.importacao.js';
import { ServicoAventuras } from './aventuras.service.js';
import { CriarAventuraDto, CriarItemTextoDto, DuplicarAventuraDto, EntidadeDto, FavoritarAventuraDto, ItemCatalogoDto, MoverItemTextoDto, PastaTextoDto, RenomearAventuraDto, SalvarItemTextoDto } from './aventuras.dto.js';

@Controller('adventures')
export class ControladorAventuras {
  constructor(private readonly aventuras: ServicoAventuras) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  listar(@SessaoAtual() sessao: SessaoAtiva) {
    return this.aventuras.listar(sessao.usuario.id);
  }

  @Post()
  @Header('Cache-Control', 'no-store')
  criar(@SessaoAtual() sessao: SessaoAtiva, @Body() dados: CriarAventuraDto) {
    return this.aventuras.criar(sessao.usuario.id, dados);
  }

  @Post('import')
  @Header('Cache-Control', 'no-store')
  @UseInterceptors(FileInterceptor('file', {
    limits: { fileSize: LIMITE_ZIP_BYTES, files: 1 },
  }))
  importar(@SessaoAtual() sessao: SessaoAtiva, @UploadedFile() arquivo?: Express.Multer.File) {
    return this.aventuras.importarZip(sessao.usuario.id, arquivo);
  }

  @Get(':id')
  @Header('Cache-Control', 'no-store')
  obter(@SessaoAtual() sessao: SessaoAtiva, @Param('id') id: string) {
    return this.aventuras.obter(sessao.usuario.id, id);
  }

  @Get(':id/links')
  @Header('Cache-Control', 'no-store')
  catalogoLinks(@SessaoAtual() sessao: SessaoAtiva, @Param('id') id: string) {
    return this.aventuras.catalogoLinks(
      sessao.usuario.id,
      id,
      sessao.usuario.role === 'admin' || sessao.usuario.isMaster,
    );
  }

  @Patch(':id')
  @Header('Cache-Control', 'no-store')
  renomear(@SessaoAtual() sessao: SessaoAtiva, @Param('id') id: string, @Body() dados: RenomearAventuraDto) {
    return this.aventuras.renomear(sessao.usuario.id, id, dados);
  }

  @Patch(':id/favorite')
  @Header('Cache-Control', 'no-store')
  favoritar(@SessaoAtual() sessao: SessaoAtiva, @Param('id') id: string, @Body() dados: FavoritarAventuraDto) {
    return this.aventuras.favoritar(sessao.usuario.id, id, dados);
  }

  @Delete(':id')
  @Header('Cache-Control', 'no-store')
  excluir(@SessaoAtual() sessao: SessaoAtiva, @Param('id') id: string) {
    return this.aventuras.excluir(sessao.usuario.id, id);
  }

  @Post(':id/duplicate')
  @Header('Cache-Control', 'no-store')
  duplicar(@SessaoAtual() sessao: SessaoAtiva, @Param('id') id: string, @Body() dados: DuplicarAventuraDto) {
    return this.aventuras.duplicar(sessao.usuario.id, id, dados);
  }

  @Get(':id/export')
  @Header('Cache-Control', 'private, no-store')
  async exportar(@SessaoAtual() sessao: SessaoAtiva, @Param('id') id: string) {
    const { nomeArquivo, conteudo } = await this.aventuras.exportarZip(sessao.usuario.id, id);
    return new StreamableFile(conteudo, {
      type: 'application/zip',
      length: conteudo.length,
      disposition: `attachment; filename="${nomeArquivo}"`,
    });
  }

  @Post(':id/items')
  @Header('Cache-Control', 'no-store')
  criarTexto(@SessaoAtual() sessao: SessaoAtiva, @Param('id') id: string, @Body() dados: CriarItemTextoDto) {
    return this.aventuras.criarTexto(sessao.usuario.id, id, dados);
  }

  @Get(':id/items/:itemId')
  @Header('Cache-Control', 'no-store')
  obterItem(@SessaoAtual() sessao: SessaoAtiva, @Param('id') id: string, @Param('itemId') itemId: string) {
    return this.aventuras.obterItem(sessao.usuario.id, id, itemId);
  }

  @Put(':id/items/:itemId')
  @Header('Cache-Control', 'no-store')
  salvarTexto(
    @SessaoAtual() sessao: SessaoAtiva,
    @Param('id') id: string,
    @Param('itemId') itemId: string,
    @Body() dados: SalvarItemTextoDto,
  ) {
    return this.aventuras.salvarTexto(sessao.usuario.id, id, itemId, dados);
  }

  @Delete(':id/items/:itemId')
  @Header('Cache-Control', 'no-store')
  excluirItem(@SessaoAtual() sessao: SessaoAtiva, @Param('id') id: string, @Param('itemId') itemId: string) {
    return this.aventuras.excluirItem(sessao.usuario.id, id, itemId);
  }

  @Patch(':id/items/:itemId')
  @Header('Cache-Control', 'no-store')
  moverTexto(
    @SessaoAtual() sessao: SessaoAtiva,
    @Param('id') id: string,
    @Param('itemId') itemId: string,
    @Body() dados: MoverItemTextoDto,
  ) {
    return this.aventuras.moverTexto(sessao.usuario.id, id, itemId, dados);
  }

  @Post(':id/text-folders')
  @Header('Cache-Control', 'no-store')
  criarPastaTexto(@SessaoAtual() sessao: SessaoAtiva, @Param('id') id: string, @Body() dados: PastaTextoDto) {
    return this.aventuras.criarPastaTexto(sessao.usuario.id, id, dados);
  }

  @Patch(':id/text-folders/:folderId')
  @Header('Cache-Control', 'no-store')
  renomearPastaTexto(
    @SessaoAtual() sessao: SessaoAtiva,
    @Param('id') id: string,
    @Param('folderId') folderId: string,
    @Body() dados: PastaTextoDto,
  ) {
    return this.aventuras.renomearPastaTexto(sessao.usuario.id, id, folderId, dados);
  }

  @Delete(':id/text-folders/:folderId')
  @Header('Cache-Control', 'no-store')
  excluirPastaTexto(
    @SessaoAtual() sessao: SessaoAtiva,
    @Param('id') id: string,
    @Param('folderId') folderId: string,
  ) {
    return this.aventuras.excluirPastaTexto(sessao.usuario.id, id, folderId);
  }

  @Get(':id/entities')
  @Header('Cache-Control', 'no-store')
  listarEntidades(@SessaoAtual() sessao: SessaoAtiva, @Param('id') id: string) {
    return this.aventuras.listarEntidades(sessao.usuario.id, id);
  }

  @Post(':id/entities')
  @Header('Cache-Control', 'no-store')
  criarEntidade(@SessaoAtual() sessao: SessaoAtiva, @Param('id') id: string, @Body() dados: EntidadeDto) {
    return this.aventuras.criarEntidade(sessao.usuario.id, id, dados);
  }

  @Put(':id/entities/:entityId')
  @Header('Cache-Control', 'no-store')
  atualizarEntidade(
    @SessaoAtual() sessao: SessaoAtiva,
    @Param('id') id: string,
    @Param('entityId') entityId: string,
    @Body() dados: EntidadeDto,
  ) {
    return this.aventuras.atualizarEntidade(sessao.usuario.id, id, entityId, dados);
  }

  @Delete(':id/entities/:entityId')
  @Header('Cache-Control', 'no-store')
  excluirEntidade(@SessaoAtual() sessao: SessaoAtiva, @Param('id') id: string, @Param('entityId') entityId: string) {
    return this.aventuras.excluirEntidade(sessao.usuario.id, id, entityId);
  }

  @Get(':id/catalog')
  @Header('Cache-Control', 'no-store')
  listarCatalogo(@SessaoAtual() sessao: SessaoAtiva, @Param('id') id: string) {
    return this.aventuras.listarItensCatalogo(sessao.usuario.id, id);
  }

  @Post(':id/catalog')
  @Header('Cache-Control', 'no-store')
  criarItemCatalogo(@SessaoAtual() sessao: SessaoAtiva, @Param('id') id: string, @Body() dados: ItemCatalogoDto) {
    return this.aventuras.criarItemCatalogo(sessao.usuario.id, id, dados);
  }

  @Post(':id/catalog/defaults')
  @Header('Cache-Control', 'no-store')
  restaurarItensPadrao(@SessaoAtual() sessao: SessaoAtiva, @Param('id') id: string) {
    return this.aventuras.restaurarItensPadrao(sessao.usuario.id, id);
  }

  @Put(':id/catalog/:itemId')
  @Header('Cache-Control', 'no-store')
  atualizarItemCatalogo(
    @SessaoAtual() sessao: SessaoAtiva,
    @Param('id') id: string,
    @Param('itemId') itemId: string,
    @Body() dados: ItemCatalogoDto,
  ) {
    return this.aventuras.atualizarItemCatalogo(sessao.usuario.id, id, itemId, dados);
  }

  @Delete(':id/catalog/:itemId')
  @Header('Cache-Control', 'no-store')
  excluirItemCatalogo(
    @SessaoAtual() sessao: SessaoAtiva,
    @Param('id') id: string,
    @Param('itemId') itemId: string,
  ) {
    return this.aventuras.excluirItemCatalogo(sessao.usuario.id, id, itemId);
  }

  @Post(':id/images')
  @Header('Cache-Control', 'no-store')
  @UseInterceptors(FileInterceptor('file', {
    limits: { fileSize: LIMITE_IMAGEM_BYTES, files: 1 },
    fileFilter: (_requisicao, arquivo, retorno) => {
      if (MIMES_IMAGEM.includes(arquivo.mimetype as (typeof MIMES_IMAGEM)[number])) {
        retorno(null, true);
        return;
      }
      retorno(new BadRequestException('Formato não suportado. Use PNG, JPEG, WEBP ou GIF.'), false);
    },
  }))
  enviarImagem(
    @SessaoAtual() sessao: SessaoAtiva,
    @Param('id') id: string,
    @UploadedFile() arquivo?: Express.Multer.File,
  ) {
    return this.aventuras.enviarImagem(sessao.usuario.id, id, arquivo);
  }

  @Get(':id/items/:itemId/image')
  @Header('Cache-Control', 'private, max-age=300')
  async obterImagem(
    @SessaoAtual() sessao: SessaoAtiva,
    @Param('id') id: string,
    @Param('itemId') itemId: string,
  ) {
    const imagem = await this.aventuras.obterImagem(sessao.usuario.id, id, itemId);
    return new StreamableFile(imagem.dados, {
      type: imagem.tipo,
      length: imagem.dados.length,
    });
  }
}
