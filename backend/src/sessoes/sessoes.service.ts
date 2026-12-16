import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
  PayloadTooLargeException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { randomInt, randomUUID } from 'node:crypto';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { dirname, resolve, sep } from 'node:path';
import { isUUID } from 'class-validator';
import { and, desc, eq, inArray } from 'drizzle-orm';
import { ServicoBanco } from '../banco/banco.module.js';
import {
  aventuras,
  condicoes,
  convites,
  fichas,
  imagensSessao,
  mensagens,
  rolagens,
  sessoesJogo,
  usuarios,
  type IniciativaMesa,
  type BatalhaSessao,
  type CombatenteBatalha,
  type CronometroSessao,
  type MapaCombate,
  type ProjecaoSessao,
  type TituloCenario,
  type TokenCombate,
} from '../banco/esquema.js';
import { ServicoS3 } from '../armazenamento/s3.service.js';
import { ServicoTempoReal } from '../tempo-real/tempo-real.service.js';
import type {
  AcaoCronometro,
  AtualizarAventuraSessaoDto,
  CondicaoDto,
  ConcederXpDto,
  CriarSessaoDto,
  ConvidarDto,
  CronometroDto,
  ImagemSessaoDto,
  MensagemDto,
  NotasMesaDto,
  ProjetarImagemDto,
  RolagemDto,
  SalvarBatalhaDto,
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

// Mural de imagens da sessão: mesmos formatos e um limite folgado para mapas e
// handouts. Sem S3, a imagem fica em disco sob ARQUIVOS_DIR/public.
const DIRETORIO_PUBLICO = process.env.ARQUIVOS_DIR?.trim() || 'public';
const LIMITE_IMAGEM_SESSAO_BYTES = 6 * 1024 * 1024;
const MIMES_IMAGEM_SESSAO = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'] as const;
const EXTENSOES_IMAGEM_SESSAO: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

const colunasImagemSessao = {
  id: imagensSessao.id,
  name: imagensSessao.nome,
  caption: imagensSessao.legenda,
  mime: imagensSessao.imagemMime,
  size: imagensSessao.imagemTamanho,
  createdAt: imagensSessao.criadoEm,
};

@Injectable()
export class ServicoSessoes {
  constructor(
    private readonly servicoBanco: ServicoBanco,
    @Optional() private readonly s3?: ServicoS3,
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
        projection: sessoesJogo.projecao,
        battle: sessoesJogo.batalha,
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
      .limit(8);

    const messagesDesc = await this.servicoBanco.banco
      .select(colunasMensagem)
      .from(mensagens)
      .innerJoin(usuarios, eq(usuarios.id, mensagens.usuarioId))
      .where(eq(mensagens.sessaoId, sessaoId))
      .orderBy(desc(mensagens.criadoEm), desc(mensagens.id))
      .limit(50);
    const messages = [...messagesDesc].reverse();

    const images = await this.listarImagensSessao(sessaoId);

    // O mapa de combate é preparação do mestre: participantes só o recebem
    // com a sessão em andamento (o mestre sempre vê o que preparou).
    const { combatMap, battle: battleSessao, ...dadosSessao } = sessao;
    const combat = souDono || sessao.status === 'active' ? combatMap : null;

    return {
      ...dadosSessao,
      xp: souDono ? dadosSessao.xp : null,
      /** Modo de batalha é ferramenta do mestre da sessão. */
      battle: souDono ? battleSessao ?? null : null,
      isOwner: souDono,
      members: membros,
      pendingInvites: pendentes,
      board,
      rolls,
      messages,
      combatMap: combat,
      images,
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

  /** Exclui a sessão e todo o conteúdo ligado a ela (convites, condições, rolagens, mensagens e mural). */
  async excluir(donoId: string, sessaoId: string) {
    await this.exigirDono(donoId, sessaoId);
    const arquivos = await this.servicoBanco.banco
      .select({ chaveS3: imagensSessao.imagemS3, local: imagensSessao.imagemLocal })
      .from(imagensSessao)
      .where(eq(imagensSessao.sessaoId, sessaoId));
    await this.servicoBanco.banco.delete(sessoesJogo).where(eq(sessoesJogo.id, sessaoId));
    await Promise.all(arquivos.map((arquivo) => this.removerArquivo(arquivo.chaveS3, arquivo.local)));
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

  /**
   * Descanso: restaura os usos (usesLeft = usesMax) de todas as magias/poderes
   * com limite nas fichas dos participantes da sessão (e do mestre, se tiver
   * ficha). Só o dono da sessão ativa pode aplicar.
   */
  async realizarDescanso(chamadorId: string, sessaoId: string) {
    await this.exigirDono(chamadorId, sessaoId);
    const [sessao] = await this.servicoBanco.banco
      .select({ status: sessoesJogo.status })
      .from(sessoesJogo)
      .where(eq(sessoesJogo.id, sessaoId))
      .limit(1);
    if (!sessao) throw new NotFoundException('Sessão não encontrada.');
    if (sessao.status !== 'active') {
      throw new ConflictException('O descanso só pode ser aplicado durante uma sessão em andamento.');
    }

    const participantes = await this.participantesIds(sessaoId);
    const linhas = participantes.length > 0
      ? await this.servicoBanco.banco
          .select({ usuarioId: fichas.usuarioId, conteudo: fichas.conteudo })
          .from(fichas)
          .where(inArray(fichas.usuarioId, participantes))
      : [];

    const agora = new Date();
    let fichasAlteradas = 0;
    let usosRestaurados = 0;
    for (const linha of linhas) {
      const poderes = linha.conteudo?.powers;
      if (!Array.isArray(poderes)) continue;
      let alterou = false;
      const novosPoderes = poderes.map((poder) => {
        if (typeof poder.usesMax !== 'number' || poder.usesMax < 1) return poder;
        const atual = poder.usesLeft ?? 0;
        if (atual === poder.usesMax) return poder;
        alterou = true;
        usosRestaurados += poder.usesMax - atual;
        return { ...poder, usesLeft: poder.usesMax };
      });
      if (!alterou) continue;
      await this.servicoBanco.banco
        .update(fichas)
        .set({ conteudo: { ...linha.conteudo, powers: novosPoderes }, atualizadoEm: agora })
        .where(eq(fichas.usuarioId, linha.usuarioId));
      fichasAlteradas += 1;
    }

    await this.publicarParaSessao(sessaoId, 'mesa:descanso', {
      sessaoId,
      por: chamadorId,
      restaurados: usosRestaurados,
    });
    return { sheets: fichasAlteradas, powers: usosRestaurados, updatedAt: agora };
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
    await this.exigirDono(chamadorId, sessaoId);

    const texto = dados.text.trim();
    if (!texto) throw new ConflictException('Informe o texto da condição.');

    const participantes = await this.participantesIds(sessaoId);
    if (!participantes.includes(dados.userId)) {
      throw new NotFoundException('Este usuário não participa da sessão.');
    }

    const [condicao] = await this.servicoBanco.banco
      .insert(condicoes)
      .values({ sessaoId, usuarioId: dados.userId, texto, criadoPor: chamadorId })
      .returning(colunasCondicao);

    await this.publicarParaSessao(sessaoId, 'mesa:condicao-adicionada', { sessaoId, condicao });
    return condicao;
  }

  async removerCondicao(chamadorId: string, sessaoId: string, condicaoId: string) {
    await this.exigirDono(chamadorId, sessaoId);
    if (!isUUID(condicaoId)) throw new NotFoundException('Condição não encontrada.');

    const [condicao] = await this.servicoBanco.banco
      .select()
      .from(condicoes)
      .where(eq(condicoes.id, condicaoId))
      .limit(1);
    if (!condicao || condicao.sessaoId !== sessaoId) throw new NotFoundException('Condição não encontrada.');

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
    await this.publicarParaUsuario(chamadorId, 'mesa:xp', { sessaoId, xp });
    return { xp };
  }

  async limparXp(chamadorId: string, sessaoId: string) {
    await this.exigirDono(chamadorId, sessaoId);
    await this.servicoBanco.banco
      .update(sessoesJogo)
      .set({ xp: null })
      .where(eq(sessoesJogo.id, sessaoId));
    await this.publicarParaUsuario(chamadorId, 'mesa:xp', { sessaoId, xp: null });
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
        throw new ConflictException('Token posicionado fora do cenário.');
      }
      const celula = `${token.column}:${token.row}`;
      if (celulas.has(celula)) throw new ConflictException('Dois tokens não podem ocupar a mesma célula.');
      celulas.add(celula);
      if (ids.has(token.id)) throw new ConflictException('Token duplicado no cenário.');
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

    const titulos: TituloCenario[] = [];
    for (const titulo of dados.titulos ?? []) {
      const texto = titulo.text.trim();
      if (!texto) throw new ConflictException('Todo título precisa de um texto.');
      if (
        titulo.column < 0
        || titulo.column >= LARGURA_COMBATE
        || titulo.row < 0
        || titulo.row >= ALTURA_COMBATE
      ) {
        throw new ConflictException('Título posicionado fora do cenário.');
      }
      if (ids.has(titulo.id)) throw new ConflictException('Elemento duplicado no cenário.');
      ids.add(titulo.id);
      const celula = `${titulo.column}:${titulo.row}`;
      if (celulas.has(celula)) {
        throw new ConflictException('Já existe um token ou título nesta célula do cenário.');
      }
      celulas.add(celula);
      titulos.push({
        id: titulo.id,
        text: texto.slice(0, 120),
        column: titulo.column,
        row: titulo.row,
        color: titulo.color ? titulo.color.trim().toLowerCase() : null,
        fonte: titulo.fonte ?? 14,
      });
    }

    const chao: Record<string, string> = {};
    for (const [celula, cor] of Object.entries(dados.chao ?? {})) {
      const partes = /^(\d+):(\d+)$/.exec(celula);
      if (!partes) throw new ConflictException('Posição de chão inválida no cenário.');
      const coluna = Number(partes[1]);
      const linha = Number(partes[2]);
      if (coluna < 0 || coluna >= LARGURA_COMBATE || linha < 0 || linha >= ALTURA_COMBATE) {
        throw new ConflictException('Chão posicionado fora do cenário.');
      }
      if (typeof cor !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(cor.trim())) {
        throw new ConflictException('Cor de chão inválida no cenário.');
      }
      chao[`${coluna}:${linha}`] = cor.trim().toLowerCase();
    }
    if (Object.keys(chao).length > LARGURA_COMBATE * ALTURA_COMBATE) {
      throw new ConflictException('O chão do cenário excede o tamanho do quadro.');
    }

    const mapa: MapaCombate = {
      width: LARGURA_COMBATE,
      height: ALTURA_COMBATE,
      tokens,
      chao,
      titulos,
    };
    await this.servicoBanco.banco
      .update(sessoesJogo)
      .set({ combatMap: mapa })
      .where(eq(sessoesJogo.id, sessaoId));
    await this.publicarParaSessao(sessaoId, 'mesa:combate', { sessaoId, map: mapa });
    return mapa;
  }

  async salvarBatalha(chamadorId: string, sessaoId: string, dados: SalvarBatalhaDto) {
    await this.exigirDono(chamadorId, sessaoId);

    const ids = new Set<string>();
    const combatants: CombatenteBatalha[] = dados.combatants.map((combatente) => {
      const nome = combatente.name.trim();
      if (!nome) throw new ConflictException('Todo combatente precisa de um nome.');
      if (ids.has(combatente.id)) throw new ConflictException('Combatente duplicado na batalha.');
      ids.add(combatente.id);
      return {
        id: combatente.id,
        name: nome,
        current: Math.min(Math.max(0, combatente.current), combatente.maximum),
        maximum: combatente.maximum,
      };
    });

    const batalha: BatalhaSessao = { combatants };
    await this.servicoBanco.banco
      .update(sessoesJogo)
      .set({ batalha })
      .where(eq(sessoesJogo.id, sessaoId));
    // Só o mestre recebe o modo de batalha; publica para as conexões dele.
    await this.publicarParaUsuario(chamadorId, 'mesa:batalha', { sessaoId, battle: batalha });
    return batalha;
  }

  /** Mural de imagens: disponível ao mestre e aos participantes da sessão. */
  async listarImagens(chamadorId: string, sessaoId: string) {
    await this.exigirParticipante(chamadorId, sessaoId);
    return this.listarImagensSessao(sessaoId);
  }

  private listarImagensSessao(sessaoId: string) {
    return this.servicoBanco.banco
      .select(colunasImagemSessao)
      .from(imagensSessao)
      .where(eq(imagensSessao.sessaoId, sessaoId))
      .orderBy(desc(imagensSessao.criadoEm), desc(imagensSessao.id));
  }

  async adicionarImagem(
    chamadorId: string,
    sessaoId: string,
    dados: ImagemSessaoDto,
    arquivo?: Express.Multer.File,
  ) {
    await this.exigirDono(chamadorId, sessaoId);
    if (!arquivo || arquivo.size === 0) throw new BadRequestException('Envie uma imagem.');
    if (!MIMES_IMAGEM_SESSAO.includes(arquivo.mimetype as (typeof MIMES_IMAGEM_SESSAO)[number])) {
      throw new BadRequestException('Formato não suportado. Use PNG, JPEG, WEBP ou GIF.');
    }
    if (arquivo.size > LIMITE_IMAGEM_SESSAO_BYTES) {
      throw new PayloadTooLargeException('A imagem deve ter no máximo 6 MB.');
    }

    const imagemId = randomUUID();
    const extensao = EXTENSOES_IMAGEM_SESSAO[arquivo.mimetype] ?? 'bin';
    const relativo = `sessoes/${sessaoId}/${imagemId}.${extensao}`;
    let chaveS3: string | null = null;
    let caminhoLocal: string | null = null;

    if (this.s3?.configurado) {
      chaveS3 = relativo;
      try {
        await this.s3.enviarObjeto({
          chave: chaveS3,
          corpo: arquivo.buffer,
          tipoConteudo: arquivo.mimetype,
          tamanhoConteudo: arquivo.size,
        });
      } catch {
        throw new ServiceUnavailableException('Não foi possível enviar a imagem para o S3.');
      }
    } else {
      caminhoLocal = relativo;
      try {
        await this.gravarLocal(caminhoLocal, arquivo.buffer);
      } catch {
        throw new ServiceUnavailableException('Não foi possível salvar a imagem no servidor.');
      }
    }

    const [imagem] = await this.servicoBanco.banco
      .insert(imagensSessao)
      .values({
        id: imagemId,
        sessaoId,
        nome: (dados.name ?? '').trim().slice(0, 120) || this.tituloDoArquivo(arquivo.originalname),
        legenda: (dados.caption ?? '').trim().slice(0, 200),
        imagemS3: chaveS3,
        imagemLocal: caminhoLocal,
        imagemMime: arquivo.mimetype,
        imagemTamanho: arquivo.size,
      })
      .returning(colunasImagemSessao);

    await this.publicarGaleria(sessaoId);
    return imagem;
  }

  async excluirImagem(chamadorId: string, sessaoId: string, imagemId: string) {
    await this.exigirDono(chamadorId, sessaoId);
    if (!isUUID(imagemId)) throw new NotFoundException('Imagem não encontrada.');

    const [imagem] = await this.servicoBanco.banco
      .select({
        id: imagensSessao.id,
        chaveS3: imagensSessao.imagemS3,
        local: imagensSessao.imagemLocal,
      })
      .from(imagensSessao)
      .where(and(eq(imagensSessao.id, imagemId), eq(imagensSessao.sessaoId, sessaoId)))
      .limit(1);
    if (!imagem) throw new NotFoundException('Imagem não encontrada.');

    const [sessao] = await this.servicoBanco.banco
      .select({ projecao: sessoesJogo.projecao })
      .from(sessoesJogo)
      .where(eq(sessoesJogo.id, sessaoId))
      .limit(1);
    const eraProjetada = sessao?.projecao?.imageId === imagemId;

    await this.servicoBanco.banco.delete(imagensSessao).where(eq(imagensSessao.id, imagemId));
    if (eraProjetada) {
      await this.servicoBanco.banco
        .update(sessoesJogo)
        .set({ projecao: null })
        .where(eq(sessoesJogo.id, sessaoId));
    }
    await this.removerArquivo(imagem.chaveS3, imagem.local);

    const images = await this.publicarGaleria(sessaoId);
    const projection = eraProjetada ? null : (sessao?.projecao ?? null);
    if (eraProjetada) {
      await this.publicarParaSessao(sessaoId, 'mesa:projecao', { sessaoId, projection: null });
    }
    return { removed: true, images, projection };
  }

  /** Projeta a imagem no telão de todos os participantes (ou encerra com `imageId: null`). */
  async projetarImagem(chamadorId: string, sessaoId: string, dados: ProjetarImagemDto) {
    await this.exigirDono(chamadorId, sessaoId);

    let projecao: ProjecaoSessao | null = null;
    if (dados.imageId) {
      if (!isUUID(dados.imageId)) throw new NotFoundException('Imagem não encontrada.');
      const [imagem] = await this.servicoBanco.banco
        .select({ id: imagensSessao.id, nome: imagensSessao.nome, legenda: imagensSessao.legenda })
        .from(imagensSessao)
        .where(and(eq(imagensSessao.id, dados.imageId), eq(imagensSessao.sessaoId, sessaoId)))
        .limit(1);
      if (!imagem) throw new NotFoundException('Imagem não encontrada.');
      projecao = {
        imageId: imagem.id,
        name: imagem.nome,
        caption: (dados.caption ?? imagem.legenda ?? '').trim().slice(0, 200),
        startedAt: new Date().toISOString(),
      };
    }

    await this.servicoBanco.banco
      .update(sessoesJogo)
      .set({ projecao })
      .where(eq(sessoesJogo.id, sessaoId));
    await this.publicarParaSessao(sessaoId, 'mesa:projecao', { sessaoId, projection: projecao });
    return { projection: projecao };
  }

  async obterArquivoImagem(chamadorId: string, sessaoId: string, imagemId: string) {
    await this.exigirParticipante(chamadorId, sessaoId);
    if (!isUUID(imagemId)) throw new NotFoundException('Imagem não encontrada.');

    const [imagem] = await this.servicoBanco.banco
      .select({
        chaveS3: imagensSessao.imagemS3,
        local: imagensSessao.imagemLocal,
        mime: imagensSessao.imagemMime,
      })
      .from(imagensSessao)
      .where(and(eq(imagensSessao.id, imagemId), eq(imagensSessao.sessaoId, sessaoId)))
      .limit(1);
    if (!imagem) throw new NotFoundException('Imagem não encontrada.');

    const tipo = imagem.mime ?? 'application/octet-stream';
    if (imagem.chaveS3) {
      if (!this.s3?.configurado) throw new NotFoundException('Imagem não encontrada.');
      const objeto = await this.s3.obterObjeto(imagem.chaveS3).catch(() => null);
      const bytes = await objeto?.Body?.transformToByteArray().catch(() => null);
      if (!bytes) throw new NotFoundException('Imagem não encontrada.');
      return { dados: Buffer.from(bytes), tipo };
    }

    if (!imagem.local) throw new NotFoundException('Imagem não encontrada.');
    const bytes = await this.lerLocal(imagem.local).catch(() => null);
    if (!bytes) throw new NotFoundException('Imagem não encontrada.');
    return { dados: bytes, tipo };
  }

  private async publicarGaleria(sessaoId: string) {
    const images = await this.listarImagensSessao(sessaoId);
    await this.publicarParaSessao(sessaoId, 'mesa:galeria', { sessaoId, images });
    return images;
  }

  private async exigirParticipante(usuarioId: string, sessaoId: string) {
    if (!isUUID(sessaoId)) throw new NotFoundException('Sessão não encontrada.');
    const [sessao] = await this.servicoBanco.banco
      .select({ id: sessoesJogo.id, ownerId: sessoesJogo.donoId })
      .from(sessoesJogo)
      .where(eq(sessoesJogo.id, sessaoId))
      .limit(1);
    if (!sessao) throw new NotFoundException('Sessão não encontrada.');
    if (sessao.ownerId === usuarioId) return sessao;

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
    return sessao;
  }

  private tituloDoArquivo(nome: string | undefined) {
    const titulo = (nome ?? '').replace(/\.[^.]+$/, '').trim();
    return (titulo || 'Imagem').slice(0, 120);
  }

  private resolverLocal(relativo: string) {
    const base = resolve(process.cwd(), DIRETORIO_PUBLICO);
    const absoluto = resolve(base, relativo);
    if (absoluto !== base && !absoluto.startsWith(`${base}${sep}`)) {
      throw new NotFoundException('Imagem não encontrada.');
    }
    return absoluto;
  }

  private async gravarLocal(relativo: string, conteudo: Buffer) {
    const absoluto = this.resolverLocal(relativo);
    await mkdir(dirname(absoluto), { recursive: true });
    await writeFile(absoluto, conteudo);
  }

  private lerLocal(relativo: string) {
    return readFile(this.resolverLocal(relativo));
  }

  private async removerArquivo(chaveS3: string | null, local: string | null) {
    if (chaveS3 && this.s3?.configurado) {
      await this.s3.excluirObjeto(chaveS3).catch(() => undefined);
    }
    if (local) {
      await unlink(this.resolverLocal(local)).catch(() => undefined);
    }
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

  private async publicarParaUsuario(usuarioId: string, evento: string, dados: unknown) {
    if (!this.tempoReal) return;
    await this.tempoReal.publicarParaUsuario(usuarioId, evento, dados);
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
