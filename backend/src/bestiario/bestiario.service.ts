import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { isUUID } from 'class-validator';
import { ServicoBanco } from '../banco/banco.module.js';
import { criaturasBestiario } from '../banco/esquema.js';
import type { CriarCriaturaDto } from './bestiario.dto.js';

const colunasCriatura = {
  id: criaturasBestiario.id,
  name: criaturasBestiario.nome,
  category: criaturasBestiario.categoria,
  cr: criaturasBestiario.cr,
  ca: criaturasBestiario.ca,
  hp: criaturasBestiario.hp,
  attack: criaturasBestiario.ataque,
  note: criaturasBestiario.nota,
  createdAt: criaturasBestiario.criadoEm,
};

@Injectable()
export class ServicoBestiario {
  constructor(private readonly servicoBanco: ServicoBanco) {}

  async listar() {
    const linhas = await this.servicoBanco.banco
      .select(colunasCriatura)
      .from(criaturasBestiario)
      .orderBy(criaturasBestiario.nome);
    return linhas;
  }

  async criar(dados: CriarCriaturaDto) {
    await this.exigirNomeLivre(dados.name);
    const [criada] = await this.servicoBanco.banco
      .insert(criaturasBestiario)
      .values({
        nome: dados.name.trim(),
        categoria: dados.category,
        cr: dados.cr,
        ca: dados.ca,
        hp: dados.hp.trim(),
        ataque: dados.attack.trim(),
        nota: dados.note.trim(),
      })
      .returning(colunasCriatura);
    return criada;
  }

  async atualizar(criaturaId: string, dados: CriarCriaturaDto) {
    if (!isUUID(criaturaId)) throw new NotFoundException('Criatura não encontrada.');
    await this.exigirNomeLivre(dados.name, criaturaId);
    const [atualizada] = await this.servicoBanco.banco
      .update(criaturasBestiario)
      .set({
        nome: dados.name.trim(),
        categoria: dados.category,
        cr: dados.cr,
        ca: dados.ca,
        hp: dados.hp.trim(),
        ataque: dados.attack.trim(),
        nota: dados.note.trim(),
      })
      .where(eq(criaturasBestiario.id, criaturaId))
      .returning(colunasCriatura);
    if (!atualizada) throw new NotFoundException('Criatura não encontrada.');
    return atualizada;
  }

  async excluir(criaturaId: string) {
    if (!isUUID(criaturaId)) throw new NotFoundException('Criatura não encontrada.');
    const removidas = await this.servicoBanco.banco
      .delete(criaturasBestiario)
      .where(eq(criaturasBestiario.id, criaturaId))
      .returning({ id: criaturasBestiario.id });
    if (removidas.length === 0) throw new NotFoundException('Criatura não encontrada.');
    return { deleted: true };
  }

  private async exigirNomeLivre(nome: string, ignorandoId?: string) {
    const alvo = nome.trim().toLowerCase();
    const existentes = await this.servicoBanco.banco
      .select({ id: criaturasBestiario.id, nome: criaturasBestiario.nome })
      .from(criaturasBestiario);
    const duplicada = existentes.some(
      (outra) => outra.id !== ignorandoId && outra.nome.trim().toLowerCase() === alvo,
    );
    if (duplicada) throw new ConflictException('Já existe uma criatura com esse nome.');
  }
}
