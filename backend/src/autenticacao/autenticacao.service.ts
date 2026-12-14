import { randomUUID } from 'node:crypto';
import { ConflictException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { isUUID } from 'class-validator';
import { and, desc, eq, gt, lte } from 'drizzle-orm';
import { jwtVerify, SignJWT } from 'jose';
import { ServicoBanco } from '../banco/banco.module.js';
import { sessoes, usuarios } from '../banco/esquema.js';
import { normalizarEmail, type CriarUsuarioDto, type LoginDto } from './credenciais.dto.js';
import type { SessaoAtiva } from './sessao.js';
import { gerarHashSenha, verificarSenha } from './senha.js';

const emissor = 'next-nest-boilerplate';
const destinatario = 'boilerplate-api';
/** Sessão (JWT + registro em `sessions` + cookie) válida por 15 dias. */
const validadeSegundos = 15 * 24 * 60 * 60;
const camposPublicosUsuario = {
  id: usuarios.id,
  name: usuarios.nome,
  email: usuarios.email,
  role: usuarios.perfil,
  isMaster: usuarios.mestre,
};

@Injectable()
export class ServicoAutenticacao {
  private readonly chave: Uint8Array;

  constructor(private readonly servicoBanco: ServicoBanco) {
    const segredo = process.env.JWT_SECRET ?? '';
    const chave = Buffer.from(segredo, 'base64url');
    if (chave.length !== 32 || chave.toString('base64url') !== segredo) {
      throw new Error('JWT_SECRET deve ser uma chave aleatória de 32 bytes em Base64URL. Consulte o README.');
    }
    this.chave = chave;
  }

  async entrar(dados: LoginDto) {
    const { banco } = this.servicoBanco;

    const buscarConta = () => banco.select({ ...camposPublicosUsuario, hashSenha: usuarios.hashSenha })
      .from(usuarios).where(eq(usuarios.email, dados.email)).limit(1);

    let [conta] = await buscarConta();
    if (!conta && await this.criarAdminInicialSeVazio(dados)) {
      [conta] = await buscarConta();
    }
    if (!conta) {
      throw new UnauthorizedException('E-mail ou senha inválidos.');
    }

    const senhaValida = await verificarSenha(dados.password, conta.hashSenha);
    if (!senhaValida) {
      throw new UnauthorizedException('E-mail ou senha inválidos.');
    }

    const idSessao = randomUUID();
    const emitidoEm = Math.floor(Date.now() / 1000);
    const expiraEm = emitidoEm + validadeSegundos;
    const tokenAcesso = await this.assinarToken(conta.id, idSessao, emitidoEm, expiraEm);

    await banco.transaction(async (transacao) => {
      await transacao.delete(sessoes).where(lte(sessoes.expiraEm, new Date(emitidoEm * 1000)));
      await transacao.insert(sessoes).values({ id: idSessao, usuarioId: conta.id, expiraEm: new Date(expiraEm * 1000) });
    });

    return { accessToken: tokenAcesso, expiresIn: validadeSegundos };
  }

  private assinarToken(usuarioId: string, sessaoId: string, emitidoEm: number, expiraEm: number) {
    return new SignJWT({})
      .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
      .setIssuer(emissor)
      .setAudience(destinatario)
      .setSubject(usuarioId)
      .setJti(sessaoId)
      .setIssuedAt(emitidoEm)
      .setExpirationTime(expiraEm)
      .sign(this.chave);
  }

  /**
   * Token curto para o handshake do Socket.IO. Permite autenticar o socket
   * quando o navegador abre a conexão em outro domínio e o cookie HttpOnly
   * não é enviado junto.
   */
  async emitirTokenSocket(sessao: SessaoAtiva) {
    const emitidoEm = Math.floor(Date.now() / 1000);
    const expiraEm = emitidoEm + 60;
    return {
      token: await this.assinarToken(sessao.usuario.id, sessao.id, emitidoEm, expiraEm),
      expiresIn: 60,
    };
  }

  /**
   * Autocorreção do primeiro administrador: se o banco ainda não tem nenhuma
   * conta, o login com ADMIN_EMAIL/ADMIN_PASSWORD do ambiente cria o admin na
   * hora. Isso cobre ambientes (Coolify, container recriado) em que o bootstrap
   * de inicialização não chegou a rodar, sem expor senha em log.
   */
  private async criarAdminInicialSeVazio(dados: LoginDto) {
    const emailAdmin = normalizarEmail(process.env.ADMIN_EMAIL ?? '');
    const senhaAdmin = process.env.ADMIN_PASSWORD ?? '';
    if (!emailAdmin || !senhaAdmin) return false;
    if (normalizarEmail(dados.email) !== emailAdmin) return false;

    const { banco } = this.servicoBanco;
    const [existente] = await banco.select({ id: usuarios.id }).from(usuarios).limit(1);
    if (existente) return false;

    if (dados.password !== senhaAdmin) {
      console.warn('[LOGIN] Banco sem usuários: a senha informada não confere com ADMIN_PASSWORD do ambiente.');
      return false;
    }

    const [criado] = await banco.insert(usuarios).values({
      nome: 'Administrador', email: emailAdmin, hashSenha: await gerarHashSenha(senhaAdmin), perfil: 'admin',
    }).onConflictDoNothing({ target: usuarios.email }).returning({ id: usuarios.id });
    if (criado) console.log('[LOGIN] Primeiro administrador criado a partir das credenciais do ambiente.');
    return Boolean(criado);
  }

  async obterSessao(token: string) {
    const { payload: dadosToken } = await jwtVerify(token, this.chave, {
      algorithms: ['HS256'], issuer: emissor, audience: destinatario, typ: 'JWT',
      requiredClaims: ['sub', 'jti', 'iat', 'exp'],
    }).catch(() => { throw new UnauthorizedException('Sessão inválida ou expirada.'); });

    const { sub: usuarioId, jti: sessaoId } = dadosToken;
    if (!usuarioId || !sessaoId || !isUUID(usuarioId, '4') || !isUUID(sessaoId, '4')) {
      throw new UnauthorizedException('Sessão inválida ou expirada.');
    }

    const sessao = await this.buscarSessaoAtiva(sessaoId, usuarioId);
    if (!sessao) throw new UnauthorizedException('Sessão inválida ou expirada.');
    return sessao;
  }

  async buscarSessaoAtiva(sessaoId: string, usuarioId: string) {
    const [sessao] = await this.servicoBanco.banco.select({
      id: sessoes.id,
      expiraEm: sessoes.expiraEm,
      usuario: camposPublicosUsuario,
    }).from(sessoes).innerJoin(usuarios, eq(sessoes.usuarioId, usuarios.id))
      .where(and(eq(sessoes.id, sessaoId), eq(usuarios.id, usuarioId), gt(sessoes.expiraEm, new Date())))
      .limit(1);
    return sessao;
  }

  async revogarSessao(id: string) {
    await this.servicoBanco.banco.delete(sessoes).where(eq(sessoes.id, id));
  }

  listarUsuarios() {
    return this.servicoBanco.banco.select({ ...camposPublicosUsuario, createdAt: usuarios.criadoEm }).from(usuarios)
      .orderBy(desc(usuarios.criadoEm), desc(usuarios.id));
  }

  async criarUsuario(dados: CriarUsuarioDto) {
    const hashSenha = await gerarHashSenha(dados.password);
    const [conta] = await this.servicoBanco.banco.insert(usuarios).values({
      nome: dados.name, email: dados.email, hashSenha, perfil: 'user',
    }).onConflictDoNothing({ target: usuarios.email }).returning(camposPublicosUsuario);
    if (!conta) throw new ConflictException('Já existe uma conta com este e-mail.');
    return conta;
  }

  async definirMestre(usuarioId: string, isMaster: boolean) {
    if (!isUUID(usuarioId)) throw new NotFoundException('Usuário não encontrado.');
    const [conta] = await this.servicoBanco.banco
      .update(usuarios)
      .set({ mestre: isMaster })
      .where(eq(usuarios.id, usuarioId))
      .returning(camposPublicosUsuario);
    if (!conta) throw new NotFoundException('Usuário não encontrado.');
    return conta;
  }

  async definirSenha(usuarioId: string, password: string) {
    if (!isUUID(usuarioId)) throw new NotFoundException('Usuário não encontrado.');
    const hashSenha = await gerarHashSenha(password);
    const [conta] = await this.servicoBanco.banco
      .update(usuarios)
      .set({ hashSenha })
      .where(eq(usuarios.id, usuarioId))
      .returning(camposPublicosUsuario);
    if (!conta) throw new NotFoundException('Usuário não encontrado.');
    return conta;
  }
}
