import { Body, Controller, Get, Header, HttpCode, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import { ServicoAutenticacao } from './autenticacao.service.js';
import { CriarUsuarioDto, DefinirMestreDto, DefinirSenhaDto, LoginDto } from './credenciais.dto.js';
import { RotaPublica, SessaoAtual, SomenteAdmin, type SessaoAtiva } from './sessao.js';

@Controller('auth')
export class ControladorAutenticacao {
  constructor(private readonly autenticacao: ServicoAutenticacao) {}

  @RotaPublica()
  @UseGuards(ThrottlerGuard)
  @Post('login')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  entrar(@Body() dados: LoginDto) {
    return this.autenticacao.entrar(dados);
  }

  @Get('me')
  @Header('Cache-Control', 'no-store')
  minhaConta(@SessaoAtual() sessao: SessaoAtiva) {
    return sessao.usuario;
  }

  @Post('logout')
  @HttpCode(204)
  async sair(@SessaoAtual() sessao: SessaoAtiva) {
    await this.autenticacao.revogarSessao(sessao.id);
  }

  @Post('socket-token')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  tokenSocket(@SessaoAtual() sessao: SessaoAtiva) {
    return this.autenticacao.emitirTokenSocket(sessao);
  }
}

@SomenteAdmin()
@Controller('admin/users')
export class ControladorUsuariosAdmin {
  constructor(private readonly autenticacao: ServicoAutenticacao) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  listar() {
    return this.autenticacao.listarUsuarios();
  }

  @Post()
  @Header('Cache-Control', 'no-store')
  criar(@Body() dados: CriarUsuarioDto) {
    return this.autenticacao.criarUsuario(dados);
  }

  @Patch(':id/master')
  @Header('Cache-Control', 'no-store')
  definirMestre(@Param('id') id: string, @Body() dados: DefinirMestreDto) {
    return this.autenticacao.definirMestre(id, dados.isMaster);
  }

  @Patch(':id/password')
  @Header('Cache-Control', 'no-store')
  definirSenha(@Param('id') id: string, @Body() dados: DefinirSenhaDto) {
    return this.autenticacao.definirSenha(id, dados.password);
  }
}
