'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requisitarApi } from '../../infraestrutura/api';
import { exigirUsuario, obterTokenSessao } from '../../infraestrutura/sessao';
import type { CronometroSessao } from './dados-ficha';

export type EstadoMesa = { situacao: 'inicial' | 'sucesso' | 'erro'; mensagem: string };

function lerTexto(formulario: FormData, chave: string) {
  const bruto = formulario.get(chave);
  return typeof bruto === 'string' ? bruto : '';
}

function lerInteiro(formulario: FormData, chave: string) {
  const bruto = formulario.get(chave);
  if (typeof bruto !== 'string') return null;
  const valor = Number.parseInt(bruto, 10);
  return Number.isFinite(valor) ? valor : null;
}

function revalidar(formulario: FormData) {
  const sessaoId = lerTexto(formulario, 'sessaoId');
  revalidatePath('/dnd/minha-ficha');
  if (sessaoId) revalidatePath(`/dnd/sessoes/${sessaoId}`);
}

async function mensagemDeErro(resposta: Response, padrao: string) {
  if (resposta.status === 401) redirect('/login');
  if (resposta.status === 403) {
    const corpo = await resposta.json().catch(() => null) as { message?: string } | null;
    return corpo?.message ?? padrao;
  }
  return null;
}

async function mensagemDaResposta(resposta: Response, padrao: string) {
  const corpo = await resposta.json().catch(() => null) as { message?: string } | null;
  return corpo?.message ?? padrao;
}

export async function atualizarVida(_estado: EstadoMesa, formulario: FormData): Promise<EstadoMesa> {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');

  const usuario = await exigirUsuario();
  const usuarioId = lerTexto(formulario, 'usuarioId');
  const valor = lerInteiro(formulario, 'valor');
  if (!usuarioId || valor === null || valor < 0 || valor > 999) {
    return { situacao: 'erro', mensagem: 'Valor de vida inválido.' };
  }

  const caminho = usuario.id === usuarioId
    ? '/sheets/me/hp'
    : `/admin/sheets/${encodeURIComponent(usuarioId)}/hp`;
  const resposta = await requisitarApi(caminho, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ current: valor }),
  }, token).catch(() => null);
  if (!resposta) return { situacao: 'erro', mensagem: 'Não foi possível atualizar a vida.' };

  const bloqueio = await mensagemDeErro(resposta, 'Sem permissão para alterar a vida.');
  if (bloqueio) return { situacao: 'erro', mensagem: bloqueio };
  if (!resposta.ok) return { situacao: 'erro', mensagem: 'Não foi possível atualizar a vida.' };

  revalidar(formulario);
  return { situacao: 'sucesso', mensagem: '' };
}

export async function aplicarCondicao(_estado: EstadoMesa, formulario: FormData): Promise<EstadoMesa> {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');

  const sessaoId = lerTexto(formulario, 'sessaoId');
  const usuarioId = lerTexto(formulario, 'usuarioId');
  const texto = lerTexto(formulario, 'text').trim();
  if (!sessaoId || !usuarioId) return { situacao: 'erro', mensagem: 'Condição inválida.' };
  if (!texto || [...texto].length > 200) {
    return { situacao: 'erro', mensagem: 'Informe uma condição de até 200 caracteres.' };
  }

  const resposta = await requisitarApi(`/sessions/${encodeURIComponent(sessaoId)}/conditions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId: usuarioId, text: texto }),
  }, token).catch(() => null);
  if (!resposta) return { situacao: 'erro', mensagem: 'Não foi possível aplicar a condição.' };

  const bloqueio = await mensagemDeErro(resposta, 'Sem permissão para aplicar condições.');
  if (bloqueio) return { situacao: 'erro', mensagem: bloqueio };
  if (resposta.status === 404) return { situacao: 'erro', mensagem: 'Sessão ou usuário não encontrado.' };
  if (!resposta.ok) return { situacao: 'erro', mensagem: 'Não foi possível aplicar a condição.' };

  revalidar(formulario);
  return { situacao: 'sucesso', mensagem: 'Condição aplicada.' };
}

export async function removerCondicao(_estado: EstadoMesa, formulario: FormData): Promise<EstadoMesa> {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');

  const sessaoId = lerTexto(formulario, 'sessaoId');
  const condicaoId = lerTexto(formulario, 'condicaoId');
  if (!sessaoId || !condicaoId) return { situacao: 'erro', mensagem: 'Condição inválida.' };

  const caminho = `/sessions/${encodeURIComponent(sessaoId)}/conditions/${encodeURIComponent(condicaoId)}`;
  const resposta = await requisitarApi(caminho, { method: 'DELETE' }, token).catch(() => null);
  if (!resposta) return { situacao: 'erro', mensagem: 'Não foi possível remover a condição.' };

  const bloqueio = await mensagemDeErro(resposta, 'Sem permissão para remover esta condição.');
  if (bloqueio) return { situacao: 'erro', mensagem: bloqueio };
  if (resposta.status === 404) return { situacao: 'erro', mensagem: 'Condição não encontrada.' };
  if (!resposta.ok) return { situacao: 'erro', mensagem: 'Não foi possível remover a condição.' };

  revalidar(formulario);
  return { situacao: 'sucesso', mensagem: 'Condição removida.' };
}

function lerIniciativa(formulario: FormData) {
  try {
    const bruto = JSON.parse(lerTexto(formulario, 'ordem')) as unknown;
    if (!Array.isArray(bruto) || bruto.length > 20) return null;
    const itens = bruto as { nome: unknown; valor: unknown }[];
    const valida = itens.every((item) =>
      typeof item?.nome === 'string'
      && item.nome.trim().length > 0
      && [...item.nome].length <= 80
      && typeof item.valor === 'number'
      && Number.isInteger(item.valor)
      && item.valor >= -999
      && item.valor <= 999);
    if (!valida) return null;
    return bruto;
  } catch {
    return null;
  }
}

export async function salvarIniciativa(_estado: EstadoMesa, formulario: FormData): Promise<EstadoMesa> {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');

  const sessaoId = lerTexto(formulario, 'sessaoId');
  if (!sessaoId) return { situacao: 'erro', mensagem: 'Sessão inválida.' };
  const ordem = lerIniciativa(formulario);
  if (!ordem) return { situacao: 'erro', mensagem: 'Lista de iniciativa inválida.' };

  const resposta = await requisitarApi(`/sessions/${encodeURIComponent(sessaoId)}/initiative`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ordem }),
  }, token).catch(() => null);
  if (!resposta) return { situacao: 'erro', mensagem: 'Não foi possível salvar a iniciativa.' };

  const bloqueio = await mensagemDeErro(resposta, 'Sem permissão para alterar a iniciativa.');
  if (bloqueio) return { situacao: 'erro', mensagem: bloqueio };
  if (!resposta.ok) {
    return { situacao: 'erro', mensagem: await mensagemDaResposta(resposta, 'Não foi possível salvar a iniciativa.') };
  }

  revalidar(formulario);
  return { situacao: 'sucesso', mensagem: 'Ordem de iniciativa salva.' };
}

export async function avancarIniciativa(_estado: EstadoMesa, formulario: FormData): Promise<EstadoMesa> {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');

  const sessaoId = lerTexto(formulario, 'sessaoId');
  if (!sessaoId) return { situacao: 'erro', mensagem: 'Sessão inválida.' };

  const resposta = await requisitarApi(
    `/sessions/${encodeURIComponent(sessaoId)}/initiative/next`,
    { method: 'POST' },
    token,
  ).catch(() => null);
  if (!resposta) return { situacao: 'erro', mensagem: 'Não foi possível avançar a iniciativa.' };

  const bloqueio = await mensagemDeErro(resposta, 'Sem permissão para avançar a iniciativa.');
  if (bloqueio) return { situacao: 'erro', mensagem: bloqueio };
  if (!resposta.ok) {
    return { situacao: 'erro', mensagem: await mensagemDaResposta(resposta, 'Não foi possível avançar a iniciativa.') };
  }

  revalidar(formulario);
  return { situacao: 'sucesso', mensagem: '' };
}

export async function limparIniciativa(_estado: EstadoMesa, formulario: FormData): Promise<EstadoMesa> {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');

  const sessaoId = lerTexto(formulario, 'sessaoId');
  if (!sessaoId) return { situacao: 'erro', mensagem: 'Sessão inválida.' };

  const resposta = await requisitarApi(
    `/sessions/${encodeURIComponent(sessaoId)}/initiative`,
    { method: 'DELETE' },
    token,
  ).catch(() => null);
  if (!resposta) return { situacao: 'erro', mensagem: 'Não foi possível limpar a iniciativa.' };

  const bloqueio = await mensagemDeErro(resposta, 'Sem permissão para limpar a iniciativa.');
  if (bloqueio) return { situacao: 'erro', mensagem: bloqueio };
  if (!resposta.ok) {
    return { situacao: 'erro', mensagem: await mensagemDaResposta(resposta, 'Não foi possível limpar a iniciativa.') };
  }

  revalidar(formulario);
  return { situacao: 'sucesso', mensagem: 'Iniciativa limpa.' };
}

export async function rolar(_estado: EstadoMesa, formulario: FormData): Promise<EstadoMesa> {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');

  const sessaoId = lerTexto(formulario, 'sessaoId');
  const faces = lerInteiro(formulario, 'faces');
  const modifier = lerInteiro(formulario, 'modifier') ?? 0;
  const bruto = lerTexto(formulario, 'mode');
  const mode = bruto === 'advantage' || bruto === 'disadvantage' ? bruto : 'normal';
  if (!sessaoId || !faces || ![4, 6, 8, 10, 12, 20, 100].includes(faces)) {
    return { situacao: 'erro', mensagem: 'Dado inválido.' };
  }
  if (!Number.isInteger(modifier) || modifier < -99 || modifier > 99) {
    return { situacao: 'erro', mensagem: 'Modificador inválido.' };
  }

  const resposta = await requisitarApi(`/sessions/${encodeURIComponent(sessaoId)}/rolls`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ faces, modifier, mode }),
  }, token).catch(() => null);
  if (!resposta) return { situacao: 'erro', mensagem: 'Não foi possível rolar o dado.' };

  const bloqueio = await mensagemDeErro(resposta, 'Sem permissão para rolar.');
  if (bloqueio) return { situacao: 'erro', mensagem: bloqueio };
  if (!resposta.ok) {
    return { situacao: 'erro', mensagem: await mensagemDaResposta(resposta, 'Não foi possível rolar o dado.') };
  }

  revalidar(formulario);
  return { situacao: 'sucesso', mensagem: '' };
}

export async function salvarNotas(_estado: EstadoMesa, formulario: FormData): Promise<EstadoMesa> {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');

  const sessaoId = lerTexto(formulario, 'sessaoId');
  const notes = lerTexto(formulario, 'notes');
  if (!sessaoId) return { situacao: 'erro', mensagem: 'Sessão inválida.' };
  if (notes.length > 4000) return { situacao: 'erro', mensagem: 'Notas muito longas (máx. 4000 caracteres).' };

  const resposta = await requisitarApi(`/sessions/${encodeURIComponent(sessaoId)}/notes`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ notes }),
  }, token).catch(() => null);
  if (!resposta) return { situacao: 'erro', mensagem: 'Não foi possível salvar as notas.' };

  const bloqueio = await mensagemDeErro(resposta, 'Sem permissão para alterar as notas.');
  if (bloqueio) return { situacao: 'erro', mensagem: bloqueio };
  if (!resposta.ok) {
    return { situacao: 'erro', mensagem: await mensagemDaResposta(resposta, 'Não foi possível salvar as notas.') };
  }

  revalidar(formulario);
  return { situacao: 'sucesso', mensagem: 'Notas da mesa salvas.' };
}

export async function concederXp(_estado: EstadoMesa, formulario: FormData): Promise<EstadoMesa> {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');

  const sessaoId = lerTexto(formulario, 'sessaoId');
  const userId = lerTexto(formulario, 'userId');
  const amount = lerInteiro(formulario, 'amount');
  if (!sessaoId || !userId) return { situacao: 'erro', mensagem: 'Participante inválido.' };
  if (amount === null || amount < -999999 || amount > 999999) {
    return { situacao: 'erro', mensagem: 'Valor de XP inválido.' };
  }

  const resposta = await requisitarApi(`/sessions/${encodeURIComponent(sessaoId)}/xp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId, amount }),
  }, token).catch(() => null);
  if (!resposta) return { situacao: 'erro', mensagem: 'Não foi possível conceder XP.' };

  const bloqueio = await mensagemDeErro(resposta, 'Sem permissão para conceder XP.');
  if (bloqueio) return { situacao: 'erro', mensagem: bloqueio };
  if (!resposta.ok) {
    return { situacao: 'erro', mensagem: await mensagemDaResposta(resposta, 'Não foi possível conceder XP.') };
  }

  revalidar(formulario);
  return { situacao: 'sucesso', mensagem: '' };
}

export async function limparXp(_estado: EstadoMesa, formulario: FormData): Promise<EstadoMesa> {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');

  const sessaoId = lerTexto(formulario, 'sessaoId');
  if (!sessaoId) return { situacao: 'erro', mensagem: 'Sessão inválida.' };

  const resposta = await requisitarApi(`/sessions/${encodeURIComponent(sessaoId)}/xp`, {
    method: 'DELETE',
  }, token).catch(() => null);
  if (!resposta) return { situacao: 'erro', mensagem: 'Não foi possível limpar o XP.' };

  const bloqueio = await mensagemDeErro(resposta, 'Sem permissão para limpar o XP.');
  if (bloqueio) return { situacao: 'erro', mensagem: bloqueio };
  if (!resposta.ok) {
    return { situacao: 'erro', mensagem: await mensagemDaResposta(resposta, 'Não foi possível limpar o XP.') };
  }

  revalidar(formulario);
  return { situacao: 'sucesso', mensagem: 'XP zerado.' };
}

export async function enviarMensagem(_estado: EstadoMesa, formulario: FormData): Promise<EstadoMesa> {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');

  const sessaoId = lerTexto(formulario, 'sessaoId');
  const text = lerTexto(formulario, 'text').trim();
  if (!sessaoId) return { situacao: 'erro', mensagem: 'Sessão inválida.' };
  if (!text || text.length > 500) return { situacao: 'erro', mensagem: 'Mensagem inválida (1 a 500 caracteres).' };

  const resposta = await requisitarApi(`/sessions/${encodeURIComponent(sessaoId)}/messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text }),
  }, token).catch(() => null);
  if (!resposta) return { situacao: 'erro', mensagem: 'Não foi possível enviar a mensagem.' };

  const bloqueio = await mensagemDeErro(resposta, 'Sem permissão para enviar mensagens.');
  if (bloqueio) return { situacao: 'erro', mensagem: bloqueio };
  if (!resposta.ok) {
    return { situacao: 'erro', mensagem: await mensagemDaResposta(resposta, 'Não foi possível enviar a mensagem.') };
  }

  revalidar(formulario);
  return { situacao: 'sucesso', mensagem: '' };
}

function normalizarTokens(bruto: unknown): { id: string; name: string; kind: 'jogador' | 'inimigo' | 'aliado'; column: number; row: number; usuarioId?: string | null }[] | null {
  if (!Array.isArray(bruto) || bruto.length > 100) return null;
  const tokens: { id: string; name: string; kind: 'jogador' | 'inimigo' | 'aliado'; column: number; row: number; usuarioId?: string | null }[] = [];
  for (const item of bruto) {
    if (!item || typeof item !== 'object') return null;
    const token = item as Record<string, unknown>;
    const kind = token.kind;
    if (kind !== 'jogador' && kind !== 'inimigo' && kind !== 'aliado') return null;
    if (typeof token.id !== 'string' || !token.id) return null;
    if (typeof token.name !== 'string' || !token.name.trim() || token.name.length > 80) return null;
    if (!Number.isInteger(token.column) || !Number.isInteger(token.row)) return null;
    tokens.push({
      id: token.id,
      name: token.name.trim(),
      kind,
      column: Number(token.column),
      row: Number(token.row),
      usuarioId: typeof token.usuarioId === 'string' && token.usuarioId ? token.usuarioId : null,
    });
  }
  return tokens;
}

/** Publica o posicionamento dos tokens do mapa de combate (o mestre move, todos veem). */
export async function publicarCombate(sessaoId: string, tokens: unknown): Promise<EstadoMesa> {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');

  if (!sessaoId) return { situacao: 'erro', mensagem: 'Sessão inválida.' };
  const normalizados = normalizarTokens(tokens);
  if (!normalizados) return { situacao: 'erro', mensagem: 'Mapa de combate inválido.' };

  const resposta = await requisitarApi(`/sessions/${encodeURIComponent(sessaoId)}/combat-map`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ tokens: normalizados }),
  }, token).catch(() => null);
  if (!resposta) return { situacao: 'erro', mensagem: 'Não foi possível atualizar o mapa de combate.' };

  const bloqueio = await mensagemDeErro(resposta, 'Sem permissão para alterar o mapa de combate.');
  if (bloqueio) return { situacao: 'erro', mensagem: bloqueio };
  if (!resposta.ok) {
    return {
      situacao: 'erro',
      mensagem: await mensagemDaResposta(resposta, 'Não foi possível atualizar o mapa de combate.'),
    };
  }

  // Sem revalidar a página inteira: o Socket.IO entrega o estado a todos.
  return { situacao: 'sucesso', mensagem: '' };
}

export type AcaoCronometro = 'start' | 'pause' | 'resume' | 'stop' | 'reset';

export type ResultadoCronometro = {
  situacao: 'sucesso' | 'erro';
  mensagem: string;
  timer?: CronometroSessao | null;
};

/** Inicia, pausa, retoma, encerra ou zera o cronômetro da sessão (só o dono). */
export async function controlarCronometro(
  sessaoId: string,
  action: AcaoCronometro,
): Promise<ResultadoCronometro> {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');
  if (!sessaoId) return { situacao: 'erro', mensagem: 'Sessão inválida.' };

  const resposta = await requisitarApi(`/sessions/${encodeURIComponent(sessaoId)}/timer`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action }),
  }, token).catch(() => null);
  if (!resposta) return { situacao: 'erro', mensagem: 'Não foi possível atualizar o cronômetro.' };

  const bloqueio = await mensagemDeErro(resposta, 'Sem permissão para controlar o cronômetro.');
  if (bloqueio) return { situacao: 'erro', mensagem: bloqueio };
  if (!resposta.ok) {
    return {
      situacao: 'erro',
      mensagem: await mensagemDaResposta(resposta, 'Não foi possível atualizar o cronômetro.'),
    };
  }

  const corpo = await resposta.json().catch(() => null) as { timer?: CronometroSessao | null } | null;
  return { situacao: 'sucesso', mensagem: '', timer: corpo?.timer ?? null };
}
