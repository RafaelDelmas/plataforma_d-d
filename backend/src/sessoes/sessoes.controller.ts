import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Header,
  Param,
  Post,
  Put,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { SessaoAtual, type SessaoAtiva } from '../autenticacao/sessao.js';
import {
  AtualizarAventuraSessaoDto,
  CondicaoDto,
  ConcederXpDto,
  ConvidarDto,
  CriarSessaoDto,
  CronometroDto,
  ImagemSessaoDto,
  MensagemDto,
  NotasMesaDto,
  ProjetarImagemDto,
  RolagemDto,
  SalvarBatalhaDto,
  SalvarCombateDto,
  SalvarIniciativaDto,
} from './sessoes.dto.js';
import { ServicoSessoes } from './sessoes.service.js';

const LIMITE_IMAGEM_SESSAO_BYTES = 6 * 1024 * 1024;

function exigirMestre(sessao: SessaoAtiva) {
  if (sessao.usuario.role !== 'admin' && !sessao.usuario.isMaster) {
    throw new ForbiddenException('Apenas mestres podem executar esta ação.');
  }
}

@Controller('sessions')
export class ControladorSessoes {
  constructor(private readonly sessoes: ServicoSessoes) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  listar(@SessaoAtual() sessao: SessaoAtiva) {
    return this.sessoes.listar(sessao.usuario.id);
  }

  @Post()
  @Header('Cache-Control', 'no-store')
  criar(@SessaoAtual() sessao: SessaoAtiva, @Body() dados: CriarSessaoDto) {
    exigirMestre(sessao);
    return this.sessoes.criar(sessao.usuario.id, dados);
  }

  @Get(':id')
  @Header('Cache-Control', 'no-store')
  obter(@SessaoAtual() sessao: SessaoAtiva, @Param('id') id: string) {
    return this.sessoes.obter(sessao.usuario.id, id);
  }

  @Post(':id/start')
  @Header('Cache-Control', 'no-store')
  iniciar(@SessaoAtual() sessao: SessaoAtiva, @Param('id') id: string) {
    return this.sessoes.iniciar(sessao.usuario.id, id);
  }

  @Post(':id/finish')
  @Header('Cache-Control', 'no-store')
  encerrar(@SessaoAtual() sessao: SessaoAtiva, @Param('id') id: string) {
    return this.sessoes.encerrar(sessao.usuario.id, id);
  }

  @Delete(':id')
  @Header('Cache-Control', 'no-store')
  excluir(@SessaoAtual() sessao: SessaoAtiva, @Param('id') id: string) {
    return this.sessoes.excluir(sessao.usuario.id, id);
  }

  @Post(':id/rest')
  @Header('Cache-Control', 'no-store')
  descanso(@SessaoAtual() sessao: SessaoAtiva, @Param('id') id: string) {
    return this.sessoes.realizarDescanso(sessao.usuario.id, id);
  }

  @Post(':id/conditions')
  @Header('Cache-Control', 'no-store')
  criarCondicao(@SessaoAtual() sessao: SessaoAtiva, @Param('id') id: string, @Body() dados: CondicaoDto) {
    return this.sessoes.criarCondicao(sessao.usuario.id, id, dados);
  }

  @Delete(':id/conditions/:condicaoId')
  @Header('Cache-Control', 'no-store')
  removerCondicao(
    @SessaoAtual() sessao: SessaoAtiva,
    @Param('id') id: string,
    @Param('condicaoId') condicaoId: string,
  ) {
    return this.sessoes.removerCondicao(sessao.usuario.id, id, condicaoId);
  }

  @Put(':id/initiative')
  @Header('Cache-Control', 'no-store')
  salvarIniciativa(@SessaoAtual() sessao: SessaoAtiva, @Param('id') id: string, @Body() dados: SalvarIniciativaDto) {
    return this.sessoes.salvarIniciativa(sessao.usuario.id, id, dados);
  }

  @Post(':id/initiative/next')
  @Header('Cache-Control', 'no-store')
  avancarIniciativa(@SessaoAtual() sessao: SessaoAtiva, @Param('id') id: string) {
    return this.sessoes.avancarIniciativa(sessao.usuario.id, id);
  }

  @Delete(':id/initiative')
  @Header('Cache-Control', 'no-store')
  limparIniciativa(@SessaoAtual() sessao: SessaoAtiva, @Param('id') id: string) {
    return this.sessoes.limparIniciativa(sessao.usuario.id, id);
  }

  @Post(':id/rolls')
  @Header('Cache-Control', 'no-store')
  rolar(@SessaoAtual() sessao: SessaoAtiva, @Param('id') id: string, @Body() dados: RolagemDto) {
    return this.sessoes.rolar(sessao.usuario.id, id, dados);
  }

  @Put(':id/notes')
  @Header('Cache-Control', 'no-store')
  salvarNotas(@SessaoAtual() sessao: SessaoAtiva, @Param('id') id: string, @Body() dados: NotasMesaDto) {
    return this.sessoes.salvarNotasMesa(sessao.usuario.id, id, dados);
  }

  @Post(':id/xp')
  @Header('Cache-Control', 'no-store')
  concederXp(@SessaoAtual() sessao: SessaoAtiva, @Param('id') id: string, @Body() dados: ConcederXpDto) {
    return this.sessoes.concederXp(sessao.usuario.id, id, dados);
  }

  @Delete(':id/xp')
  @Header('Cache-Control', 'no-store')
  limparXp(@SessaoAtual() sessao: SessaoAtiva, @Param('id') id: string) {
    return this.sessoes.limparXp(sessao.usuario.id, id);
  }

  @Post(':id/messages')
  @Header('Cache-Control', 'no-store')
  enviarMensagem(@SessaoAtual() sessao: SessaoAtiva, @Param('id') id: string, @Body() dados: MensagemDto) {
    return this.sessoes.enviarMensagem(sessao.usuario.id, id, dados);
  }

  @Put(':id/combat-map')
  @Header('Cache-Control', 'no-store')
  salvarCombate(@SessaoAtual() sessao: SessaoAtiva, @Param('id') id: string, @Body() dados: SalvarCombateDto) {
    return this.sessoes.salvarCombate(sessao.usuario.id, id, dados);
  }

  @Put(':id/battle')
  @Header('Cache-Control', 'no-store')
  salvarBatalha(@SessaoAtual() sessao: SessaoAtiva, @Param('id') id: string, @Body() dados: SalvarBatalhaDto) {
    return this.sessoes.salvarBatalha(sessao.usuario.id, id, dados);
  }

  @Put(':id/timer')
  @Header('Cache-Control', 'no-store')
  controlarCronometro(@SessaoAtual() sessao: SessaoAtiva, @Param('id') id: string, @Body() dados: CronometroDto) {
    return this.sessoes.controlarCronometro(sessao.usuario.id, id, dados);
  }

  @Get(':id/images')
  @Header('Cache-Control', 'no-store')
  listarImagens(@SessaoAtual() sessao: SessaoAtiva, @Param('id') id: string) {
    return this.sessoes.listarImagens(sessao.usuario.id, id);
  }

  @Post(':id/images')
  @Header('Cache-Control', 'no-store')
  @UseInterceptors(FileInterceptor('file', {
    limits: { fileSize: LIMITE_IMAGEM_SESSAO_BYTES, files: 1 },
  }))
  adicionarImagem(
    @SessaoAtual() sessao: SessaoAtiva,
    @Param('id') id: string,
    @Body() dados: ImagemSessaoDto,
    @UploadedFile() arquivo?: Express.Multer.File,
  ) {
    return this.sessoes.adicionarImagem(sessao.usuario.id, id, dados, arquivo);
  }

  @Get(':id/images/:imagemId/image')
  @Header('Cache-Control', 'private, max-age=3600')
  async obterImagem(
    @SessaoAtual() sessao: SessaoAtiva,
    @Param('id') id: string,
    @Param('imagemId') imagemId: string,
  ) {
    const imagem = await this.sessoes.obterArquivoImagem(sessao.usuario.id, id, imagemId);
    return new StreamableFile(imagem.dados, {
      type: imagem.tipo,
      length: imagem.dados.length,
    });
  }

  @Delete(':id/images/:imagemId')
  @Header('Cache-Control', 'no-store')
  excluirImagem(
    @SessaoAtual() sessao: SessaoAtiva,
    @Param('id') id: string,
    @Param('imagemId') imagemId: string,
  ) {
    return this.sessoes.excluirImagem(sessao.usuario.id, id, imagemId);
  }

  @Put(':id/projection')
  @Header('Cache-Control', 'no-store')
  projetarImagem(
    @SessaoAtual() sessao: SessaoAtiva,
    @Param('id') id: string,
    @Body() dados: ProjetarImagemDto,
  ) {
    return this.sessoes.projetarImagem(sessao.usuario.id, id, dados);
  }

  @Put(':id/adventure')
  @Header('Cache-Control', 'no-store')
  atualizarAventura(
    @SessaoAtual() sessao: SessaoAtiva,
    @Param('id') id: string,
    @Body() dados: AtualizarAventuraSessaoDto,
  ) {
    return this.sessoes.atualizarAventura(sessao.usuario.id, id, dados);
  }

  @Post(':id/invites')
  @Header('Cache-Control', 'no-store')
  convidar(@SessaoAtual() sessao: SessaoAtiva, @Param('id') id: string, @Body() dados: ConvidarDto) {
    return this.sessoes.convidar(sessao.usuario.id, id, dados);
  }
}

@Controller('invites')
export class ControladorConvites {
  constructor(private readonly sessoes: ServicoSessoes) {}

  @Get('me')
  @Header('Cache-Control', 'no-store')
  me(@SessaoAtual() sessao: SessaoAtiva) {
    return this.sessoes.listarConvitesPendentes(sessao.usuario.id);
  }

  @Post(':id/accept')
  @Header('Cache-Control', 'no-store')
  aceitar(@SessaoAtual() sessao: SessaoAtiva, @Param('id') id: string) {
    return this.sessoes.responder(sessao.usuario.id, id, true);
  }

  @Post(':id/decline')
  @Header('Cache-Control', 'no-store')
  recusar(@SessaoAtual() sessao: SessaoAtiva, @Param('id') id: string) {
    return this.sessoes.responder(sessao.usuario.id, id, false);
  }
}

@Controller('users')
export class ControladorUsuariosSessoes {
  constructor(private readonly sessoes: ServicoSessoes) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  listar(@SessaoAtual() sessao: SessaoAtiva) {
    exigirMestre(sessao);
    return this.sessoes.listarUsuarios();
  }
}
