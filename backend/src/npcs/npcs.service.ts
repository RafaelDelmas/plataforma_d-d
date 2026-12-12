import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { isUUID } from 'class-validator';
import { and, desc, eq, inArray, or } from 'drizzle-orm';
import { ServicoBanco } from '../banco/banco.module.js';
import { aventuras, fichasNpc, npcsAventura, pericias, relacoesNpc } from '../banco/esquema.js';
import { conteudoPadrao, normalizarConteudo } from '../fichas/fichas.conteudo.js';
import type {
  AtualizarMetadadosNpcDto,
  AtualizarNpcDto,
  CriarNpcDto,
  CriarRelacaoNpcDto,
  DuplicarNpcDto,
} from './npcs.dto.js';

const colunasNpc = {
  id: fichasNpc.id,
  name: fichasNpc.nome,
  kind: fichasNpc.tipo,
  content: fichasNpc.conteudo,
  createdAt: fichasNpc.criadoEm,
  updatedAt: fichasNpc.atualizadoEm,
};

@Injectable()
export class ServicoNpcs {
  constructor(private readonly servicoBanco: ServicoBanco) {}

  async listar(usuarioId: string) {
    const { banco } = this.servicoBanco;
    const lista = await banco
      .select(colunasNpc)
      .from(fichasNpc)
      .where(eq(fichasNpc.usuarioId, usuarioId))
      .orderBy(desc(fichasNpc.atualizadoEm));

    if (lista.length === 0) return [];

    const vinculos = await banco
      .select({ npcId: npcsAventura.npcId })
      .from(npcsAventura)
      .where(inArray(npcsAventura.npcId, lista.map((npc) => npc.id)));

    const contagem = new Map<string, number>();
    for (const vinculo of vinculos) {
      contagem.set(vinculo.npcId, (contagem.get(vinculo.npcId) ?? 0) + 1);
    }

    const chaves = await this.chavesPericiasCustom();
    return lista.map((npc) => ({
      ...npc,
      content: normalizarConteudo(npc.content, chaves),
      adventureCount: contagem.get(npc.id) ?? 0,
    }));
  }

  async obter(usuarioId: string, npcId: string) {
    const npc = await this.exigirNpc(usuarioId, npcId);
    const adventures = await this.aventurasDoNpc(npcId);
    const relations = await this.relacoesDoNpc(npcId);
    return {
      ...npc,
      content: normalizarConteudo(npc.content, await this.chavesPericiasCustom()),
      adventures,
      adventureCount: adventures.length,
      relations,
    };
  }

  async criar(usuarioId: string, dados: CriarNpcDto) {
    const nome = dados.name.trim();
    const conteudo = { ...conteudoPadrao(), characterName: nome };

    if (dados.adventureId) await this.exigirAventura(usuarioId, dados.adventureId);

    const [npc] = await this.servicoBanco.banco
      .insert(fichasNpc)
      .values({ usuarioId, nome, tipo: dados.kind, conteudo })
      .returning(colunasNpc);

    let adventureCount = 0;
    if (dados.adventureId) {
      await this.servicoBanco.banco
        .insert(npcsAventura)
        .values({ aventuraId: dados.adventureId, npcId: npc.id })
        .onConflictDoNothing();
      adventureCount = 1;
    }

    return { ...npc, adventureCount };
  }

  async atualizar(usuarioId: string, npcId: string, dados: AtualizarNpcDto) {
    const atual = await this.exigirNpc(usuarioId, npcId);
    const conteudo = normalizarConteudo(dados.content, await this.chavesPericiasCustom());
    const nome = (conteudo.characterName.trim() || dados.name.trim() || atual.name).slice(0, 120);
    // Mantém o nome exibido na ficha igual ao nome usado na biblioteca e nas aventuras.
    conteudo.characterName = nome;

    const [npc] = await this.servicoBanco.banco
      .update(fichasNpc)
      .set({ nome, tipo: dados.kind, conteudo, atualizadoEm: new Date() })
      .where(and(eq(fichasNpc.id, npcId), eq(fichasNpc.usuarioId, usuarioId)))
      .returning(colunasNpc);

    return npc;
  }

  async atualizarMetadados(usuarioId: string, npcId: string, dados: AtualizarMetadadosNpcDto) {
    const atual = await this.exigirNpc(usuarioId, npcId);

    const campos: { nome?: string; tipo?: AtualizarMetadadosNpcDto['kind']; conteudo?: typeof atual.content } = {};
    if (dados.name !== undefined) {
      const nome = dados.name.trim();
      campos.nome = nome;
      campos.conteudo = { ...atual.content, characterName: nome };
    }
    if (dados.kind !== undefined) campos.tipo = dados.kind;
    if (Object.keys(campos).length === 0) return this.obter(usuarioId, npcId);

    const [npc] = await this.servicoBanco.banco
      .update(fichasNpc)
      .set({ ...campos, atualizadoEm: new Date() })
      .where(and(eq(fichasNpc.id, npcId), eq(fichasNpc.usuarioId, usuarioId)))
      .returning(colunasNpc);

    return npc;
  }

  async excluir(usuarioId: string, npcId: string) {
    await this.exigirNpc(usuarioId, npcId);
    await this.servicoBanco.banco
      .delete(fichasNpc)
      .where(and(eq(fichasNpc.id, npcId), eq(fichasNpc.usuarioId, usuarioId)));
    return { removed: true };
  }

  async duplicar(usuarioId: string, npcId: string, dados: DuplicarNpcDto) {
    const original = await this.exigirNpc(usuarioId, npcId);
    const nome = (dados.name?.trim() || `${original.name} (cópia)`).slice(0, 120);

    if (dados.adventureId) await this.exigirAventura(usuarioId, dados.adventureId);

    const [copia] = await this.servicoBanco.banco
      .insert(fichasNpc)
      .values({
        usuarioId,
        nome,
        tipo: original.kind,
        conteudo: { ...original.content, characterName: nome },
      })
      .returning(colunasNpc);

    let adventureCount = 0;
    if (dados.adventureId) {
      await this.servicoBanco.banco
        .insert(npcsAventura)
        .values({ aventuraId: dados.adventureId, npcId: copia.id })
        .onConflictDoNothing();
      adventureCount = 1;
    }

    return { ...copia, adventureCount };
  }

  async listarDaAventura(usuarioId: string, aventuraId: string) {
    await this.exigirAventura(usuarioId, aventuraId);

    const lista = await this.servicoBanco.banco
      .select({ ...colunasNpc, linkedAt: npcsAventura.criadoEm })
      .from(npcsAventura)
      .innerJoin(fichasNpc, eq(npcsAventura.npcId, fichasNpc.id))
      .where(and(eq(npcsAventura.aventuraId, aventuraId), eq(fichasNpc.usuarioId, usuarioId)))
      .orderBy(fichasNpc.nome);

    const chaves = await this.chavesPericiasCustom();
    return lista.map((npc) => ({
      ...npc,
      content: normalizarConteudo(npc.content, chaves),
      adventureCount: 0,
    }));
  }

  async vincular(usuarioId: string, aventuraId: string, npcId: string) {
    await this.exigirNpc(usuarioId, npcId);
    await this.exigirAventura(usuarioId, aventuraId);

    const inseridos = await this.servicoBanco.banco
      .insert(npcsAventura)
      .values({ aventuraId, npcId })
      .onConflictDoNothing()
      .returning({ npcId: npcsAventura.npcId });

    if (inseridos.length === 0) {
      throw new ConflictException('Este NPC já está vinculado à aventura.');
    }
    return { linked: true, npcId };
  }

  async desvincular(usuarioId: string, aventuraId: string, npcId: string) {
    await this.exigirAventura(usuarioId, aventuraId);
    if (!isUUID(npcId)) throw new NotFoundException('Vínculo não encontrado.');

    const removidos = await this.servicoBanco.banco
      .delete(npcsAventura)
      .where(and(eq(npcsAventura.aventuraId, aventuraId), eq(npcsAventura.npcId, npcId)))
      .returning({ npcId: npcsAventura.npcId });

    if (removidos.length === 0) throw new NotFoundException('Vínculo não encontrado.');
    return { removed: true };
  }

  async adicionarRelacao(usuarioId: string, npcId: string, dados: CriarRelacaoNpcDto) {
    await this.exigirNpc(usuarioId, npcId);
    if (dados.relatedNpcId === npcId) {
      throw new ConflictException('Uma ficha não pode se relacionar consigo mesma.');
    }
    const relacionado = await this.exigirNpc(usuarioId, dados.relatedNpcId);

    // Um par de fichas tem no máximo uma relação, em qualquer direção.
    const existentes = await this.servicoBanco.banco
      .select({ id: relacoesNpc.id })
      .from(relacoesNpc)
      .where(or(
        and(eq(relacoesNpc.npcId, npcId), eq(relacoesNpc.relacionadoId, dados.relatedNpcId)),
        and(eq(relacoesNpc.npcId, dados.relatedNpcId), eq(relacoesNpc.relacionadoId, npcId)),
      ))
      .limit(1);
    if (existentes.length > 0) {
      throw new ConflictException('Já existe uma relação entre estas fichas.');
    }

    const [relacao] = await this.servicoBanco.banco
      .insert(relacoesNpc)
      .values({ npcId, relacionadoId: dados.relatedNpcId, tipo: dados.kind })
      .returning({ id: relacoesNpc.id, kind: relacoesNpc.tipo });

    return {
      ...relacao,
      direction: 'outgoing' as const,
      npc: { id: relacionado.id, name: relacionado.name, kind: relacionado.kind },
    };
  }

  async excluirRelacao(usuarioId: string, npcId: string, relacaoId: string) {
    await this.exigirNpc(usuarioId, npcId);
    if (!isUUID(relacaoId)) throw new NotFoundException('Relação não encontrada.');

    const removidas = await this.servicoBanco.banco
      .delete(relacoesNpc)
      .where(and(
        eq(relacoesNpc.id, relacaoId),
        or(eq(relacoesNpc.npcId, npcId), eq(relacoesNpc.relacionadoId, npcId)),
      ))
      .returning({ id: relacoesNpc.id });

    if (removidas.length === 0) throw new NotFoundException('Relação não encontrada.');
    return { removed: true };
  }

  private async relacoesDoNpc(npcId: string) {
    const { banco } = this.servicoBanco;
    const saida = await banco
      .select({
        id: relacoesNpc.id,
        kind: relacoesNpc.tipo,
        npcId: fichasNpc.id,
        name: fichasNpc.nome,
        npcKind: fichasNpc.tipo,
      })
      .from(relacoesNpc)
      .innerJoin(fichasNpc, eq(relacoesNpc.relacionadoId, fichasNpc.id))
      .where(eq(relacoesNpc.npcId, npcId))
      .orderBy(fichasNpc.nome);

    const entrada = await banco
      .select({
        id: relacoesNpc.id,
        kind: relacoesNpc.tipo,
        npcId: fichasNpc.id,
        name: fichasNpc.nome,
        npcKind: fichasNpc.tipo,
      })
      .from(relacoesNpc)
      .innerJoin(fichasNpc, eq(relacoesNpc.npcId, fichasNpc.id))
      .where(eq(relacoesNpc.relacionadoId, npcId))
      .orderBy(fichasNpc.nome);

    return [
      ...saida.map((relacao) => ({
        id: relacao.id,
        kind: relacao.kind,
        direction: 'outgoing' as const,
        npc: { id: relacao.npcId, name: relacao.name, kind: relacao.npcKind },
      })),
      ...entrada.map((relacao) => ({
        id: relacao.id,
        kind: relacao.kind,
        direction: 'incoming' as const,
        npc: { id: relacao.npcId, name: relacao.name, kind: relacao.npcKind },
      })),
    ];
  }

  private aventurasDoNpc(npcId: string) {
    return this.servicoBanco.banco
      .select({ id: aventuras.id, name: aventuras.nome })
      .from(npcsAventura)
      .innerJoin(aventuras, eq(npcsAventura.aventuraId, aventuras.id))
      .where(eq(npcsAventura.npcId, npcId))
      .orderBy(aventuras.nome);
  }

  private async exigirNpc(usuarioId: string, npcId: string) {
    if (!isUUID(npcId)) throw new NotFoundException('NPC não encontrado.');
    const [npc] = await this.servicoBanco.banco
      .select(colunasNpc)
      .from(fichasNpc)
      .where(and(eq(fichasNpc.id, npcId), eq(fichasNpc.usuarioId, usuarioId)))
      .limit(1);
    if (!npc) throw new NotFoundException('NPC não encontrado.');
    return npc;
  }

  private async exigirAventura(usuarioId: string, aventuraId: string) {
    if (!isUUID(aventuraId)) throw new NotFoundException('Aventura não encontrada.');
    const [aventura] = await this.servicoBanco.banco
      .select({ id: aventuras.id })
      .from(aventuras)
      .where(and(eq(aventuras.id, aventuraId), eq(aventuras.usuarioId, usuarioId)))
      .limit(1);
    if (!aventura) throw new NotFoundException('Aventura não encontrada.');
    return aventura;
  }

  private async chavesPericiasCustom() {
    const linhas = await this.servicoBanco.banco.select({ chave: pericias.chave }).from(pericias);
    return linhas.map((linha) => linha.chave);
  }
}
