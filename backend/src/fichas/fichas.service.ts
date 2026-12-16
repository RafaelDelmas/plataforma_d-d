import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException, Optional } from '@nestjs/common';
import { isUUID } from 'class-validator';
import { and, desc, eq, isNotNull, or, sql } from 'drizzle-orm';
import { ServicoBanco } from '../banco/banco.module.js';
import { condicoes, convites, fichas, pericias, sessoesJogo, usuarios, type ItemInventario } from '../banco/esquema.js';
import { ServicoTempoReal } from '../tempo-real/tempo-real.service.js';
import { chaveDePericia, chavesPericias, normalizarConteudo } from './fichas.conteudo.js';
import {
  descreverMudancaAnotacoes,
  descreverMudancaFicha,
  descreverMudancaInventario,
  descreverMudancaMoedas,
  descreverMudancaPoder,
  descreverMudancaVida,
  type CategoriaEdicaoFicha,
} from './fichas.notificacoes.js';
import type { ConteudoFichaDto, CriarPericiaDto, ItemInventarioDto } from './fichas.dto.js';

const camposPublicosUsuario = { id: usuarios.id, name: usuarios.nome, email: usuarios.email, role: usuarios.perfil };
/** Janela de edição livre após o primeiro salvamento da ficha (mesmo fora de sessão). */
const JANELA_EDICAO_INICIAL_MS = 5 * 60 * 1000;

type LinhaFicha = typeof fichas.$inferSelect | undefined;

function limiteEdicaoInicial(linha: LinhaFicha) {
  if (!linha?.primeiroSalvoEm) return null;
  return new Date(linha.primeiroSalvoEm.getTime() + JANELA_EDICAO_INICIAL_MS);
}

function dentroDaJanelaInicial(linha: LinhaFicha, agora = Date.now()) {
  const limite = limiteEdicaoInicial(linha);
  return Boolean(limite && limite.getTime() > agora);
}

@Injectable()
export class ServicoFichas {
  constructor(
    private readonly servicoBanco: ServicoBanco,
    @Optional() private readonly tempoReal?: ServicoTempoReal,
  ) {}

  async obterPropria(usuarioId: string, admin = false) {
    const linha = await this.buscar(usuarioId);
    const sessaoAtiva = await this.sessaoAtiva(usuarioId);
    const limiteInicial = limiteEdicaoInicial(linha);
    const janelaInicialAberta = dentroDaJanelaInicial(linha);
    const minhasCondicoes = sessaoAtiva
      ? await this.servicoBanco.banco
          .select({
            id: condicoes.id,
            text: condicoes.texto,
            createdAt: condicoes.criadoEm,
            createdBy: condicoes.criadoPor,
          })
          .from(condicoes)
          .where(and(eq(condicoes.sessaoId, sessaoAtiva.id), eq(condicoes.usuarioId, usuarioId)))
          .orderBy(condicoes.criadoEm)
      : [];
    const hasSheet = Boolean(linha?.primeiroSalvoEm);
    return {
      content: normalizarConteudo(linha?.conteudo, await this.chavesPericiasCustom()),
      updatedAt: linha?.atualizadoEm ?? null,
      /** Sem ficha ainda: primeira criação liberada; depois vale a janela de 5 min, sessão ativa ou admin. */
      editable: admin || !hasSheet || janelaInicialAberta || Boolean(sessaoAtiva),
      hasSheet,
      firstSavedAt: linha?.primeiroSalvoEm ?? null,
      initialEditUntil: hasSheet ? limiteInicial : null,
      inInitialEditWindow: hasSheet && janelaInicialAberta,
      liveSession: sessaoAtiva,
      conditions: minhasCondicoes,
      pendingContent: linha?.conteudoPendente ?? null,
      pendingAt: linha?.pendenteEm ?? null,
    };
  }

  /**
   * Edição do jogador. O primeiro salvamento cria a ficha direto (sem aprovação)
   * e abre 5 minutos de edição livre; dentro dessa janela (ou para admin) grava
   * direto; fora dela só durante sessão ativa, quando entra como pendência.
   */
  async salvarPropria(usuarioId: string, conteudo: ConteudoFichaDto, admin = false) {
    const linha = await this.buscar(usuarioId);
    const agora = new Date();
    const chaves = await this.chavesPericiasCustom();
    const normalizado = normalizarConteudo(conteudo, chaves);
    const anterior = linha ? normalizarConteudo(linha.conteudo, chaves) : null;
    const alteracoes = anterior
      ? descreverMudancaFicha(anterior, normalizado)
      : ['Criou a ficha do personagem'];
    const primeiroSalvamento = !linha?.primeiroSalvoEm;

    if (primeiroSalvamento) {
      await this.servicoBanco.banco
        .insert(fichas)
        .values({
          usuarioId,
          conteudo: normalizado,
          conteudoPendente: null,
          pendenteEm: null,
          primeiroSalvoEm: agora,
          atualizadoEm: agora,
        })
        .onConflictDoUpdate({
          target: fichas.usuarioId,
          set: {
            conteudo: normalizado,
            conteudoPendente: null,
            pendenteEm: null,
            primeiroSalvoEm: agora,
            atualizadoEm: agora,
          },
        });
      await this.notificarMestreDaFicha(
        usuarioId,
        usuarioId,
        'ficha',
        'Ficha editada',
        alteracoes,
      );
      return {
        content: normalizado,
        updatedAt: agora,
        pendingAt: null,
        firstSave: true,
        savedDirectly: true,
        initialEditUntil: new Date(agora.getTime() + JANELA_EDICAO_INICIAL_MS),
      };
    }

    const janelaAberta = dentroDaJanelaInicial(linha, agora.getTime());
    if (admin || janelaAberta) {
      await this.servicoBanco.banco
        .update(fichas)
        .set({
          conteudo: normalizado,
          conteudoPendente: null,
          pendenteEm: null,
          atualizadoEm: agora,
        })
        .where(eq(fichas.usuarioId, usuarioId));
      await this.notificarMestreDaFicha(
        usuarioId,
        usuarioId,
        'ficha',
        'Ficha editada',
        alteracoes,
      );
      return {
        content: normalizado,
        updatedAt: agora,
        pendingAt: null,
        firstSave: false,
        savedDirectly: true,
        initialEditUntil: limiteEdicaoInicial(linha),
      };
    }

    if (!(await this.emSessaoAtiva(usuarioId))) {
      throw new ForbiddenException(
        'O prazo de edição inicial de 5 minutos terminou. A ficha agora só pode ser editada pelo administrador ou durante uma sessão ativa.',
      );
    }

    await this.servicoBanco.banco
      .update(fichas)
      .set({ conteudoPendente: normalizado, pendenteEm: agora })
      .where(eq(fichas.usuarioId, usuarioId));
    await this.notificarMestreDaFicha(
      usuarioId,
      usuarioId,
      'ficha',
      'Ficha editada',
      alteracoes,
      true,
    );
    return {
      pendingAt: agora,
      firstSave: false,
      savedDirectly: false,
      initialEditUntil: limiteEdicaoInicial(linha),
    };
  }

  async salvarAnotacoes(usuarioId: string, notas: string) {
    const linha = await this.buscar(usuarioId);
    const notasAnteriores = linha?.conteudo?.notes ?? '';
    const conteudo = normalizarConteudo(
      { ...(linha?.conteudo ?? {}), notes: notas },
      await this.chavesPericiasCustom(),
    );
    const resultado = await this.gravar(usuarioId, conteudo, false);
    await this.notificarMestreDaFicha(
      usuarioId,
      usuarioId,
      'anotacoes',
      'Anotações',
      descreverMudancaAnotacoes(notasAnteriores, conteudo.notes),
    );
    return resultado;
  }

  /** Vida do jogador: grava direto no conteúdo (é estado de combate) e publica ao vivo. */
  async atualizarVidaPropria(usuarioId: string, valor: number) {
    await this.exigirEdicao(usuarioId);
    return this.gravarVida(usuarioId, valor, usuarioId);
  }

  /** Vida aplicada pelo mestre: mesma gravação, com o solicitante no evento. */
  async atualizarVidaDeUsuario(usuarioId: string, valor: number, solicitanteId: string, edicaoLivre = false) {
    await this.buscarConta(usuarioId);
    if (!edicaoLivre) await this.exigirEdicao(usuarioId);
    return this.gravarVida(usuarioId, valor, solicitanteId);
  }

  /** Inventário do jogador: edição direta durante a sessão, sem passar pela aprovação. */
  async salvarInventarioProprio(usuarioId: string, inventario: ItemInventarioDto[]) {
    await this.exigirEdicao(usuarioId);
    return this.gravarInventario(usuarioId, inventario, usuarioId);
  }

  /** Moedas do jogador (ouro e prata): edição direta durante a sessão, sem aprovação. */
  async salvarMoedasPropria(usuarioId: string, moedas: { gold: number; silver: number }) {
    await this.exigirEdicao(usuarioId);
    const linha = await this.buscar(usuarioId);
    const moedasAnteriores = linha?.conteudo?.coins ?? { gold: 0, silver: 0 };
    const base = linha?.conteudo ?? normalizarConteudo({});
    const conteudo = normalizarConteudo(
      { ...base, coins: moedas },
      await this.chavesPericiasCustom(),
    );
    const agora = new Date();
    if (linha) {
      // Moedas são estado de jogo: não mexem na edição pendente da ficha.
      await this.servicoBanco.banco
        .update(fichas)
        .set({ conteudo, atualizadoEm: agora })
        .where(eq(fichas.usuarioId, usuarioId));
    } else {
      await this.servicoBanco.banco.insert(fichas).values({ usuarioId, conteudo });
    }
    await this.notificarMestreDaFicha(
      usuarioId,
      usuarioId,
      'moedas',
      'Moedas',
      descreverMudancaMoedas(moedasAnteriores, conteudo.coins),
    );
    return { coins: conteudo.coins, updatedAt: agora };
  }

  /**
   * Registra o uso (delta -1) ou a devolução (delta +1) de um uso de uma
   * magia/poder com limite controlado. Vale só durante a sessão ativa.
   */
  async ajustarUsoPoder(usuarioId: string, indice: number, delta: number) {
    await this.exigirEdicao(usuarioId);
    const linha = await this.buscar(usuarioId);
    if (!linha) throw new NotFoundException('Ficha não encontrada.');
    const conteudo = normalizarConteudo(linha.conteudo, await this.chavesPericiasCustom());
    if (!Number.isInteger(indice) || indice < 0 || indice >= conteudo.powers.length) {
      throw new NotFoundException('Magia ou poder não encontrado.');
    }
    const poder = conteudo.powers[indice];
    if (poder.usesMax === null || poder.usesLeft === null) {
      throw new ConflictException('Este poder não tem limite de usos registrado.');
    }
    if (delta < 0 && poder.usesLeft <= 0) {
      throw new ConflictException('Todos os usos deste poder já foram gastos.');
    }
    const usesLeft = Math.min(Math.max(poder.usesLeft + delta, 0), poder.usesMax);
    const atualizado = { ...poder, usesLeft };
    const novoConteudo = {
      ...conteudo,
      powers: conteudo.powers.map((outro, posicao) => (posicao === indice ? atualizado : outro)),
    };
    const agora = new Date();
    await this.servicoBanco.banco
      .update(fichas)
      .set({ conteudo: novoConteudo, atualizadoEm: agora })
      .where(eq(fichas.usuarioId, usuarioId));
    await this.notificarMestreDaFicha(
      usuarioId,
      usuarioId,
      'poder',
      'Magias e poderes',
      descreverMudancaPoder(atualizado.name, poder.usesLeft, usesLeft, poder.usesMax, delta),
    );
    return { index: indice, power: atualizado, updatedAt: agora };
  }

  /** Inventário aplicado pelo mestre (admin grava a qualquer momento). */
  async salvarInventarioDeUsuario(
    usuarioId: string,
    inventario: ItemInventarioDto[],
    solicitanteId: string,
    edicaoLivre = false,
  ) {
    await this.buscarConta(usuarioId);
    if (!edicaoLivre) await this.exigirEdicao(usuarioId);
    return this.gravarInventario(usuarioId, inventario, solicitanteId);
  }

  async listar() {
    const linhas = await this.servicoBanco.banco
      .select({
        userId: usuarios.id,
        name: usuarios.nome,
        email: usuarios.email,
        role: usuarios.perfil,
        updatedAt: fichas.atualizadoEm,
        pendenteEm: fichas.pendenteEm,
        primeiroSalvoEm: fichas.primeiroSalvoEm,
      })
      .from(usuarios)
      .leftJoin(fichas, eq(fichas.usuarioId, usuarios.id))
      .orderBy(desc(usuarios.criadoEm), desc(usuarios.id));

    return linhas.map(({ updatedAt, pendenteEm, primeiroSalvoEm, ...conta }) => ({
      ...conta,
      hasSheet: primeiroSalvoEm !== null,
      pending: pendenteEm !== null,
      updatedAt,
    }));
  }

  async obterDeUsuario(usuarioId: string, edicaoLivre = false) {
    const conta = await this.buscarConta(usuarioId);
    const linha = await this.buscar(usuarioId);
    const sessao = await this.sessaoAtiva(usuarioId);
    const hasSheet = Boolean(linha?.primeiroSalvoEm);
    return {
      user: conta,
      content: normalizarConteudo(linha?.conteudo, await this.chavesPericiasCustom()),
      updatedAt: linha?.atualizadoEm ?? null,
      editable: edicaoLivre || Boolean(sessao),
      hasSheet,
      firstSavedAt: linha?.primeiroSalvoEm ?? null,
      initialEditUntil: hasSheet ? limiteEdicaoInicial(linha) : null,
      liveSession: sessao,
      pendingContent: linha?.conteudoPendente ?? null,
      pendingAt: linha?.pendenteEm ?? null,
    };
  }

  /** Edição direta do mestre: grava na hora e descarta pendência. `edicaoLivre` libera fora de sessão (admin). */
  async salvarDeUsuario(usuarioId: string, conteudo: ConteudoFichaDto, edicaoLivre = false) {
    await this.buscarConta(usuarioId);
    if (!edicaoLivre) await this.exigirEdicao(usuarioId);
    return this.gravar(usuarioId, conteudo);
  }

  async aprovar(usuarioId: string) {
    await this.buscarConta(usuarioId);
    const linha = await this.buscar(usuarioId);
    if (!linha || !linha.conteudoPendente || !linha.pendenteEm) {
      throw new ConflictException('Não há edição pendente para este usuário.');
    }
    const agora = new Date();
    await this.servicoBanco.banco
      .update(fichas)
      .set({
        conteudo: linha.conteudoPendente,
        atualizadoEm: agora,
        conteudoPendente: null,
        pendenteEm: null,
      })
      .where(eq(fichas.usuarioId, usuarioId));
    return { updatedAt: agora, approved: true };
  }

  async rejeitar(usuarioId: string) {
    await this.buscarConta(usuarioId);
    const linha = await this.buscar(usuarioId);
    if (!linha || !linha.pendenteEm) {
      throw new ConflictException('Não há edição pendente para este usuário.');
    }
    await this.servicoBanco.banco
      .update(fichas)
      .set({ conteudoPendente: null, pendenteEm: null })
      .where(eq(fichas.usuarioId, usuarioId));
    return { rejected: true };
  }

  private async buscar(usuarioId: string) {
    const [linha] = await this.servicoBanco.banco
      .select()
      .from(fichas)
      .where(eq(fichas.usuarioId, usuarioId))
      .limit(1);
    return linha;
  }

  private async buscarConta(usuarioId: string) {
    if (!isUUID(usuarioId)) throw new NotFoundException('Usuário não encontrado.');
    const [conta] = await this.servicoBanco.banco
      .select(camposPublicosUsuario)
      .from(usuarios)
      .where(eq(usuarios.id, usuarioId))
      .limit(1);
    if (!conta) throw new NotFoundException('Usuário não encontrado.');
    return conta;
  }

  private async sessaoAtiva(usuarioId: string) {
    const [linha] = await this.servicoBanco.banco
      .select({ id: sessoesJogo.id, name: sessoesJogo.nome, adventureId: sessoesJogo.aventuraId })
      .from(sessoesJogo)
      .leftJoin(convites, and(
        eq(convites.sessaoId, sessoesJogo.id),
        eq(convites.usuarioId, usuarioId),
        eq(convites.status, 'accepted'),
      ))
      .where(and(
        eq(sessoesJogo.status, 'active'),
        or(eq(sessoesJogo.donoId, usuarioId), isNotNull(convites.id)),
      ))
      .limit(1);
    return linha ?? null;
  }

  private async emSessaoAtiva(usuarioId: string) {
    return Boolean(await this.sessaoAtiva(usuarioId));
  }

  private async exigirEdicao(usuarioId: string) {
    if (!(await this.emSessaoAtiva(usuarioId))) {
      throw new ForbiddenException('A edição da ficha está liberada apenas durante uma sessão em andamento.');
    }
  }

  private async gravarVida(usuarioId: string, valor: number, solicitanteId: string) {
    const linha = await this.buscar(usuarioId);
    if (!linha) throw new NotFoundException('Ficha não encontrada.');

    const maximo = Math.max(linha.conteudo.hitPoints.maximum, 0);
    const atual = Math.min(Math.max(valor, 0), maximo || 999);
    const hitPointsAnteriores = linha.conteudo.hitPoints;
    const hitPoints = { ...hitPointsAnteriores, current: atual };
    const novoConteudo = { ...linha.conteudo, hitPoints };
    const agora = new Date();

    await this.servicoBanco.banco
      .update(fichas)
      .set({ conteudo: novoConteudo, atualizadoEm: agora })
      .where(eq(fichas.usuarioId, usuarioId));

    const conta = await this.buscarConta(usuarioId);
    await this.publicarVida(usuarioId, conta.name, solicitanteId, hitPoints);
    await this.notificarMestreDaFicha(
      usuarioId,
      solicitanteId,
      'vida',
      'Pontos de vida',
      descreverMudancaVida(hitPointsAnteriores, hitPoints),
    );
    return { hitPoints, updatedAt: agora };
  }

  private async publicarVida(
    usuarioId: string,
    nome: string,
    solicitanteId: string,
    hitPoints: { current: number; maximum: number },
  ) {
    if (!this.tempoReal) return;
    const { banco } = this.servicoBanco;

    const ativas = await banco
      .select({ sessaoId: sessoesJogo.id })
      .from(sessoesJogo)
      .leftJoin(convites, and(
        eq(convites.sessaoId, sessoesJogo.id),
        eq(convites.usuarioId, usuarioId),
        eq(convites.status, 'accepted'),
      ))
      .where(and(
        eq(sessoesJogo.status, 'active'),
        or(eq(sessoesJogo.donoId, usuarioId), isNotNull(convites.id)),
      ));

    for (const { sessaoId } of ativas) {
      const membros = await banco
        .select({ id: convites.usuarioId })
        .from(convites)
        .where(and(eq(convites.sessaoId, sessaoId), eq(convites.status, 'accepted')));
      const [dono] = await banco
        .select({ ownerId: sessoesJogo.donoId })
        .from(sessoesJogo)
        .where(eq(sessoesJogo.id, sessaoId))
        .limit(1);

      const destinos = new Set(membros.map((membro) => membro.id));
      if (dono) destinos.add(dono.ownerId);

      const dados = {
        sessaoId,
        usuarioId,
        nome,
        current: hitPoints.current,
        maximum: hitPoints.maximum,
        por: solicitanteId,
      };
      await Promise.all(
        [...destinos].map((destino) => this.tempoReal!.publicarParaUsuario(destino, 'mesa:vida', dados)),
      );
    }
  }

  private async gravarInventario(
    usuarioId: string,
    inventario: ItemInventarioDto[],
    solicitanteId: string,
  ) {
    const linha = await this.buscar(usuarioId);
    const inventarioAnterior = linha?.conteudo?.inventory ?? [];
    const base = linha?.conteudo ?? normalizarConteudo({});
    const conteudo = normalizarConteudo(
      { ...base, inventory: inventario },
      await this.chavesPericiasCustom(),
    );
    const agora = new Date();

    if (linha) {
      // A edição de itens é estado de jogo: não mexe na edição pendente da ficha.
      await this.servicoBanco.banco
        .update(fichas)
        .set({ conteudo, atualizadoEm: agora })
        .where(eq(fichas.usuarioId, usuarioId));
    } else {
      await this.servicoBanco.banco.insert(fichas).values({ usuarioId, conteudo });
    }

    const conta = await this.buscarConta(usuarioId);
    await this.publicarInventario(usuarioId, conta.name, solicitanteId, conteudo.inventory);
    await this.notificarMestreDaFicha(
      usuarioId,
      solicitanteId,
      'inventario',
      'Inventário',
      descreverMudancaInventario(inventarioAnterior, conteudo.inventory),
    );
    return { inventory: conteudo.inventory, updatedAt: agora };
  }

  /**
   * Avisa o mestre da sessão ativa quando o próprio jogador altera a ficha.
   * Edições feitas pelo mestre/admin não geram notificação para o próprio mestre.
   */
  private async notificarMestreDaFicha(
    usuarioId: string,
    solicitanteId: string,
    categoria: CategoriaEdicaoFicha,
    titulo: string,
    alteracoes: string[],
    pendente = false,
  ) {
    if (!this.tempoReal) return;
    if (solicitanteId !== usuarioId) return;
    if (alteracoes.length === 0) return;

    const { banco } = this.servicoBanco;
    const ativas = await banco
      .select({ sessaoId: sessoesJogo.id, donoId: sessoesJogo.donoId })
      .from(sessoesJogo)
      .leftJoin(convites, and(
        eq(convites.sessaoId, sessoesJogo.id),
        eq(convites.usuarioId, usuarioId),
        eq(convites.status, 'accepted'),
      ))
      .where(and(
        eq(sessoesJogo.status, 'active'),
        or(eq(sessoesJogo.donoId, usuarioId), isNotNull(convites.id)),
      ));

    const sessoesDoMestre = ativas.filter((sessao) => sessao.donoId !== usuarioId);
    if (sessoesDoMestre.length === 0) return;

    const conta = await this.buscarConta(usuarioId);
    let listaAlteracoes = alteracoes.slice(0, 12);
    if (alteracoes.length > 12) {
      listaAlteracoes = [
        ...listaAlteracoes,
        `… e mais ${alteracoes.length - 12} ${alteracoes.length - 12 === 1 ? 'alteração' : 'alterações'}`,
      ];
    }
    const criadoEm = new Date().toISOString();

    await Promise.all(
      sessoesDoMestre.map((sessao) => this.tempoReal!.publicarParaUsuario(
        sessao.donoId,
        'mesa:ficha-editada',
        {
          sessaoId: sessao.sessaoId,
          usuarioId,
          nome: conta.name,
          categoria,
          titulo,
          alteracoes: listaAlteracoes,
          pendente,
          criadoEm,
          por: solicitanteId,
        },
      )),
    );
  }

  private async publicarInventario(
    usuarioId: string,
    nome: string,
    solicitanteId: string,
    inventory: ItemInventario[],
  ) {
    if (!this.tempoReal) return;
    const { banco } = this.servicoBanco;

    const ativas = await banco
      .select({ sessaoId: sessoesJogo.id })
      .from(sessoesJogo)
      .leftJoin(convites, and(
        eq(convites.sessaoId, sessoesJogo.id),
        eq(convites.usuarioId, usuarioId),
        eq(convites.status, 'accepted'),
      ))
      .where(and(
        eq(sessoesJogo.status, 'active'),
        or(eq(sessoesJogo.donoId, usuarioId), isNotNull(convites.id)),
      ));

    for (const { sessaoId } of ativas) {
      const membros = await banco
        .select({ id: convites.usuarioId })
        .from(convites)
        .where(and(eq(convites.sessaoId, sessaoId), eq(convites.status, 'accepted')));
      const [dono] = await banco
        .select({ ownerId: sessoesJogo.donoId })
        .from(sessoesJogo)
        .where(eq(sessoesJogo.id, sessaoId))
        .limit(1);

      const destinos = new Set(membros.map((membro) => membro.id));
      if (dono) destinos.add(dono.ownerId);

      const dados = { sessaoId, usuarioId, nome, inventory, por: solicitanteId };
      await Promise.all(
        [...destinos].map((destino) => this.tempoReal!.publicarParaUsuario(destino, 'mesa:inventario', dados)),
      );
    }
  }

  private async gravar(usuarioId: string, conteudo: ConteudoFichaDto, marcarSalvamento = true) {
    const agora = new Date();
    const normalizado = normalizarConteudo(conteudo, await this.chavesPericiasCustom());
    const valoresInsercao = {
      usuarioId,
      conteudo: normalizado,
      conteudoPendente: null,
      pendenteEm: null,
      atualizadoEm: agora,
      ...(marcarSalvamento ? { primeiroSalvoEm: agora } : {}),
    };
    const atualizacao = {
      conteudo: normalizado,
      conteudoPendente: null,
      pendenteEm: null,
      atualizadoEm: agora,
      ...(marcarSalvamento
        ? { primeiroSalvoEm: sql`coalesce(${fichas.primeiroSalvoEm}, ${agora})` }
        : {}),
    };
    const [linha] = await this.servicoBanco.banco
      .insert(fichas)
      .values(valoresInsercao)
      .onConflictDoUpdate({
        target: fichas.usuarioId,
        set: atualizacao,
      })
      .returning({ updatedAt: fichas.atualizadoEm });
    return { content: normalizado, updatedAt: linha.updatedAt };
  }

  /** Perícias criadas pelo administrador, mescladas às perícias padrão da ficha. */
  async listarPericias() {
    return this.servicoBanco.banco
      .select({
        id: pericias.id,
        key: pericias.chave,
        name: pericias.nome,
        ability: pericias.atributo,
      })
      .from(pericias)
      .orderBy(pericias.nome);
  }

  async criarPericia(dados: CriarPericiaDto) {
    const nome = dados.name.trim();
    const existentes = await this.servicoBanco.banco
      .select({ chave: pericias.chave, nome: pericias.nome })
      .from(pericias);

    if (existentes.length >= 43) {
      throw new ConflictException('Limite de perícias personalizadas atingido (43).');
    }
    if (existentes.some((outra) => outra.nome.toLowerCase() === nome.toLowerCase())) {
      throw new ConflictException('Já existe uma perícia com esse nome.');
    }

    const base = chaveDePericia(nome);
    if (!base) throw new BadRequestException('Informe um nome com letras ou números para a perícia.');

    const usadas = new Set<string>([...chavesPericias, ...existentes.map((outra) => outra.chave)]);
    let chave = base;
    for (let sufixo = 2; usadas.has(chave); sufixo += 1) chave = `${base}${sufixo}`;

    const [criada] = await this.servicoBanco.banco
      .insert(pericias)
      .values({ chave, nome, atributo: dados.ability })
      .returning({
        id: pericias.id,
        key: pericias.chave,
        name: pericias.nome,
        ability: pericias.atributo,
      });
    return criada;
  }

  async excluirPericia(periciaId: string) {
    if (!isUUID(periciaId)) throw new NotFoundException('Perícia não encontrada.');
    const removidas = await this.servicoBanco.banco
      .delete(pericias)
      .where(eq(pericias.id, periciaId))
      .returning({ id: pericias.id });
    if (removidas.length === 0) throw new NotFoundException('Perícia não encontrada.');
    return { deleted: true };
  }

  private async chavesPericiasCustom() {
    const linhas = await this.servicoBanco.banco.select({ chave: pericias.chave }).from(pericias);
    return linhas.map((linha) => linha.chave);
  }
}
