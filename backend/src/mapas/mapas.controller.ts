import { Body, Controller, Delete, Get, Header, Param, Patch, Post, Put } from '@nestjs/common';
import { SessaoAtual, type SessaoAtiva } from '../autenticacao/sessao.js';
import {
  AtualizarMapaPessoalDto,
  CriarMapaPessoalDto,
  CriarPastaMapaDto,
  FavoritarMapaDto,
  RenomearPastaMapaDto,
  SalvarMapaPessoalDto,
} from './mapas.dto.js';
import { ServicoMapas } from './mapas.service.js';

@Controller('maps')
export class ControladorMapas {
  constructor(private readonly mapas: ServicoMapas) {}

  @Get('folders')
  @Header('Cache-Control', 'no-store')
  listarPastas(@SessaoAtual() sessao: SessaoAtiva) {
    return this.mapas.listarPastas(sessao.usuario.id);
  }

  @Post('folders')
  @Header('Cache-Control', 'no-store')
  criarPasta(@SessaoAtual() sessao: SessaoAtiva, @Body() dados: CriarPastaMapaDto) {
    return this.mapas.criarPasta(sessao.usuario.id, dados);
  }

  @Patch('folders/:id')
  @Header('Cache-Control', 'no-store')
  renomearPasta(
    @SessaoAtual() sessao: SessaoAtiva,
    @Param('id') id: string,
    @Body() dados: RenomearPastaMapaDto,
  ) {
    return this.mapas.renomearPasta(sessao.usuario.id, id, dados);
  }

  @Delete('folders/:id')
  @Header('Cache-Control', 'no-store')
  excluirPasta(@SessaoAtual() sessao: SessaoAtiva, @Param('id') id: string) {
    return this.mapas.excluirPasta(sessao.usuario.id, id);
  }

  @Get()
  @Header('Cache-Control', 'no-store')
  listar(@SessaoAtual() sessao: SessaoAtiva) {
    return this.mapas.listar(sessao.usuario.id);
  }

  @Post()
  @Header('Cache-Control', 'no-store')
  criar(@SessaoAtual() sessao: SessaoAtiva, @Body() dados: CriarMapaPessoalDto) {
    return this.mapas.criar(sessao.usuario.id, dados);
  }

  @Get(':id')
  @Header('Cache-Control', 'no-store')
  obter(@SessaoAtual() sessao: SessaoAtiva, @Param('id') id: string) {
    return this.mapas.obter(sessao.usuario.id, id);
  }

  @Put(':id')
  @Header('Cache-Control', 'no-store')
  salvar(
    @SessaoAtual() sessao: SessaoAtiva,
    @Param('id') id: string,
    @Body() dados: SalvarMapaPessoalDto,
  ) {
    return this.mapas.salvar(sessao.usuario.id, id, dados);
  }

  @Patch(':id')
  @Header('Cache-Control', 'no-store')
  atualizar(
    @SessaoAtual() sessao: SessaoAtiva,
    @Param('id') id: string,
    @Body() dados: AtualizarMapaPessoalDto,
  ) {
    return this.mapas.atualizar(sessao.usuario.id, id, dados);
  }

  @Patch(':id/favorite')
  @Header('Cache-Control', 'no-store')
  favoritar(
    @SessaoAtual() sessao: SessaoAtiva,
    @Param('id') id: string,
    @Body() dados: FavoritarMapaDto,
  ) {
    return this.mapas.favoritar(sessao.usuario.id, id, dados);
  }

  @Delete(':id')
  @Header('Cache-Control', 'no-store')
  excluir(@SessaoAtual() sessao: SessaoAtiva, @Param('id') id: string) {
    return this.mapas.excluir(sessao.usuario.id, id);
  }
}
