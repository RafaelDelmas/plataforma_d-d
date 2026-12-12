import { ForbiddenException, Injectable, UnauthorizedException, type CanActivate, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ServicoAutenticacao } from './autenticacao.service.js';
import { ROTA_ADMIN, ROTA_PUBLICA, VALIDACAO_SESSAO_SOCKET, type RequisicaoAutenticada } from './sessao.js';

@Injectable()
export class GuardaSessao implements CanActivate {
  constructor(private readonly refletor: Reflector, private readonly autenticacao: ServicoAutenticacao) {}

  async canActivate(contexto: ExecutionContext) {
    const alvos = [contexto.getHandler(), contexto.getClass()];
    // O Nest aplica APP_GUARD também a handlers WebSocket. O gateway usa sua própria guarda.
    if (contexto.getType() === 'ws') {
      return this.refletor.getAllAndOverride<boolean>(VALIDACAO_SESSAO_SOCKET, alvos) === true;
    }
    if (this.refletor.getAllAndOverride<boolean>(ROTA_PUBLICA, alvos)) return true;

    const requisicao = contexto.switchToHttp().getRequest<RequisicaoAutenticada>();
    const [, token] = requisicao.headers.authorization?.match(/^Bearer (\S{1,2048})$/i) ?? [];
    if (!token) throw new UnauthorizedException('Autenticação necessária.');
    const sessao = await this.autenticacao.obterSessao(token);

    if (this.refletor.getAllAndOverride<boolean>(ROTA_ADMIN, alvos) && sessao.usuario.role !== 'admin') {
      throw new ForbiddenException('Acesso exclusivo para administradores.');
    }

    requisicao.sessao = sessao;
    return true;
  }
}
