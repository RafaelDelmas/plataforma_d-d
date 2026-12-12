import { Body, Controller, Delete, Get, Header, Param, Patch, Post, Put } from '@nestjs/common';
import { SessaoAtual, type SessaoAtiva } from '../autenticacao/sessao.js';
import {
  AtualizarMapaAventuraDto,
  CriarMapaAventuraDto,
  CriarPastaMapaAventuraDto,
  RenomearPastaMapaAventuraDto,
  SalvarMapaAventuraDto,
} from './mapas-aventura.dto.js';
import { ServicoMapasAventura } from './mapas-aventura.service.js';

@Controller('adventures')
export class ControladorMapasAventura {
  constructor(private readonly mapas: ServicoMapasAventura) {}

  @Get(':id/map-folders')
  @Header('Cache-Control', 'no-store')
  listarPastas(@SessaoAtual() sessao: SessaoAtiva, @Param('id') aventuraId: string) {
    return this.mapas.listarPastas(sessao.usuario.id, aventuraId);
  }

  @Post(':id/map-folders')
  @Header('Cache-Control', 'no-store')
  criarPasta(
    @SessaoAtual() sessao: SessaoAtiva,
    @Param('id') aventuraId: string,
    @Body() dados: CriarPastaMapaAventuraDto,
  ) {
    return this.mapas.criarPasta(sessao.usuario.id, aventuraId, dados);
  }

  @Patch(':id/map-folders/:folderId')
  @Header('Cache-Control', 'no-store')
  renomearPasta(
    @SessaoAtual() sessao: SessaoAtiva,
    @Param('id') aventuraId: string,
    @Param('folderId') pastaId: string,
    @Body() dados: RenomearPastaMapaAventuraDto,
  ) {
    return this.mapas.renomearPasta(sessao.usuario.id, aventuraId, pastaId, dados);
  }

  @Delete(':id/map-folders/:folderId')
  @Header('Cache-Control', 'no-store')
  excluirPasta(
    @SessaoAtual() sessao: SessaoAtiva,
    @Param('id') aventuraId: string,
    @Param('folderId') pastaId: string,
  ) {
    return this.mapas.excluirPasta(sessao.usuario.id, aventuraId, pastaId);
  }

  @Get(':id/maps')
  @Header('Cache-Control', 'no-store')
  listarMapas(@SessaoAtual() sessao: SessaoAtiva, @Param('id') aventuraId: string) {
    return this.mapas.listarMapas(sessao.usuario.id, aventuraId);
  }

  @Post(':id/maps')
  @Header('Cache-Control', 'no-store')
  criarMapa(
    @SessaoAtual() sessao: SessaoAtiva,
    @Param('id') aventuraId: string,
    @Body() dados: CriarMapaAventuraDto,
  ) {
    return this.mapas.criarMapa(sessao.usuario.id, aventuraId, dados);
  }

  @Get(':id/maps/:mapaId')
  @Header('Cache-Control', 'no-store')
  obterMapa(
    @SessaoAtual() sessao: SessaoAtiva,
    @Param('id') aventuraId: string,
    @Param('mapaId') mapaId: string,
  ) {
    return this.mapas.obterMapa(sessao.usuario.id, aventuraId, mapaId);
  }

  @Put(':id/maps/:mapaId')
  @Header('Cache-Control', 'no-store')
  salvarMapa(
    @SessaoAtual() sessao: SessaoAtiva,
    @Param('id') aventuraId: string,
    @Param('mapaId') mapaId: string,
    @Body() dados: SalvarMapaAventuraDto,
  ) {
    return this.mapas.salvarMapa(sessao.usuario.id, aventuraId, mapaId, dados);
  }

  @Patch(':id/maps/:mapaId')
  @Header('Cache-Control', 'no-store')
  atualizarMapa(
    @SessaoAtual() sessao: SessaoAtiva,
    @Param('id') aventuraId: string,
    @Param('mapaId') mapaId: string,
    @Body() dados: AtualizarMapaAventuraDto,
  ) {
    return this.mapas.atualizarMapa(sessao.usuario.id, aventuraId, mapaId, dados);
  }

  @Delete(':id/maps/:mapaId')
  @Header('Cache-Control', 'no-store')
  excluirMapa(
    @SessaoAtual() sessao: SessaoAtiva,
    @Param('id') aventuraId: string,
    @Param('mapaId') mapaId: string,
  ) {
    return this.mapas.excluirMapa(sessao.usuario.id, aventuraId, mapaId);
  }
}
