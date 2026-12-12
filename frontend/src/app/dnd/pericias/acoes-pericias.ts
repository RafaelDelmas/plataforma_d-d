'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requisitarApi } from '../../../infraestrutura/api';
import { obterTokenSessao } from '../../../infraestrutura/sessao';
import { atributos } from '../dados-ficha';

const CAMINHO = '/dnd/pericias';

function lerTexto(formulario: FormData, chave: string) {
  const bruto = formulario.get(chave);
  return typeof bruto === 'string' ? bruto : '';
}

function comErro(mensagem: string): never {
  redirect(`${CAMINHO}?erro=${encodeURIComponent(mensagem)}`);
}

async function mensagemDaResposta(resposta: Response | null, padrao: string) {
  if (!resposta) return padrao;
  const corpo = await resposta.json().catch(() => null) as { message?: string | string[] } | null;
  if (!corpo?.message) return padrao;
  return Array.isArray(corpo.message) ? corpo.message.join(' ') : corpo.message;
}

export async function criarPericia(formulario: FormData) {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');

  const nome = lerTexto(formulario, 'name').trim();
  const atributo = lerTexto(formulario, 'ability');
  if (!nome || nome.length > 120) comErro('Informe um nome de até 120 caracteres.');
  if (!atributos.some((opcao) => opcao.chave === atributo)) comErro('Escolha um atributo válido.');

  const resposta = await requisitarApi('/sheets/skills', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: nome, ability: atributo }),
  }, token).catch(() => null);
  if (resposta?.status === 401) redirect('/login');
  if (!resposta?.ok) comErro(await mensagemDaResposta(resposta, 'Não foi possível criar a perícia.'));

  revalidatePath(CAMINHO);
}

export async function excluirPericia(formulario: FormData) {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');

  const periciaId = lerTexto(formulario, 'periciaId');
  if (!periciaId) comErro('Perícia inválida.');

  const resposta = await requisitarApi(`/sheets/skills/${encodeURIComponent(periciaId)}`, {
    method: 'DELETE',
  }, token).catch(() => null);
  if (resposta?.status === 401) redirect('/login');
  if (!resposta?.ok) comErro(await mensagemDaResposta(resposta, 'Não foi possível excluir a perícia.'));

  revalidatePath(CAMINHO);
}
