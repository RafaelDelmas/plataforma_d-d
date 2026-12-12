import { Body, Controller, Delete, ForbiddenException, Get, Header, Param, Patch, Post, Put } from '@nestjs/common';
import { SessaoAtual, type SessaoAtiva } from '../autenticacao/sessao.js';
import {
  AtualizarMetadadosNpcDto,
  AtualizarNpcDto,
  CriarNpcDto,
  CriarRelacaoNpcDto,
  DuplicarNpcDto,
  VincularNpcDto,
} from './npcs.dto.js';
import { ServicoNpcs } from './npcs.service.js';

function exigirMestre(sessao: SessaoAtiva) {
  if (sessao.usuario.role !== 'admin' && !sessao.usuario.isMaster) {
    throw new ForbiddenException('Apenas mestres podem executar esta ação.');
  }
}

@Controller('npcs')
export class ControladorNpcs {
  constructor(private readonly npcs: ServicoNpcs) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  listar(@SessaoAtual() sessao: SessaoAtiva) {
    exigirMestre(sessao);
    return this.npcs.listar(sessao.usuario.id);
  }

  @Post()
  @Header('Cache-Control', 'no-store')
  criar(@SessaoAtual() sessao: SessaoAtiva, @Body() dados: CriarNpcDto) {
    exigirMestre(sessao);
    return this.npcs.criar(sessao.usuario.id, dados);
  }

  @Get(':id')
  @Header('Cache-Control', 'no-store')
  obter(@SessaoAtual() sessao: SessaoAtiva, @Param('id') id: string) {
    exigirMestre(sessao);
    return this.npcs.obter(sessao.usuario.id, id);
  }

  @Put(':id')
  @Header('Cache-Control', 'no-store')
  atualizar(@SessaoAtual() sessao: SessaoAtiva, @Param('id') id: string, @Body() dados: AtualizarNpcDto) {
    exigirMestre(sessao);
    return this.npcs.atualizar(sessao.usuario.id, id, dados);
  }

  @Patch(':id')
  @Header('Cache-Control', 'no-store')
  atualizarMetadados(
    @SessaoAtual() sessao: SessaoAtiva,
    @Param('id') id: string,
    @Body() dados: AtualizarMetadadosNpcDto,
  ) {
    exigirMestre(sessao);
    return this.npcs.atualizarMetadados(sessao.usuario.id, id, dados);
  }

  @Delete(':id')
  @Header('Cache-Control', 'no-store')
  excluir(@SessaoAtual() sessao: SessaoAtiva, @Param('id') id: string) {
    exigirMestre(sessao);
    return this.npcs.excluir(sessao.usuario.id, id);
  }

  @Post(':id/duplicate')
  @Header('Cache-Control', 'no-store')
  duplicar(@SessaoAtual() sessao: SessaoAtiva, @Param('id') id: string, @Body() dados: DuplicarNpcDto) {
    exigirMestre(sessao);
    return this.npcs.duplicar(sessao.usuario.id, id, dados);
  }

  @Post(':id/relations')
  @Header('Cache-Control', 'no-store')
  adicionarRelacao(
    @SessaoAtual() sessao: SessaoAtiva,
    @Param('id') id: string,
    @Body() dados: CriarRelacaoNpcDto,
  ) {
    exigirMestre(sessao);
    return this.npcs.adicionarRelacao(sessao.usuario.id, id, dados);
  }

  @Delete(':id/relations/:relationId')
  @Header('Cache-Control', 'no-store')
  excluirRelacao(
    @SessaoAtual() sessao: SessaoAtiva,
    @Param('id') id: string,
    @Param('relationId') relationId: string,
  ) {
    exigirMestre(sessao);
    return this.npcs.excluirRelacao(sessao.usuario.id, id, relationId);
  }
}

@Controller('adventures/:aventuraId/npcs')
export class ControladorNpcsAventura {
  constructor(private readonly npcs: ServicoNpcs) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  listar(@SessaoAtual() sessao: SessaoAtiva, @Param('aventuraId') aventuraId: string) {
    exigirMestre(sessao);
    return this.npcs.listarDaAventura(sessao.usuario.id, aventuraId);
  }

  @Post()
  @Header('Cache-Control', 'no-store')
  vincular(
    @SessaoAtual() sessao: SessaoAtiva,
    @Param('aventuraId') aventuraId: string,
    @Body() dados: VincularNpcDto,
  ) {
    exigirMestre(sessao);
    return this.npcs.vincular(sessao.usuario.id, aventuraId, dados.npcId);
  }

  @Delete(':npcId')
  @Header('Cache-Control', 'no-store')
  desvincular(
    @SessaoAtual() sessao: SessaoAtiva,
    @Param('aventuraId') aventuraId: string,
    @Param('npcId') npcId: string,
  ) {
    exigirMestre(sessao);
    return this.npcs.desvincular(sessao.usuario.id, aventuraId, npcId);
  }
}
