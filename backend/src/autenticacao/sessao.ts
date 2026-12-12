import { createParamDecorator, SetMetadata, type ExecutionContext } from '@nestjs/common';

export const ROTA_PUBLICA = Symbol('rota_publica');
export const ROTA_ADMIN = Symbol('rota_admin');
export const VALIDACAO_SESSAO_SOCKET = Symbol('validacao_sessao_socket');
export const RotaPublica = () => SetMetadata(ROTA_PUBLICA, true);
export const SomenteAdmin = () => SetMetadata(ROTA_ADMIN, true);

export type UsuarioSessao = {
  id: string;
  name: string;
  email: string;
  role: 'admin' | 'user';
  isMaster: boolean;
};

export type SessaoAtiva = { id: string; usuario: UsuarioSessao };

export type RequisicaoAutenticada = {
  headers: { authorization?: string };
  sessao?: SessaoAtiva;
};

export const SessaoAtual = createParamDecorator((_dados: unknown, contexto: ExecutionContext) =>
  contexto.switchToHttp().getRequest<RequisicaoAutenticada>().sessao,
);
