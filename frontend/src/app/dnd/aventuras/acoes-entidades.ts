'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requisitarApi } from '../../../infraestrutura/api';
import { obterTokenSessao } from '../../../infraestrutura/sessao';

export type EstadoEntidade = { situacao: 'inicial' | 'sucesso' | 'erro'; mensagem: string };

function lerTexto(formulario: FormData, chave: string) {
  const bruto = formulario.get(chave);
  return typeof bruto === 'string' ? bruto : '';
}

function caminhoEntidades(aventuraId: string) {
  return `/dnd/aventuras/${encodeURIComponent(aventuraId)}/entidades`;
}

async function mensagemDaResposta(resposta: Response | null, padrao: string) {
  if (!resposta) return padrao;
  const corpo = await resposta.json().catch(() => null) as { message?: string | string[] } | null;
  if (!corpo?.message) return padrao;
  return Array.isArray(corpo.message) ? corpo.message.join(' ') : corpo.message;
}

function comErro(aventuraId: string, mensagem: string): never {
  const base = aventuraId ? caminhoEntidades(aventuraId) : '/dnd/aventuras';
  redirect(`${base}?erro=${encodeURIComponent(mensagem)}`);
}

type DadosEntidade = {
  name: string;
  category: string;
  cr?: number;
  ca?: number;
  hp?: string;
  attacks?: string[];
  note: string;
};

function lerEntidade(formulario: FormData): { erro: string } | DadosEntidade {
  const name = lerTexto(formulario, 'name').trim();
  const category = lerTexto(formulario, 'category').trim();
  const brutoCr = lerTexto(formulario, 'cr').trim().replace(',', '.');
  const brutoCa = lerTexto(formulario, 'ca').trim();
  const hp = lerTexto(formulario, 'hp').trim();
  const attacks = formulario
    .getAll('attacks')
    .filter((valor): valor is string => typeof valor === 'string')
    .map((valor) => valor.trim())
    .filter(Boolean);
  const note = lerTexto(formulario, 'note').trim();

  if (!name || name.length > 120) return { erro: 'Informe um nome de até 120 caracteres.' };
  if (!category || category.length > 40) return { erro: 'Informe um tipo de até 40 caracteres.' };
  if (note.length > 2000) return { erro: 'A descrição pode ter no máximo 2000 caracteres.' };

  const entidade: DadosEntidade = { name, category, note };

  if (brutoCr) {
    const cr = Number(brutoCr);
    if (!Number.isFinite(cr) || cr < 0 || cr > 99) return { erro: 'CR inválido (use 0 a 99, ex.: 0.25).' };
    entidade.cr = cr;
  }

  if (brutoCa) {
    const ca = Number(brutoCa);
    if (!Number.isInteger(ca) || ca < 0 || ca > 999) return { erro: 'CA inválido (use um número de 0 a 999).' };
    entidade.ca = ca;
  }

  if (hp) {
    if (hp.length > 60) return { erro: 'A vida pode ter no máximo 60 caracteres.' };
    entidade.hp = hp;
  }

  if (attacks.length > 20) return { erro: 'Informe no máximo 20 ataques.' };
  for (const ataque of attacks) {
    if (ataque.length > 120) return { erro: 'Cada ataque pode ter no máximo 120 caracteres.' };
  }
  if (attacks.length > 0) entidade.attacks = attacks;

  return entidade;
}

function corpoDaEntidade(entidade: DadosEntidade) {
  return JSON.stringify({
    name: entidade.name,
    category: entidade.category,
    cr: entidade.cr,
    ca: entidade.ca,
    hp: entidade.hp,
    attacks: entidade.attacks ?? [],
    note: entidade.note,
  });
}

export async function salvarEntidade(_estado: EstadoEntidade, formulario: FormData): Promise<EstadoEntidade> {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');

  const aventuraId = lerTexto(formulario, 'aventuraId');
  const id = lerTexto(formulario, 'id');
  if (!aventuraId) return { situacao: 'erro', mensagem: 'Aventura inválida.' };

  const entidade = lerEntidade(formulario);
  if ('erro' in entidade) return { situacao: 'erro', mensagem: entidade.erro };

  const resposta = await requisitarApi(
    `/adventures/${encodeURIComponent(aventuraId)}/entities${id ? `/${encodeURIComponent(id)}` : ''}`,
    {
      method: id ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: corpoDaEntidade(entidade),
    },
    token,
  ).catch(() => null);
  if (resposta?.status === 401) redirect('/login');
  if (!resposta?.ok) {
    return { situacao: 'erro', mensagem: await mensagemDaResposta(resposta, 'Não foi possível salvar a entidade.') };
  }

  revalidatePath(caminhoEntidades(aventuraId));
  return { situacao: 'sucesso', mensagem: 'Entidade salva.' };
}

export async function excluirEntidade(formulario: FormData) {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');

  const aventuraId = lerTexto(formulario, 'aventuraId');
  const entidadeId = lerTexto(formulario, 'entidadeId');
  if (!aventuraId) comErro('', 'Aventura inválida.');
  if (!entidadeId) comErro(aventuraId, 'Entidade inválida.');

  const resposta = await requisitarApi(
    `/adventures/${encodeURIComponent(aventuraId)}/entities/${encodeURIComponent(entidadeId)}`,
    { method: 'DELETE' },
    token,
  ).catch(() => null);
  if (resposta?.status === 401) redirect('/login');
  if (!resposta?.ok) comErro(aventuraId, await mensagemDaResposta(resposta, 'Não foi possível excluir a entidade.'));

  revalidatePath(caminhoEntidades(aventuraId));
}

export async function importarCriatura(formulario: FormData) {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');

  const aventuraId = lerTexto(formulario, 'aventuraId');
  if (!aventuraId) comErro('', 'Aventura inválida.');

  const entidade = lerEntidade(formulario);
  if ('erro' in entidade) comErro(aventuraId, entidade.erro);

  const resposta = await requisitarApi(
    `/adventures/${encodeURIComponent(aventuraId)}/entities`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: corpoDaEntidade(entidade),
    },
    token,
  ).catch(() => null);
  if (resposta?.status === 401) redirect('/login');
  if (!resposta?.ok) comErro(aventuraId, await mensagemDaResposta(resposta, 'Não foi possível importar a criatura.'));

  revalidatePath(caminhoEntidades(aventuraId));
}
