import { Body, Controller, Delete, Get, Header, Param, Post, Put } from '@nestjs/common';
import { SomenteAdmin } from '../autenticacao/sessao.js';
import { CriarCriaturaDto } from './bestiario.dto.js';
import { ServicoBestiario } from './bestiario.service.js';

@Controller('bestiary')
export class ControladorBestiario {
  constructor(private readonly bestiario: ServicoBestiario) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  listar() {
    return this.bestiario.listar();
  }

  @Post()
  @Header('Cache-Control', 'no-store')
  @SomenteAdmin()
  criar(@Body() dados: CriarCriaturaDto) {
    return this.bestiario.criar(dados);
  }

  @Put(':id')
  @Header('Cache-Control', 'no-store')
  @SomenteAdmin()
  atualizar(@Param('id') id: string, @Body() dados: CriarCriaturaDto) {
    return this.bestiario.atualizar(id, dados);
  }

  @Delete(':id')
  @Header('Cache-Control', 'no-store')
  @SomenteAdmin()
  excluir(@Param('id') id: string) {
    return this.bestiario.excluir(id);
  }
}
