import { BadRequestException, Body, Controller, Delete, ForbiddenException, Get, Header, Param, Patch, Post, Put } from '@nestjs/common';
import { SessaoAtual, type SessaoAtiva } from '../autenticacao/sessao.js';
import {
  AtualizarAnotacoesDto,
  AtualizarFichaDto,
  AtualizarInventarioDto,
  AtualizarVidaDto,
  CriarPericiaDto,
  MoedasDto,
  UsosPoderDto,
} from './fichas.dto.js';
import { ServicoFichas } from './fichas.service.js';

function exigirMestre(sessao: SessaoAtiva) {
  if (sessao.usuario.role !== 'admin' && !sessao.usuario.isMaster) {
    throw new ForbiddenException('Apenas mestres podem executar esta ação.');
  }
}

@Controller('sheets')
export class ControladorFichas {
  constructor(private readonly fichas: ServicoFichas) {}

  @Get('me')
  @Header('Cache-Control', 'no-store')
  obterMinha(@SessaoAtual() sessao: SessaoAtiva) {
    return this.fichas.obterPropria(sessao.usuario.id, sessao.usuario.role === 'admin');
  }

  @Put('me')
  @Header('Cache-Control', 'no-store')
  salvarMinha(@SessaoAtual() sessao: SessaoAtiva, @Body() dados: AtualizarFichaDto) {
    return this.fichas.salvarPropria(sessao.usuario.id, dados.content, sessao.usuario.role === 'admin');
  }

  @Put('me/notes')
  @Header('Cache-Control', 'no-store')
  salvarMinhasAnotacoes(@SessaoAtual() sessao: SessaoAtiva, @Body() dados: AtualizarAnotacoesDto) {
    return this.fichas.salvarAnotacoes(sessao.usuario.id, dados.notes);
  }

  @Put('me/hp')
  @Header('Cache-Control', 'no-store')
  salvarMinhaVida(@SessaoAtual() sessao: SessaoAtiva, @Body() dados: AtualizarVidaDto) {
    return this.fichas.atualizarVidaPropria(sessao.usuario.id, dados.current);
  }

  @Put('me/inventory')
  @Header('Cache-Control', 'no-store')
  salvarMeuInventario(@SessaoAtual() sessao: SessaoAtiva, @Body() dados: AtualizarInventarioDto) {
    return this.fichas.salvarInventarioProprio(sessao.usuario.id, dados.inventory);
  }

  @Put('me/coins')
  @Header('Cache-Control', 'no-store')
  salvarMinhasMoedas(@SessaoAtual() sessao: SessaoAtiva, @Body() dados: MoedasDto) {
    return this.fichas.salvarMoedasPropria(sessao.usuario.id, dados);
  }

  @Patch('me/powers/:indice/uses')
  @Header('Cache-Control', 'no-store')
  usarPoder(
    @SessaoAtual() sessao: SessaoAtiva,
    @Param('indice') indice: string,
    @Body() dados: UsosPoderDto,
  ) {
    const numero = Number.parseInt(indice, 10);
    if (!Number.isInteger(numero) || String(numero) !== indice) {
      throw new BadRequestException('Índice de magia/poder inválido.');
    }
    return this.fichas.ajustarUsoPoder(sessao.usuario.id, numero, dados.delta);
  }

  @Get('skills')
  @Header('Cache-Control', 'no-store')
  listarPericias() {
    return this.fichas.listarPericias();
  }

  @Post('skills')
  @Header('Cache-Control', 'no-store')
  criarPericia(@SessaoAtual() sessao: SessaoAtiva, @Body() dados: CriarPericiaDto) {
    exigirMestre(sessao);
    return this.fichas.criarPericia(dados);
  }

  @Delete('skills/:id')
  @Header('Cache-Control', 'no-store')
  excluirPericia(@SessaoAtual() sessao: SessaoAtiva, @Param('id') id: string) {
    exigirMestre(sessao);
    return this.fichas.excluirPericia(id);
  }
}

@Controller('admin/sheets')
export class ControladorFichasAdmin {
  constructor(private readonly fichas: ServicoFichas) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  listar(@SessaoAtual() sessao: SessaoAtiva) {
    exigirMestre(sessao);
    return this.fichas.listar();
  }

  @Get(':usuarioId')
  @Header('Cache-Control', 'no-store')
  obter(@SessaoAtual() sessao: SessaoAtiva, @Param('usuarioId') usuarioId: string) {
    exigirMestre(sessao);
    return this.fichas.obterDeUsuario(usuarioId, sessao.usuario.role === 'admin');
  }

  @Put(':usuarioId')
  @Header('Cache-Control', 'no-store')
  salvar(
    @SessaoAtual() sessao: SessaoAtiva,
    @Param('usuarioId') usuarioId: string,
    @Body() dados: AtualizarFichaDto,
  ) {
    exigirMestre(sessao);
    return this.fichas.salvarDeUsuario(usuarioId, dados.content, sessao.usuario.role === 'admin');
  }

  @Put(':usuarioId/hp')
  @Header('Cache-Control', 'no-store')
  salvarVida(
    @SessaoAtual() sessao: SessaoAtiva,
    @Param('usuarioId') usuarioId: string,
    @Body() dados: AtualizarVidaDto,
  ) {
    exigirMestre(sessao);
    return this.fichas.atualizarVidaDeUsuario(
      usuarioId,
      dados.current,
      sessao.usuario.id,
      sessao.usuario.role === 'admin',
    );
  }

  @Put(':usuarioId/inventory')
  @Header('Cache-Control', 'no-store')
  salvarInventario(
    @SessaoAtual() sessao: SessaoAtiva,
    @Param('usuarioId') usuarioId: string,
    @Body() dados: AtualizarInventarioDto,
  ) {
    exigirMestre(sessao);
    return this.fichas.salvarInventarioDeUsuario(
      usuarioId,
      dados.inventory,
      sessao.usuario.id,
      sessao.usuario.role === 'admin',
    );
  }

  @Post(':usuarioId/approve')
  @Header('Cache-Control', 'no-store')
  aprovar(@SessaoAtual() sessao: SessaoAtiva, @Param('usuarioId') usuarioId: string) {
    exigirMestre(sessao);
    return this.fichas.aprovar(usuarioId);
  }

  @Post(':usuarioId/reject')
  @Header('Cache-Control', 'no-store')
  rejeitar(@SessaoAtual() sessao: SessaoAtiva, @Param('usuarioId') usuarioId: string) {
    exigirMestre(sessao);
    return this.fichas.rejeitar(usuarioId);
  }
}
