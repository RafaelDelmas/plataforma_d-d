'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requisitarApi } from '../../../infraestrutura/api';
import { obterTokenSessao } from '../../../infraestrutura/sessao';

export type EstadoItemCatalogo = { situacao: 'inicial' | 'sucesso' | 'erro'; mensagem: string };

function lerTexto(formulario: FormData, chave: string) {
  const bruto = formulario.get(chave);
  return typeof bruto === 'string' ? bruto : '';
}

function caminhoCatalogo(aventuraId: string) {
  return `/dnd/aventuras/${encodeURIComponent(aventuraId)}/catalogo`;
}

async function mensagemDaResposta(resposta: Response | null, padrao: string) {
  if (!resposta) return padrao;
  const corpo = await resposta.json().catch(() => null) as { message?: string | string[] } | null;
  if (!corpo?.message) return padrao;
  return Array.isArray(corpo.message) ? corpo.message.join(' ') : corpo.message;
}

function comErro(aventuraId: string, mensagem: string): never {
  const base = aventuraId ? caminhoCatalogo(aventuraId) : '/dnd/aventuras';
  redirect(`${base}?erro=${encodeURIComponent(mensagem)}`);
}

type DadosItem = {
  name: string;
  category: string;
  description: string;
  damage: string;
  defense: number;
  value: string;
  icon: string;
};

function lerItem(formulario: FormData): { erro: string } | DadosItem {
  const name = lerTexto(formulario, 'name').trim();
  const category = lerTexto(formulario, 'category').trim() || 'outro';
  const description = lerTexto(formulario, 'description').trim();
  const damage = lerTexto(formulario, 'damage').trim();
  const brutoDefense = lerTexto(formulario, 'defense').trim();
  const value = lerTexto(formulario, 'value').trim();
  const icon = lerTexto(formulario, 'icon').trim();

  if (!name || name.length > 120) return { erro: 'Informe um nome de até 120 caracteres.' };
  if (category.length > 40) return { erro: 'A categoria pode ter no máximo 40 caracteres.' };
  if (description.length > 2000) return { erro: 'A descrição pode ter no máximo 2000 caracteres.' };
  if (damage.length > 120) return { erro: 'O dano pode ter no máximo 120 caracteres.' };
  if (value.length > 80) return { erro: 'O valor pode ter no máximo 80 caracteres.' };
  if (icon.length > 12) return { erro: 'Use um ícone curto (até 12 caracteres).' };

  let defense = 0;
  if (brutoDefense) {
    const convertido = Number(brutoDefense);
    if (!Number.isInteger(convertido) || convertido < 0 || convertido > 99) {
      return { erro: 'A defesa deve ser um número de 0 a 99.' };
    }
    defense = convertido;
  }

  return { name, category, description, damage, defense, value, icon };
}

function corpoDoItem(item: DadosItem) {
  return JSON.stringify(item);
}

export async function salvarItemCatalogo(
  _estado: EstadoItemCatalogo,
  formulario: FormData,
): Promise<EstadoItemCatalogo> {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');

  const aventuraId = lerTexto(formulario, 'aventuraId');
  const id = lerTexto(formulario, 'id');
  if (!aventuraId) return { situacao: 'erro', mensagem: 'Aventura inválida.' };

  const item = lerItem(formulario);
  if ('erro' in item) return { situacao: 'erro', mensagem: item.erro };

  const resposta = await requisitarApi(
    `/adventures/${encodeURIComponent(aventuraId)}/catalog${id ? `/${encodeURIComponent(id)}` : ''}`,
    {
      method: id ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: corpoDoItem(item),
    },
    token,
  ).catch(() => null);
  if (resposta?.status === 401) redirect('/login');
  if (!resposta?.ok) {
    return { situacao: 'erro', mensagem: await mensagemDaResposta(resposta, 'Não foi possível salvar o item.') };
  }

  revalidatePath(caminhoCatalogo(aventuraId));
  revalidatePath(`/dnd/aventuras/${entradaId(aventuraId)}`);
  return { situacao: 'sucesso', mensagem: 'Item salvo no catálogo.' };
}

function entradaId(id: string) {
  return encodeURIComponent(id);
}

export async function excluirItemCatalogo(formulario: FormData) {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');

  const aventuraId = lerTexto(formulario, 'aventuraId');
  const itemId = lerTexto(formulario, 'itemId');
  if (!aventuraId) comErro('', 'Aventura inválida.');
  if (!itemId) comErro(aventuraId, 'Item inválido.');

  const resposta = await requisitarApi(
    `/adventures/${encodeURIComponent(aventuraId)}/catalog/${encodeURIComponent(itemId)}`,
    { method: 'DELETE' },
    token,
  ).catch(() => null);
  if (resposta?.status === 401) redirect('/login');
  if (!resposta?.ok) comErro(aventuraId, await mensagemDaResposta(resposta, 'Não foi possível excluir o item.'));

  revalidatePath(caminhoCatalogo(aventuraId));
}

export async function restaurarItensPadrao(formulario: FormData) {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');

  const aventuraId = lerTexto(formulario, 'aventuraId');
  if (!aventuraId) comErro('', 'Aventura inválida.');

  const resposta = await requisitarApi(
    `/adventures/${encodeURIComponent(aventuraId)}/catalog/defaults`,
    { method: 'POST' },
    token,
  ).catch(() => null);
  if (resposta?.status === 401) redirect('/login');
  if (!resposta?.ok) comErro(aventuraId, await mensagemDaResposta(resposta, 'Não foi possível restaurar os itens padrão.'));

  revalidatePath(caminhoCatalogo(aventuraId));
}
