import { randomUUID } from 'node:crypto';
import { ConflictException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { isUUID } from 'class-validator';
import { and, desc, eq, gt, lte } from 'drizzle-orm';
import { jwtVerify, SignJWT } from 'jose';
import { ServicoBanco } from '../banco/banco.module.js';
import { sessoes, usuarios } from '../banco/esquema.js';
import type { CriarUsuarioDto, LoginDto } from './credenciais.dto.js';
import { gerarHashSenha, verificarSenha } from './senha.js';

const emissor = 'next-nest-boilerplate';
const destinatario = 'boilerplate-api';
const validadeSegundos = 60 * 60;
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
    console.log('[LOGIN] Tentativa de login para email:', dados.email);
    console.log('[LOGIN] ADMIN_EMAIL env:', process.env.ADMIN_EMAIL ?? '<não definido>');
    console.log('[LOGIN] ADMIN_PASSWORD valor real:', process.env.ADMIN_PASSWORD ?? '<não definido>');

    const listaUsuarios = await banco.select({ id: usuarios.id, email: usuarios.email, role: usuarios.perfil })
      .from(usuarios).limit(5);
    console.log('[LOGIN] Usuários existentes (máx 5):', JSON.stringify(listaUsuarios ?? 'null/undefined'));
    console.log('[LOGIN] Tipo da lista:', typeof listaUsuarios, 'é array:', Array.isArray(listaUsuarios));

    const [conta] = await banco.select({ ...camposPublicosUsuario, hashSenha: usuarios.hashSenha })
      .from(usuarios).where(eq(usuarios.email, dados.email)).limit(1);
    if (!conta) {
      console.log('[LOGIN] Usuário não encontrado para email:', dados.email);
      throw new UnauthorizedException('E-mail ou senha inválidos.');
    }
    console.log('[LOGIN] Usuário encontrado:', conta.email, 'perfil:', conta.role, 'mestre:', conta.isMaster);
    const senhaValida = await verificarSenha(dados.password, conta.hashSenha);
    console.log('[LOGIN] Senha válida:', senhaValida);
    if (!senhaValida) {
      console.log('[LOGIN] Senha inválida para email:', dados.email);
      throw new UnauthorizedException('E-mail ou senha inválidos.');
    }

    const idSessao = randomUUID();
    const emitidoEm = Math.floor(Date.now() / 1000);
    const expiraEm = emitidoEm + validadeSegundos;
    const tokenAcesso = await new SignJWT({})
      .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
      .setIssuer(emissor)
      .setAudience(destinatario)
      .setSubject(conta.id)
      .setJti(idSessao)
      .setIssuedAt(emitidoEm)
      .setExpirationTime(expiraEm)
      .sign(this.chave);

    await banco.transaction(async (transacao) => {
      await transacao.delete(sessoes).where(lte(sessoes.expiraEm, new Date(emitidoEm * 1000)));
      await transacao.insert(sessoes).values({ id: idSessao, usuarioId: conta.id, expiraEm: new Date(expiraEm * 1000) });
    });

    return { accessToken: tokenAcesso, expiresIn: validadeSegundos };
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
}
