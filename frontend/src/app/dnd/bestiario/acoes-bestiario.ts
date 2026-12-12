'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requisitarApi } from '../../../infraestrutura/api';
import { obterTokenSessao } from '../../../infraestrutura/sessao';
import { categoriasBestiario } from '../dados-bestiario';

export type EstadoBestiario = { situacao: 'inicial' | 'sucesso' | 'erro'; mensagem: string };

const CAMINHO = '/dnd/bestiario';

function lerTexto(formulario: FormData, chave: string) {
  const bruto = formulario.get(chave);
  return typeof bruto === 'string' ? bruto : '';
}

async function mensagemDaResposta(resposta: Response | null, padrao: string) {
  if (!resposta) return padrao;
  const corpo = await resposta.json().catch(() => null) as { message?: string | string[] } | null;
  if (!corpo?.message) return padrao;
  return Array.isArray(corpo.message) ? corpo.message.join(' ') : corpo.message;
}

function comErro(mensagem: string): never {
  redirect(`${CAMINHO}?erro=${encodeURIComponent(mensagem)}`);
}

function lerCriatura(formulario: FormData):
  | { erro: string }
  | { nome: string; category: string; cr: number; ca: number; hp: string; attack: string; note: string } {
  const nome = lerTexto(formulario, 'name').trim();
  const category = lerTexto(formulario, 'category');
  const cr = Number(lerTexto(formulario, 'cr').replace(',', '.'));
  const ca = Number(lerTexto(formulario, 'ca'));
  const hp = lerTexto(formulario, 'hp').trim();
  const attack = lerTexto(formulario, 'attack').trim();
  const note = lerTexto(formulario, 'note').trim();

  if (!nome || nome.length > 120) return { erro: 'Informe um nome de até 120 caracteres.' };
  if (!categoriasBestiario.includes(category as (typeof categoriasBestiario)[number])) {
    return { erro: 'Escolha uma categoria válida.' };
  }
  if (!Number.isFinite(cr) || cr < 0 || cr > 99) return { erro: 'CR inválido (use 0 a 99, ex.: 0.25).' };
  if (!Number.isInteger(ca) || ca < 0 || ca > 999) return { erro: 'CA inválido (use um número de 0 a 999).' };
  if (!hp || hp.length > 60) return { erro: 'Informe a vida (até 60 caracteres).' };
  if (!attack || attack.length > 120) return { erro: 'Informe o ataque (até 120 caracteres).' };
  if (note.length > 300) return { erro: 'A nota pode ter no máximo 300 caracteres.' };

  return { nome, category, cr, ca, hp, attack, note };
}

export async function salvarCriatura(_estado: EstadoBestiario, formulario: FormData): Promise<EstadoBestiario> {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');

  const id = lerTexto(formulario, 'id');
  const criatura = lerCriatura(formulario);
  if ('erro' in criatura) return { situacao: 'erro', mensagem: criatura.erro };

  const resposta = await requisitarApi(id ? `/bestiary/${encodeURIComponent(id)}` : '/bestiary', {
    method: id ? 'PUT' : 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: criatura.nome,
      category: criatura.category,
      cr: criatura.cr,
      ca: criatura.ca,
      hp: criatura.hp,
      attack: criatura.attack,
      note: criatura.note,
    }),
  }, token).catch(() => null);
  if (resposta?.status === 401) redirect('/login');
  if (!resposta?.ok) {
    return { situacao: 'erro', mensagem: await mensagemDaResposta(resposta, 'Não foi possível salvar a criatura.') };
  }

  revalidatePath(CAMINHO);
  return { situacao: 'sucesso', mensagem: 'Criatura salva.' };
}

export async function excluirCriatura(formulario: FormData) {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');

  const id = lerTexto(formulario, 'id');
  if (!id) comErro('Criatura inválida.');

  const resposta = await requisitarApi(`/bestiary/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  }, token).catch(() => null);
  if (resposta?.status === 401) redirect('/login');
  if (!resposta?.ok) comErro(await mensagemDaResposta(resposta, 'Não foi possível excluir a criatura.'));

  revalidatePath(CAMINHO);
}
