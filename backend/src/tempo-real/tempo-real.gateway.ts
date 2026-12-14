import type { IncomingMessage } from 'node:http';
import { SubscribeMessage, WebSocketGateway, type GatewayMetadata, type OnGatewayConnection, type OnGatewayInit } from '@nestjs/websockets';
import { ServicoAutenticacao } from '../autenticacao/autenticacao.service.js';
import { canalTempoReal, nomeCookieSessao, origemPermitida } from './tempo-real.config.js';
import { AutenticarTempoReal } from './tempo-real.guard.js';
import { salaDoUsuario, ServicoTempoReal } from './tempo-real.service.js';
import type { ConexaoTempoReal, NamespaceTempoReal } from './tempo-real.tipos.js';

function lerToken(conexao: ConexaoTempoReal) {
  const token = conexao.handshake.auth?.token;
  if (typeof token === 'string' && /^\S{1,2048}$/.test(token)) return token;

  const cabecalhos = conexao.handshake.headers;
  const [, tokenBearer] = cabecalhos.authorization?.match(/^Bearer (\S{1,2048})$/i) ?? [];
  if (tokenBearer) return tokenBearer;

  const origem = cabecalhos.origin;
  const host = (cabecalhos['x-forwarded-host'] as string | undefined) ?? cabecalhos.host;
  const origemVerificada = origemPermitida(origem, host);
  if (!origemVerificada) return undefined;

  const prefixo = `${nomeCookieSessao}=`;
  const cookie = cabecalhos.cookie?.split(';').map((item) => item.trim())
    .find((item) => item.startsWith(prefixo));
  const tokenCookie = cookie?.slice(prefixo.length);
  return tokenCookie && /^\S{1,2048}$/.test(tokenCookie) ? tokenCookie : undefined;
}

@AutenticarTempoReal()
@WebSocketGateway<GatewayMetadata>({
  namespace: canalTempoReal,
  path: '/socket.io',
  serveClient: false,
  cors: { origin: true, credentials: true },
  allowRequest: (requisicao: IncomingMessage, concluir) => {
    const host = (requisicao.headers['x-forwarded-host'] as string | undefined) ?? requisicao.headers.host;
    concluir(null, origemPermitida(requisicao.headers.origin, host));
  },
})
export class GatewayTempoReal implements OnGatewayInit<NamespaceTempoReal>, OnGatewayConnection<ConexaoTempoReal> {
  constructor(
    private readonly autenticacao: ServicoAutenticacao,
    private readonly tempoReal: ServicoTempoReal,
  ) {}

  afterInit(canal: NamespaceTempoReal) {
    canal.use((conexao, concluir) => {
      void this.autenticarConexao(conexao).then(
        () => concluir(),
        () => concluir(new Error('Sessão inválida ou expirada.')),
      );
    });
    this.tempoReal.vincularCanal(canal);
  }

  handleConnection(conexao: ConexaoTempoReal) {
    const sessao = conexao.data.sessao;
    if (!sessao) {
      conexao.disconnect();
      return;
    }
    void Promise.resolve(conexao.join(salaDoUsuario(sessao.usuarioId))).catch(() => conexao.disconnect());
    const temporizador = setTimeout(() => conexao.disconnect(), Math.max(0, sessao.expiraEm - Date.now()));
    temporizador.unref();
    conexao.once('disconnect', () => clearTimeout(temporizador));
  }

  @SubscribeMessage('tempo-real:ping')
  responderPing() {
    return { resposta: 'pong', horario: new Date().toISOString() };
  }

  private async autenticarConexao(conexao: ConexaoTempoReal) {
    const token = lerToken(conexao);
    if (!token) throw new Error('Autenticação necessária.');

    const sessao = await this.autenticacao.obterSessao(token);
    conexao.data.sessao = {
      sessaoId: sessao.id,
      usuarioId: sessao.usuario.id,
      expiraEm: sessao.expiraEm.getTime(),
    };
  }
}
