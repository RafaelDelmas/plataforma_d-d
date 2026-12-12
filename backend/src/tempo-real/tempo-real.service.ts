import { Injectable } from '@nestjs/common';
import { ServicoAutenticacao } from '../autenticacao/autenticacao.service.js';
import type { NamespaceTempoReal, VinculoSessao } from './tempo-real.tipos.js';

export function salaDoUsuario(usuarioId: string) {
  return `usuario:${usuarioId}`;
}

@Injectable()
export class ServicoTempoReal {
  private canal?: NamespaceTempoReal;

  constructor(private readonly autenticacao: ServicoAutenticacao) {}

  vincularCanal(canal: NamespaceTempoReal) {
    this.canal = canal;
  }

  async sessaoValida(sessao?: VinculoSessao) {
    if (!sessao || sessao.expiraEm <= Date.now()) return false;
    return Boolean(await this.autenticacao.buscarSessaoAtiva(sessao.sessaoId, sessao.usuarioId));
  }

  async publicarParaUsuario(usuarioId: string, evento: string, dados: unknown) {
    if (!this.canal) return 0;
    const conexoes = await this.canal.in(salaDoUsuario(usuarioId)).fetchSockets();
    const destinos = await Promise.all(conexoes.map(async (conexao) => {
      if (conexao.data.sessao?.usuarioId !== usuarioId || !await this.sessaoValida(conexao.data.sessao)) {
        conexao.disconnect();
        return 0;
      }
      conexao.emit(evento, dados);
      return 1;
    }));
    return destinos.reduce<number>((total, entregue) => total + entregue, 0);
  }
}
