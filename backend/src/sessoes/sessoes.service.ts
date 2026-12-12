import { ConflictException, ForbiddenException, Injectable, NotFoundException, Optional } from '@nestjs/common';
import { randomInt } from 'node:crypto';
import { isUUID } from 'class-validator';
import { and, desc, eq, inArray } from 'drizzle-orm';
import { ServicoBanco } from '../banco/banco.module.js';
import {
  aventuras,
  condicoes,
  convites,
  fichas,
  mensagens,
  rolagens,
  sessoesJogo,
  usuarios,
  type IniciativaMesa,
  type CronometroSessao,
  type MapaCombate,
  type TokenCombate,
} from '../banco/esquema.js';
import { ServicoTempoReal } from '../tempo-real/tempo-real.service.js';
import type {
  AcaoCronometro,
  AtualizarAventuraSessaoDto,
  CondicaoDto,
  ConcederXpDto,
  CriarSessaoDto,
  ConvidarDto,
  CronometroDto,
  MensagemDto,
  NotasMesaDto,
  RolagemDto,
  SalvarCombateDto,
  SalvarIniciativaDto,
} from './sessoes.dto.js';

const camposPublicosUsuario = { id: usuarios.id, name: usuarios.nome, email: usuarios.email, role: usuarios.perfil };

const colunasCondicao = {
  id: condicoes.id,
  usuarioId: condicoes.usuarioId,
  text: condicoes.texto,
  createdAt: condicoes.criadoEm,
  createdBy: condicoes.criadoPor,
};

const colunasRolagem = {
  id: rolagens.id,
  userId: rolagens.usuarioId,
  name: usuarios.nome,
  faces: rolagens.faces,
  modifier: rolagens.modificador,
  mode: rolagens.modo,
  result: rolagens.resultado,
  total: rolagens.total,
  createdAt: rolagens.criadoEm,
};

// INSERT ... RETURNING só aceita colunas de session_rolls; o nome vem do select do autor.
const colunasRolagemPropria = {
  id: rolagens.id,
  userId: rolagens.usuarioId,
  faces: rolagens.faces,
  modifier: rolagens.modificador,
  mode: rolagens.modo,
  result: rolagens.resultado,
  total: rolagens.total,
  createdAt: rolagens.criadoEm,
};

const colunasMensagem = {
  id: mensagens.id,
  userId: mensagens.usuarioId,
  name: usuarios.nome,
  text: mensagens.texto,
  createdAt: mensagens.criadoEm,
};

// INSERT ... RETURNING só aceita colunas de session_messages; o nome vem do select do autor.
const colunasMensagemPropria = {
  id: mensagens.id,
  userId: mensagens.usuarioId,
  text: mensagens.texto,
  createdAt: mensagens.criadoEm,
};

// Grade fixa do mapa de combate: o mestre move os tokens e os jogadores veem.
const LARGURA_COMBATE = 12;
const ALTURA_COMBATE = 8;

@Injectable()
export class ServicoSessoes {
  constructor(
    private readonly servicoBanco: ServicoBanco,
    @Optional() private readonly tempoReal?: ServicoTempoReal,
  ) {}

  async criar(donoId: string, dados: CriarSessaoDto) {
    const aventura = await this.exigirAventuraDoDono(donoId, dados.adventureId);
    const [sessao] = await this.servicoBanco.banco
      .insert(sessoesJogo)
      .values({
        nome: dados.name.trim(),
        donoId,
        aventuraId: aventura.id,
        inicioEm: dados.startsAt ? new Date(dados.startsAt) : null,
      })
      .returning({
        id: sessoesJogo.id,
        name: sessoesJogo.nome,
        ownerId: sessoesJogo.donoId,
        adventureId: sessoesJogo.aventuraId,
        status: sessoesJogo.status,
        startsAt: sessoesJogo.inicioEm,
        createdAt: sessoesJogo.criadoEm,
      });
    return { ...sessao, adventureName: aventura.nome };
  }

  /** Vincula (ou troca) a aventura de uma sessão existente. */
  async atualizarAventura(donoId: string, sessaoId: string, dados: AtualizarAventuraSessaoDto) {
    await this.exigirDono(donoId, sessaoId);
    const aventura = await this.exigirAventuraDoDono(donoId, dados.adventureId);
    await this.servicoBanco.banco
      .update(sessoesJogo)
      .set({ aventuraId: aventura.id })
      .where(eq(sessoesJogo.id, sessaoId));
    return { adventureId: aventura.id, adventureName: aventura.nome };
  }

  async listar(usuarioId: string) {
    const { banco } = this.servicoBanco;
    const colunas = {
      id: sessoesJogo.id,
      name: sessoesJogo.nome,
      ownerId: sessoesJogo.donoId,
      ownerName: usuarios.nome,
      adventureId: sessoesJogo.aventuraId,
      adventureName: aventuras.nome,
      status: sessoesJogo.status,
      startsAt: sessoesJogo.inicioEm,
      createdAt: sessoesJogo.criadoEm,
    };

    const proprias = await banco
      .select(colunas)
      .from(sessoesJogo)
      .innerJoin(usuarios, eq(usuarios.id, sessoesJogo.donoId))
      .leftJoin(aventuras, eq(aventuras.id, sessoesJogo.aventuraId))
      .where(eq(sessoesJogo.donoId, usuarioId))
      .orderBy(desc(sessoesJogo.criadoEm));

    const participacoes = await banco
      .select(colunas)
      .from(convites)
      .innerJoin(sessoesJogo, eq(sessoesJogo.id, convites.sessaoId))
      .innerJoin(usuarios, eq(usuarios.id, sessoesJogo.donoId))
      .leftJoin(aventuras, eq(aventuras.id, sessoesJogo.aventuraId))
      .where(and(eq(convites.usuarioId, usuarioId), eq(convites.status, 'accepted')))
      .orderBy(desc(sessoesJogo.criadoEm));

    const comoDono = proprias.map((sessao) => ({ ...sessao, role: 'owner' as const }));
    const comoMembro = participacoes.map((sessao) => ({ ...sessao, role: 'member' as const }));
    return [...comoDono, ...comoMembro];
  }

  async obter(usuarioId: string, sessaoId: string) {
    if (!isUUID(sessaoId)) throw new NotFoundException('Sessão não encontrada.');
    const [sessao] = await this.servicoBanco.banco
      .select({
        id: sessoesJogo.id,
        name: sessoesJogo.nome,
        ownerId: sessoesJogo.donoId,
        ownerName: usuarios.nome,
        adventureId: sessoesJogo.aventuraId,
        adventureName: aventuras.nome,
        status: sessoesJogo.status,
        startsAt: sessoesJogo.inicioEm,
        initiative: sessoesJogo.iniciativa,
        notes: sessoesJogo.notasMesa,
        xp: sessoesJogo.xp,
        combatMap: sessoesJogo.combatMap,
        timer: sessoesJogo.cronometro,
        createdAt: sessoesJogo.criadoEm,
      })
      .from(sessoesJogo)
      .innerJoin(usuarios, eq(usuarios.id, sessoesJogo.donoId))
      .leftJoin(aventuras, eq(aventuras.id, sessoesJogo.aventuraId))
      .where(eq(sessoesJogo.id, sessaoId))
      .limit(1);
    if (!sessao) throw new NotFoundException('Sessão não encontrada.');

    const souDono = sessao.ownerId === usuarioId;
    if (!souDono) {
      const [participacao] = await this.servicoBanco.banco
        .select({ id: convites.id })
        .from(convites)
        .where(and(
          eq(convites.sessaoId, sessaoId),
          eq(convites.usuarioId, usuarioId),
          eq(convites.status, 'accepted'),
        ))
        .limit(1);
      if (!participacao) throw new ForbiddenException('Você não participa desta sessão.');
    }

    const membros = await this.servicoBanco.banco
      .select(camposPublicosUsuario)
      .from(convites)
      .innerJoin(usuarios, eq(usuarios.id, convites.usuarioId))
      .where(and(eq(convites.sessaoId, sessaoId), eq(convites.status, 'accepted')));

    const pendentes = souDono
      ? await this.servicoBanco.banco
          .select({
            id: convites.id,
            userId: usuarios.id,
            name: usuarios.nome,
            email: usuarios.email,
            createdAt: convites.criadoEm,
          })
          .from(convites)
          .innerJoin(usuarios, eq(usuarios.id, convites.usuarioId))
          .where(and(eq(convites.sessaoId, sessaoId), eq(convites.status, 'pending')))
          .orderBy(desc(convites.criadoEm))
      : [];

    const board = await this.montarBoard(sessaoId, [
      { userId: sessao.ownerId, name: sessao.ownerName },
      ...membros.map((membro) => ({ userId: membro.id, name: membro.name })),
    ]);

    const rolls = await this.servicoBanco.banco
      .select(colunasRolagem)
      .from(rolagens)
      .innerJoin(usuarios, eq(usuarios.id, rolagens.usuarioId))
      .where(eq(rolagens.sessaoId, sessaoId))
      .orderBy(desc(rolagens.criadoEm), desc(rolagens.id))
      .limit(20);

    const messagesDesc = await this.servicoBanco.banco
      .select(colunasMensagem)
      .from(mensagens)
      .innerJoin(usuarios, eq(usuarios.id, mensagens.usuarioId))
      .where(eq(mensagens.sessaoId, sessaoId))
      .orderBy(desc(mensagens.criadoEm), desc(mensagens.id))
      .limit(50);
    const messages = [...messagesDesc].reverse();

    // O mapa de combate é preparação do mestre: participantes só o recebem
    // com a sessão em andamento (o mestre sempre vê o que preparou).
    const { combatMap, ...dadosSessao } = sessao;
    const combat = souDono || sessao.status === 'active' ? combatMap : null;

    return {
      ...dadosSessao,
      isOwner: souDono,
      members: membros,
      pendingInvites: pendentes,
      board,
      rolls,
      messages,
      combatMap: combat,
    };
  }

  async convidar(donoId: string, sessaoId: string, dados: ConvidarDto) {
    if (!isUUID(sessaoId)) throw new NotFoundException('Sessão não encontrada.');
    const [sessao] = await this.servicoBanco.banco
      .select({ id: sessoesJogo.id, ownerId: sessoesJogo.donoId })
      .from(sessoesJogo)
      .where(eq(sessoesJogo.id, sessaoId))
      .limit(1);
    if (!sessao) throw new NotFoundException('Sessão não encontrada.');
    if (sessao.ownerId !== donoId) throw new ForbiddenException('Apenas o mestre da sessão pode convidar.');
    if (dados.userId === donoId) throw new ConflictException('Você já é o mestre desta sessão.');

    const [alvo] = await this.servicoBanco.banco
      .select(camposPublicosUsuario)
      .from(usuarios)
      .where(eq(usuarios.id, dados.userId))
      .limit(1);
    if (!alvo) throw new NotFoundException('Usuário não encontrado.');

    const [existente] = await this.servicoBanco.banco
      .select()
      .from(convites)
      .where(and(eq(convites.sessaoId, sessaoId), eq(convites.usuarioId, dados.userId)))
      .limit(1);
    if (existente?.status === 'accepted') throw new ConflictException('Este usuário já participa da sessão.');
    if (existente?.status === 'pending') throw new ConflictException('Já existe um convite pendente para este usuário.');

    if (existente) {
      await this.servicoBanco.banco
        .update(convites)
        .set({ status: 'pending', convidadoPor: donoId })
        .where(eq(convites.id, existente.id));
    } else {
      await this.servicoBanco.banco
        .insert(convites)
        .values({ sessaoId, usuarioId: dados.userId, convidadoPor: donoId });
    }

    return alvo;
  }

  async iniciar(donoId: string, sessaoId: string) {
    await this.exigirDono(donoId, sessaoId);
    const [sessao] = await this.servicoBanco.banco
      .update(sessoesJogo)
      .set({ status: 'active' })
      .where(and(eq(sessoesJogo.id, sessaoId), eq(sessoesJogo.status, 'scheduled')))
      .returning({ id: sessoesJogo.id, status: sessoesJogo.status });
    if (!sessao) throw new ConflictException('Esta sessão já foi iniciada ou encerrada.');
    return sessao;
  }

  /** Exclui a sessão e todo o conteúdo ligado a ela (convites, condições, rolagens, mensagens). */
  async excluir(donoId: string, sessaoId: string) {
    await this.exigirDono(donoId, sessaoId);
    await this.servicoBanco.banco.delete(sessoesJogo).where(eq(sessoesJogo.id, sessaoId));
    return { removed: true };
  }

  async encerrar(donoId: string, sessaoId: string) {
    await this.exigirDono(donoId, sessaoId);
    const [atual] = await this.servicoBanco.banco
      .select({ timer: sessoesJogo.cronometro })
      .from(sessoesJogo)
      .where(eq(sessoesJogo.id, sessaoId))
      .limit(1);
    const timer = atual?.timer ? this.pausarCronometro(atual.timer, Date.now(), true) : null;

    const [sessao] = await this.servicoBanco.banco
      .update(sessoesJogo)
      .set({ status: 'finished', cronometro: timer })
      .where(and(eq(sessoesJogo.id, sessaoId), eq(sessoesJogo.status, 'active')))
      .returning({ id: sessoesJogo.id, status: sessoesJogo.status });
    if (!sessao) throw new ConflictException('Só é possível encerrar uma sessão em andamento.');
    if (timer) {
      await this.publicarParaSessao(sessaoId, 'mesa:cronometro', { sessaoId, timer });
    }
    return sessao;
  }

  listarConvitesPendentes(usuarioId: string) {
    return this.servicoBanco.banco
      .select({
        id: convites.id,
        sessionId: sessoesJogo.id,
        sessionName: sessoesJogo.nome,
        status: sessoesJogo.status,
        invitedByName: usuarios.nome,
        createdAt: convites.criadoEm,
      })
      .from(convites)
      .innerJoin(sessoesJogo, eq(sessoesJogo.id, convites.sessaoId))
      .innerJoin(usuarios, eq(usuarios.id, convites.convidadoPor))
      .where(and(eq(convites.usuarioId, usuarioId), eq(convites.status, 'pending')))
      .orderBy(desc(convites.criadoEm));
  }

  async responder(usuarioId: string, conviteId: string, aceito: boolean) {
    if (!isUUID(conviteId)) throw new NotFoundException('Convite não encontrado.');
    const [convite] = await this.servicoBanco.banco
      .select()
      .from(convites)
      .where(and(eq(convites.id, conviteId), eq(convites.usuarioId, usuarioId)))
      .limit(1);
    if (!convite) throw new NotFoundException('Convite não encontrado.');
    if (convite.status !== 'pending') throw new ConflictException('Este convite já foi respondido.');

    const status = aceito ? ('accepted' as const) : ('declined' as const);
    await this.servicoBanco.banco.update(convites).set({ status }).where(eq(convites.id, conviteId));
    return { status };
  }

  listarUsuarios() {
    return this.servicoBanco.banco
      .select(camposPublicosUsuario)
      .from(usuarios)
      .orderBy(usuarios.nome);
  }

  async criarCondicao(chamadorId: string, sessaoId: string, dados: CondicaoDto) {
    if (!isUUID(sessaoId)) throw new NotFoundException('Sessão não encontrada.');
    const [sessao] = await this.servicoBanco.banco
      .select({ id: sessoesJogo.id, ownerId: sessoesJogo.donoId })
      .from(sessoesJogo)
      .where(eq(sessoesJogo.id, sessaoId))
      .limit(1);
    if (!sessao) throw new NotFoundException('Sessão não encontrada.');

    const souDono = sessao.ownerId === chamadorId;
    const texto = dados.text.trim();
    if (!texto) throw new ConflictException('Informe o texto da condição.');

    if (souDono) {
      if (dados.userId !== sessao.ownerId) {
        const [membro] = await this.servicoBanco.banco
          .select({ id: convites.id })
          .from(convites)
          .where(and(
            eq(convites.sessaoId, sessaoId),
            eq(convites.usuarioId, dados.userId),
            eq(convites.status, 'accepted'),
          ))
          .limit(1);
        if (!membro) throw new NotFoundException('Este usuário não participa da sessão.');
      }
    } else {
      if (dados.userId !== chamadorId) {
        throw new ForbiddenException('Você só pode aplicar condições em si mesmo.');
      }
      const [participacao] = await this.servicoBanco.banco
        .select({ id: convites.id })
        .from(convites)
        .where(and(
          eq(convites.sessaoId, sessaoId),
          eq(convites.usuarioId, chamadorId),
          eq(convites.status, 'accepted'),
        ))
        .limit(1);
      if (!participacao) throw new ForbiddenException('Você não participa desta sessão.');
    }

    const [condicao] = await this.servicoBanco.banco
      .insert(condicoes)
      .values({ sessaoId, usuarioId: dados.userId, texto, criadoPor: chamadorId })
      .returning(colunasCondicao);

    await this.publicarParaSessao(sessaoId, 'mesa:condicao-adicionada', { sessaoId, condicao });
    return condicao;
  }

  async removerCondicao(chamadorId: string, sessaoId: string, condicaoId: string) {
    if (!isUUID(condicaoId)) throw new NotFoundException('Condição não encontrada.');
    const [condicao] = await this.servicoBanco.banco
      .select()
      .from(condicoes)
      .where(eq(condicoes.id, condicaoId))
      .limit(1);
    if (!condicao || condicao.sessaoId !== sessaoId) throw new NotFoundException('Condição não encontrada.');

    const [sessao] = await this.servicoBanco.banco
      .select({ id: sessoesJogo.id, ownerId: sessoesJogo.donoId })
      .from(sessoesJogo)
      .where(eq(sessoesJogo.id, condicao.sessaoId))
      .limit(1);
    if (!sessao) throw new NotFoundException('Sessão não encontrada.');

    const souDono = sessao.ownerId === chamadorId;
    if (!souDono && condicao.criadoPor !== chamadorId) {
      throw new ForbiddenException('Apenas o mestre ou quem aplicou pode remover esta condição.');
    }

    await this.servicoBanco.banco.delete(condicoes).where(eq(condicoes.id, condicaoId));
    await this.publicarParaSessao(sessaoId, 'mesa:condicao-removida', {
      sessaoId,
      condicaoId,
      usuarioId: condicao.usuarioId,
    });
    return { removed: true };
  }

  async salvarIniciativa(chamadorId: string, sessaoId: string, dados: SalvarIniciativaDto) {
    await this.exigirDono(chamadorId, sessaoId);
    const ordem = dados.ordem
      .map((item) => ({ nome: item.nome.trim(), valor: item.valor }))
      .filter((item) => item.nome.length > 0)
      .sort((a, b) => b.valor - a.valor);
    if (ordem.length === 0) throw new ConflictException('Adicione ao menos um nome à iniciativa.');
    const iniciativa: IniciativaMesa = { ordem, turno: 0 };
    await this.servicoBanco.banco
      .update(sessoesJogo)
      .set({ iniciativa })
      .where(eq(sessoesJogo.id, sessaoId));
    await this.publicarParaSessao(sessaoId, 'mesa:iniciativa', { sessaoId, initiative: iniciativa });
    return { initiative: iniciativa };
  }

  async avancarIniciativa(chamadorId: string, sessaoId: string) {
    await this.exigirDono(chamadorId, sessaoId);
    const [sessao] = await this.servicoBanco.banco
      .select({ iniciativa: sessoesJogo.iniciativa })
      .from(sessoesJogo)
      .where(eq(sessoesJogo.id, sessaoId))
      .limit(1);
    if (!sessao?.iniciativa || sessao.iniciativa.ordem.length === 0) {
      throw new ConflictException('Não há iniciativa nesta sessão.');
    }
    const iniciativa: IniciativaMesa = {
      ...sessao.iniciativa,
      turno: (sessao.iniciativa.turno + 1) % sessao.iniciativa.ordem.length,
    };
    await this.servicoBanco.banco
      .update(sessoesJogo)
      .set({ iniciativa })
      .where(eq(sessoesJogo.id, sessaoId));
    await this.publicarParaSessao(sessaoId, 'mesa:iniciativa', { sessaoId, initiative: iniciativa });
    return { initiative: iniciativa };
  }

  async limparIniciativa(chamadorId: string, sessaoId: string) {
    await this.exigirDono(chamadorId, sessaoId);
    await this.servicoBanco.banco
      .update(sessoesJogo)
      .set({ iniciativa: null })
      .where(eq(sessoesJogo.id, sessaoId));
    await this.publicarParaSessao(sessaoId, 'mesa:iniciativa', { sessaoId, initiative: null });
    return { initiative: null };
  }

  async rolar(chamadorId: string, sessaoId: string, dados: RolagemDto) {
    if (!isUUID(sessaoId)) throw new NotFoundException('Sessão não encontrada.');
    const participantes = await this.participantesIds(sessaoId);
    if (participantes.length === 0) throw new NotFoundException('Sessão não encontrada.');
    if (!participantes.includes(chamadorId)) throw new ForbiddenException('Você não participa desta sessão.');

    const modificador = dados.modifier ?? 0;
    const modo = dados.mode ?? 'normal';
    const primeiro = randomInt(1, dados.faces + 1);
    let resultado = primeiro;
    if (modo !== 'normal') {
      const segundo = randomInt(1, dados.faces + 1);
      resultado = modo === 'advantage' ? Math.max(primeiro, segundo) : Math.min(primeiro, segundo);
    }
    const total = resultado + modificador;

    const [autor] = await this.servicoBanco.banco
      .select({ name: usuarios.nome })
      .from(usuarios)
      .where(eq(usuarios.id, chamadorId))
      .limit(1);

    const [rolagem] = await this.servicoBanco.banco
      .insert(rolagens)
      .values({ sessaoId, usuarioId: chamadorId, faces: dados.faces, modificador, modo, resultado, total })
      .returning(colunasRolagemPropria);

    const roll = { ...rolagem, name: autor?.name ?? 'Jogador' };
    await this.publicarParaSessao(sessaoId, 'mesa:rolagem', { sessaoId, roll });
    return roll;
  }

  async salvarNotasMesa(chamadorId: string, sessaoId: string, dados: NotasMesaDto) {
    await this.exigirDono(chamadorId, sessaoId);
    await this.servicoBanco.banco
      .update(sessoesJogo)
      .set({ notasMesa: dados.notes })
      .where(eq(sessoesJogo.id, sessaoId));
    await this.publicarParaSessao(sessaoId, 'mesa:notas', { sessaoId, notes: dados.notes });
    return { notes: dados.notes };
  }

  async concederXp(chamadorId: string, sessaoId: string, dados: ConcederXpDto) {
    await this.exigirDono(chamadorId, sessaoId);
    const participantes = await this.participantesIds(sessaoId);
    if (!participantes.includes(dados.userId)) {
      throw new NotFoundException('Este usuário não participa da sessão.');
    }

    const [sessao] = await this.servicoBanco.banco
      .select({ xp: sessoesJogo.xp })
      .from(sessoesJogo)
      .where(eq(sessoesJogo.id, sessaoId))
      .limit(1);
    const xp: Record<string, number> = { ...(sessao?.xp ?? {}) };
    xp[dados.userId] = (xp[dados.userId] ?? 0) + dados.amount;

    await this.servicoBanco.banco
      .update(sessoesJogo)
      .set({ xp })
      .where(eq(sessoesJogo.id, sessaoId));
    await this.publicarParaSessao(sessaoId, 'mesa:xp', { sessaoId, xp });
    return { xp };
  }

  async limparXp(chamadorId: string, sessaoId: string) {
    await this.exigirDono(chamadorId, sessaoId);
    await this.servicoBanco.banco
      .update(sessoesJogo)
      .set({ xp: null })
      .where(eq(sessoesJogo.id, sessaoId));
    await this.publicarParaSessao(sessaoId, 'mesa:xp', { sessaoId, xp: null });
    return { xp: null };
  }

  async controlarCronometro(chamadorId: string, sessaoId: string, dados: CronometroDto) {
    await this.exigirDono(chamadorId, sessaoId);
    const [sessao] = await this.servicoBanco.banco
      .select({ status: sessoesJogo.status, timer: sessoesJogo.cronometro })
      .from(sessoesJogo)
      .where(eq(sessoesJogo.id, sessaoId))
      .limit(1);
    if (!sessao) throw new NotFoundException('Sessão não encontrada.');
    if (sessao.status === 'finished') throw new ConflictException('A sessão já foi encerrada.');

    const timer = this.aplicarAcaoCronometro(sessao.timer ?? null, dados.action);
    await this.servicoBanco.banco
      .update(sessoesJogo)
      .set({ cronometro: timer })
      .where(eq(sessoesJogo.id, sessaoId));
    await this.publicarParaSessao(sessaoId, 'mesa:cronometro', { sessaoId, timer });
    return { timer };
  }

  async enviarMensagem(chamadorId: string, sessaoId: string, dados: MensagemDto) {
    if (!isUUID(sessaoId)) throw new NotFoundException('Sessão não encontrada.');
    const participantes = await this.participantesIds(sessaoId);
    if (participantes.length === 0) throw new NotFoundException('Sessão não encontrada.');
    if (!participantes.includes(chamadorId)) throw new ForbiddenException('Você não participa desta sessão.');

    const texto = dados.text.trim();
    if (!texto) throw new ConflictException('Digite uma mensagem.');

    const [autor] = await this.servicoBanco.banco
      .select({ name: usuarios.nome })
      .from(usuarios)
      .where(eq(usuarios.id, chamadorId))
      .limit(1);

    const [mensagem] = await this.servicoBanco.banco
      .insert(mensagens)
      .values({ sessaoId, usuarioId: chamadorId, texto })
      .returning(colunasMensagemPropria);

    const message = { ...mensagem, name: autor?.name ?? 'Jogador' };
    await this.publicarParaSessao(sessaoId, 'mesa:mensagem', { sessaoId, message });
    return message;
  }

  async salvarCombate(chamadorId: string, sessaoId: string, dados: SalvarCombateDto) {
    await this.exigirDono(chamadorId, sessaoId);

    const celulas = new Set<string>();
    const ids = new Set<string>();
    const tokens: TokenCombate[] = dados.tokens.map((token) => {
      const nome = token.name.trim();
      if (!nome) throw new ConflictException('Todo token precisa de um nome.');
      if (
        token.column < 0
        || token.column >= LARGURA_COMBATE
        || token.row < 0
        || token.row >= ALTURA_COMBATE
      ) {
        throw new ConflictException('Token posicionado fora do mapa.');
      }
      const celula = `${token.column}:${token.row}`;
      if (celulas.has(celula)) throw new ConflictException('Dois tokens não podem ocupar a mesma célula.');
      celulas.add(celula);
      if (ids.has(token.id)) throw new ConflictException('Token duplicado no mapa.');
      ids.add(token.id);
      return {
        id: token.id,
        name: nome,
        kind: token.kind,
        column: token.column,
        row: token.row,
        usuarioId: token.usuarioId ?? null,
      };
    });

    const mapa: MapaCombate = { width: LARGURA_COMBATE, height: ALTURA_COMBATE, tokens };
    await this.servicoBanco.banco
      .update(sessoesJogo)
      .set({ combatMap: mapa })
      .where(eq(sessoesJogo.id, sessaoId));
    await this.publicarParaSessao(sessaoId, 'mesa:combate', { sessaoId, map: mapa });
    return mapa;
  }

  private async exigirAventuraDoDono(usuarioId: string, aventuraId: string) {
    if (!isUUID(aventuraId)) throw new NotFoundException('Aventura não encontrada.');
    const [aventura] = await this.servicoBanco.banco
      .select({ id: aventuras.id, nome: aventuras.nome })
      .from(aventuras)
      .where(and(eq(aventuras.id, aventuraId), eq(aventuras.usuarioId, usuarioId)))
      .limit(1);
    if (!aventura) throw new NotFoundException('Aventura não encontrada.');
    return aventura;
  }

  private async montarBoard(sessaoId: string, participantes: { userId: string; name: string }[]) {    const ids = participantes.map((participante) => participante.userId);
    const fichasParticipantes = ids.length
      ? await this.servicoBanco.banco
          .select({ usuarioId: fichas.usuarioId, conteudo: fichas.conteudo })
          .from(fichas)
          .where(inArray(fichas.usuarioId, ids))
      : [];
    const condicoesSessao = await this.servicoBanco.banco
      .select(colunasCondicao)
      .from(condicoes)
      .where(eq(condicoes.sessaoId, sessaoId))
      .orderBy(condicoes.criadoEm);

    return participantes.map((participante) => {
      const ficha = fichasParticipantes.find((linha) => linha.usuarioId === participante.userId);
      return {
        ...participante,
        current: ficha?.conteudo.hitPoints.current ?? 0,
        maximum: ficha?.conteudo.hitPoints.maximum ?? 0,
        conditions: condicoesSessao.filter((condicao) => condicao.usuarioId === participante.userId),
      };
    });
  }

  private async participantesIds(sessaoId: string) {
    const membros = await this.servicoBanco.banco
      .select({ id: convites.usuarioId })
      .from(convites)
      .where(and(eq(convites.sessaoId, sessaoId), eq(convites.status, 'accepted')));
    const [sessao] = await this.servicoBanco.banco
      .select({ ownerId: sessoesJogo.donoId })
      .from(sessoesJogo)
      .where(eq(sessoesJogo.id, sessaoId))
      .limit(1);
    const ids = new Set(membros.map((membro) => membro.id));
    if (sessao) ids.add(sessao.ownerId);
    return [...ids];
  }

  private async publicarParaSessao(sessaoId: string, evento: string, dados: unknown) {
    if (!this.tempoReal) return;
    const destinos = await this.participantesIds(sessaoId);
    await Promise.all(
      destinos.map((usuarioId) => this.tempoReal!.publicarParaUsuario(usuarioId, evento, dados)),
    );
  }

  private aplicarAcaoCronometro(
    atual: CronometroSessao | null,
    acao: AcaoCronometro,
  ): CronometroSessao | null {
    if (acao === 'reset') return null;

    const agoraMs = Date.now();
    const agora = new Date(agoraMs).toISOString();
    const base: CronometroSessao = atual ?? {
      startedAt: null,
      runningSince: null,
      accumulatedMs: 0,
      endedAt: null,
    };

    if (acao === 'pause') return this.pausarCronometro(base, agoraMs);
    if (acao === 'stop') return this.pausarCronometro(base, agoraMs, true);

    // start/resume: um cronômetro encerrado só recomeça do zero.
    if (base.endedAt) {
      return { startedAt: agora, runningSince: agora, accumulatedMs: 0, endedAt: null };
    }
    if (base.runningSince) return base;
    return { ...base, startedAt: base.startedAt ?? agora, runningSince: agora };
  }

  private pausarCronometro(atual: CronometroSessao, agoraMs: number, encerrar = false): CronometroSessao {
    const inicio = atual.runningSince ? new Date(atual.runningSince).getTime() : NaN;
    const decorrido = Number.isFinite(inicio) ? Math.max(0, agoraMs - inicio) : 0;
    return {
      ...atual,
      runningSince: null,
      accumulatedMs: atual.accumulatedMs + decorrido,
      endedAt: encerrar ? atual.endedAt ?? new Date(agoraMs).toISOString() : atual.endedAt,
    };
  }

  private async exigirDono(donoId: string, sessaoId: string) {
    if (!isUUID(sessaoId)) throw new NotFoundException('Sessão não encontrada.');
    const [sessao] = await this.servicoBanco.banco
      .select({ id: sessoesJogo.id, ownerId: sessoesJogo.donoId })
      .from(sessoesJogo)
      .where(eq(sessoesJogo.id, sessaoId))
      .limit(1);
    if (!sessao) throw new NotFoundException('Sessão não encontrada.');
    if (sessao.ownerId !== donoId) throw new ForbiddenException('Apenas o mestre da sessão pode fazer isto.');
  }
}
