import { applyDecorators, Injectable, SetMetadata, UseGuards, type CanActivate, type ExecutionContext } from '@nestjs/common';
import { WsException } from '@nestjs/websockets';
import { VALIDACAO_SESSAO_SOCKET } from '../autenticacao/sessao.js';
import { ServicoTempoReal } from './tempo-real.service.js';
import type { ConexaoTempoReal } from './tempo-real.tipos.js';

@Injectable()
export class GuardaTempoReal implements CanActivate {
  constructor(private readonly tempoReal: ServicoTempoReal) {}

  async canActivate(contexto: ExecutionContext) {
    const conexao = contexto.switchToWs().getClient<ConexaoTempoReal>();
    if (await this.tempoReal.sessaoValida(conexao.data.sessao)) return true;
    conexao.disconnect();
    throw new WsException('Sessão inválida ou expirada.');
  }
}

export const AutenticarTempoReal = () => applyDecorators(
  SetMetadata(VALIDACAO_SESSAO_SOCKET, true),
  UseGuards(GuardaTempoReal),
);
