'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requisitarApi } from '../../../infraestrutura/api';
import { obterTokenSessao } from '../../../infraestrutura/sessao';
import type { EstadoFicha } from '../acoes-ficha';
import { carregarPericiasCustom } from '../carregar-pericias';
import { normalizarConteudo, type ConteudoFicha } from '../dados-ficha';
import type { TipoNpc, TipoRelacaoNpc } from '../dados-npcs';

function lerTexto(formulario: FormData, chave: string) {
  const bruto = formulario.get(chave);
  return typeof bruto === 'string' ? bruto : '';
}

function normalizarTipo(valor: string): TipoNpc | null {
  return valor === 'npc' || valor === 'aliado' || valor === 'vilao' ? valor : null;
}

function comErro(caminho: string, mensagem: string): never {
  redirect(`${caminho}?erro=${encodeURIComponent(mensagem)}`);
}

async function mensagemDaResposta(resposta: Response | null, padrao: string) {
  if (!resposta) return padrao;
  const corpo = await resposta.json().catch(() => null) as { message?: string | string[] } | null;
  if (!corpo?.message) return padrao;
  return Array.isArray(corpo.message) ? corpo.message.join(' ') : corpo.message;
}

async function lerConteudo(formulario: FormData): Promise<ConteudoFicha | null> {
  const bruto = formulario.get('conteudo');
  if (typeof bruto !== 'string') return null;
  try {
    return normalizarConteudo(JSON.parse(bruto), await carregarPericiasCustom());
  } catch {
    return null;
  }
}

export async function criarNpcBiblioteca(formulario: FormData) {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');

  const nome = lerTexto(formulario, 'name').trim();
  const tipo = normalizarTipo(lerTexto(formulario, 'kind'));
  if (!nome || nome.length > 120) comErro('/dnd/npcs', 'Informe um nome de até 120 caracteres.');
  if (!tipo) comErro('/dnd/npcs', 'Escolha NPC, aliado ou vilão.');

  const resposta = await requisitarApi('/npcs', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: nome, kind: tipo }),
  }, token).catch(() => null);
  if (resposta?.status === 401) redirect('/login');
  if (resposta?.status === 403) redirect('/dnd');
  if (!resposta?.ok) comErro('/dnd/npcs', await mensagemDaResposta(resposta, 'Não foi possível criar a ficha.'));

  const npc = await resposta.json() as { id: string };
  revalidatePath('/dnd/npcs');
  redirect(`/dnd/npcs/${npc.id}`);
}

export async function criarNpcNaAventura(formulario: FormData) {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');

  const aventuraId = lerTexto(formulario, 'aventuraId');
  const nome = lerTexto(formulario, 'name').trim();
  const tipo = normalizarTipo(lerTexto(formulario, 'kind'));
  if (!aventuraId) comErro('/dnd/aventuras', 'Aventura inválida.');
  if (!nome || nome.length > 120) comErro(`/dnd/aventuras/${aventuraId}/npcs`, 'Informe um nome de até 120 caracteres.');
  if (!tipo) comErro(`/dnd/aventuras/${aventuraId}/npcs`, 'Escolha NPC, aliado ou vilão.');

  const resposta = await requisitarApi('/npcs', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: nome, kind: tipo, adventureId: aventuraId }),
  }, token).catch(() => null);
  if (resposta?.status === 401) redirect('/login');
  if (resposta?.status === 403) redirect('/dnd');
  if (!resposta?.ok) {
    comErro(`/dnd/aventuras/${aventuraId}/npcs`, await mensagemDaResposta(resposta, 'Não foi possível criar a ficha.'));
  }

  const npc = await resposta.json() as { id: string };
  revalidatePath('/dnd/npcs');
  revalidatePath(`/dnd/aventuras/${aventuraId}`);
  revalidatePath(`/dnd/aventuras/${aventuraId}/npcs`);
  redirect(`/dnd/npcs/${npc.id}`);
}

export async function salvarNpc(_estado: EstadoFicha, formulario: FormData): Promise<EstadoFicha> {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');

  const npcId = lerTexto(formulario, 'npcId');
  if (!npcId) return { situacao: 'erro', mensagem: 'NPC inválido.' };

  const conteudo = await lerConteudo(formulario);
  if (!conteudo) return { situacao: 'erro', mensagem: 'Não foi possível ler os dados da ficha.' };

  const tipo = normalizarTipo(lerTexto(formulario, 'kind'));
  if (!tipo) return { situacao: 'erro', mensagem: 'Escolha NPC, aliado ou vilão.' };

  const nomeAtual = lerTexto(formulario, 'nomeAtual').trim();
  const nome = (conteudo.characterName.trim() || nomeAtual).slice(0, 120);
  if (!nome) return { situacao: 'erro', mensagem: 'Informe o nome do NPC ou aliado.' };

  const resposta = await requisitarApi(`/npcs/${encodeURIComponent(npcId)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: nome, kind: tipo, content: conteudo }),
  }, token).catch(() => null);

  if (resposta?.status === 401) redirect('/login');
  if (resposta?.status === 403) return { situacao: 'erro', mensagem: 'Você não tem permissão para editar esta ficha.' };
  if (resposta?.status === 404) return { situacao: 'erro', mensagem: 'NPC não encontrado.' };
  if (resposta?.status === 400) return { situacao: 'erro', mensagem: 'Confira os valores informados na ficha.' };
  if (!resposta?.ok) return { situacao: 'erro', mensagem: 'Não foi possível salvar a ficha. Tente novamente.' };

  revalidatePath('/dnd/npcs');
  revalidatePath(`/dnd/npcs/${npcId}`);
  return { situacao: 'sucesso', mensagem: 'Ficha do NPC salva.' };
}

export async function atualizarMetadadosNpc(formulario: FormData) {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');

  const npcId = lerTexto(formulario, 'npcId');
  if (!npcId) comErro('/dnd/npcs', 'NPC inválido.');

  const nome = lerTexto(formulario, 'name').trim();
  const tipo = normalizarTipo(lerTexto(formulario, 'kind'));
  if (nome.length > 120) comErro(`/dnd/npcs/${npcId}`, 'Informe um nome de até 120 caracteres.');
  if (!nome && !tipo) comErro(`/dnd/npcs/${npcId}`, 'Informe o nome ou escolha o tipo.');

  const corpo: { name?: string; kind?: TipoNpc } = {};
  if (nome) corpo.name = nome;
  if (tipo) corpo.kind = tipo;

  const resposta = await requisitarApi(`/npcs/${encodeURIComponent(npcId)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(corpo),
  }, token).catch(() => null);
  if (resposta?.status === 401) redirect('/login');
  if (resposta?.status === 403) redirect('/dnd');
  if (!resposta?.ok) {
    comErro(`/dnd/npcs/${npcId}`, await mensagemDaResposta(resposta, 'Não foi possível atualizar o NPC.'));
  }

  revalidatePath('/dnd/npcs');
  revalidatePath(`/dnd/npcs/${npcId}`);
  redirect(`/dnd/npcs/${npcId}`);
}

export async function duplicarNpc(formulario: FormData) {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');

  const npcId = lerTexto(formulario, 'npcId');
  const aventuraId = lerTexto(formulario, 'aventuraId');
  if (!npcId) comErro('/dnd/npcs', 'NPC inválido.');

  const resposta = await requisitarApi(`/npcs/${encodeURIComponent(npcId)}/duplicate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(aventuraId ? { adventureId: aventuraId } : {}),
  }, token).catch(() => null);
  if (resposta?.status === 401) redirect('/login');
  if (resposta?.status === 403) redirect('/dnd');
  if (!resposta?.ok) {
    const caminho = aventuraId ? `/dnd/aventuras/${aventuraId}/npcs` : '/dnd/npcs';
    comErro(caminho, await mensagemDaResposta(resposta, 'Não foi possível duplicar a ficha.'));
  }

  const copia = await resposta.json() as { id: string };
  revalidatePath('/dnd/npcs');
  if (aventuraId) {
    revalidatePath(`/dnd/aventuras/${aventuraId}`);
    revalidatePath(`/dnd/aventuras/${aventuraId}/npcs`);
    redirect(`/dnd/npcs/${copia.id}`);
  }
  redirect('/dnd/npcs');
}

export async function excluirNpc(formulario: FormData) {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');

  const npcId = lerTexto(formulario, 'npcId');
  if (!npcId) comErro('/dnd/npcs', 'NPC inválido.');

  const resposta = await requisitarApi(`/npcs/${encodeURIComponent(npcId)}`, {
    method: 'DELETE',
  }, token).catch(() => null);
  if (resposta?.status === 401) redirect('/login');
  if (resposta?.status === 403) redirect('/dnd');
  if (!resposta?.ok) {
    comErro(`/dnd/npcs/${npcId}`, await mensagemDaResposta(resposta, 'Não foi possível excluir a ficha.'));
  }

  revalidatePath('/dnd/npcs');
  redirect('/dnd/npcs');
}

export async function vincularNpcAventura(formulario: FormData) {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');

  const aventuraId = lerTexto(formulario, 'aventuraId');
  const npcId = lerTexto(formulario, 'npcId');
  if (!aventuraId) comErro('/dnd/aventuras', 'Aventura inválida.');
  if (!npcId) comErro(`/dnd/aventuras/${aventuraId}/npcs`, 'Escolha um NPC da biblioteca.');

  const resposta = await requisitarApi(`/adventures/${encodeURIComponent(aventuraId)}/npcs`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ npcId }),
  }, token).catch(() => null);
  if (resposta?.status === 401) redirect('/login');
  if (resposta?.status === 403) redirect('/dnd');
  if (!resposta?.ok) {
    comErro(`/dnd/aventuras/${aventuraId}/npcs`, await mensagemDaResposta(resposta, 'Não foi possível vincular o NPC.'));
  }

  revalidatePath(`/dnd/aventuras/${aventuraId}`);
  revalidatePath(`/dnd/aventuras/${aventuraId}/npcs`);
  redirect(`/dnd/aventuras/${aventuraId}/npcs`);
}

export async function desvincularNpcAventura(formulario: FormData) {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');

  const aventuraId = lerTexto(formulario, 'aventuraId');
  const npcId = lerTexto(formulario, 'npcId');
  if (!aventuraId) comErro('/dnd/aventuras', 'Aventura inválida.');
  if (!npcId) comErro(`/dnd/aventuras/${aventuraId}/npcs`, 'NPC inválido.');

  const resposta = await requisitarApi(
    `/adventures/${encodeURIComponent(aventuraId)}/npcs/${encodeURIComponent(npcId)}`,
    { method: 'DELETE' },
    token,
  ).catch(() => null);
  if (resposta?.status === 401) redirect('/login');
  if (resposta?.status === 403) redirect('/dnd');
  if (!resposta?.ok) {
    comErro(`/dnd/aventuras/${aventuraId}/npcs`, await mensagemDaResposta(resposta, 'Não foi possível desvincular o NPC.'));
  }

  revalidatePath(`/dnd/aventuras/${aventuraId}`);
  revalidatePath(`/dnd/aventuras/${aventuraId}/npcs`);
  redirect(`/dnd/aventuras/${aventuraId}/npcs`);
}

export async function adicionarRelacaoNpc(formulario: FormData) {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');

  const npcId = lerTexto(formulario, 'npcId');
  const relatedNpcId = lerTexto(formulario, 'relatedNpcId');
  const tipoBruto = lerTexto(formulario, 'kind');
  if (!npcId) comErro('/dnd/npcs', 'NPC inválido.');
  if (!relatedNpcId) comErro(`/dnd/npcs/${npcId}`, 'Escolha outra ficha para relacionar.');

  const tipo: TipoRelacaoNpc | null =
    tipoBruto === 'aliado' || tipoBruto === 'inimigo' ? tipoBruto : null;
  if (!tipo) comErro(`/dnd/npcs/${npcId}`, 'Escolha se a relação é de aliado ou de inimigo.');

  const resposta = await requisitarApi(`/npcs/${encodeURIComponent(npcId)}/relations`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ relatedNpcId, kind: tipo }),
  }, token).catch(() => null);
  if (resposta?.status === 401) redirect('/login');
  if (resposta?.status === 403) redirect('/dnd');
  if (!resposta?.ok) {
    comErro(`/dnd/npcs/${npcId}`, await mensagemDaResposta(resposta, 'Não foi possível criar a relação.'));
  }

  revalidatePath('/dnd/npcs');
  revalidatePath(`/dnd/npcs/${npcId}`);
  revalidatePath(`/dnd/npcs/${relatedNpcId}`);
  redirect(`/dnd/npcs/${npcId}`);
}

export async function removerRelacaoNpc(formulario: FormData) {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');

  const npcId = lerTexto(formulario, 'npcId');
  const relacaoId = lerTexto(formulario, 'relacaoId');
  if (!npcId || !relacaoId) comErro('/dnd/npcs', 'Relação inválida.');

  const resposta = await requisitarApi(
    `/npcs/${encodeURIComponent(npcId)}/relations/${encodeURIComponent(relacaoId)}`,
    { method: 'DELETE' },
    token,
  ).catch(() => null);
  if (resposta?.status === 401) redirect('/login');
  if (resposta?.status === 403) redirect('/dnd');
  if (!resposta?.ok) {
    comErro(`/dnd/npcs/${npcId}`, await mensagemDaResposta(resposta, 'Não foi possível remover a relação.'));
  }

  revalidatePath('/dnd/npcs');
  revalidatePath(`/dnd/npcs/${npcId}`);
  redirect(`/dnd/npcs/${npcId}`);
}
