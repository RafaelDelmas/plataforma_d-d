'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requisitarApi } from '../../infraestrutura/api';
import { exigirUsuario, obterTokenSessao } from '../../infraestrutura/sessao';
import type { BatalhaSessao, CombatenteBatalha, CronometroSessao, TituloCenario } from './dados-ficha';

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

/** Descanso do mestre: restaura os usos das magias/poderes dos participantes. */
export async function realizarDescanso(_estado: EstadoMesa, formulario: FormData): Promise<EstadoMesa> {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');

  const sessaoId = lerTexto(formulario, 'sessaoId');
  if (!sessaoId) return { situacao: 'erro', mensagem: 'Sessão inválida.' };

  const resposta = await requisitarApi(`/sessions/${encodeURIComponent(sessaoId)}/rest`, {
    method: 'POST',
  }, token).catch(() => null);
  if (!resposta) return { situacao: 'erro', mensagem: 'Não foi possível aplicar o descanso.' };

  const bloqueio = await mensagemDeErro(resposta, 'Apenas o mestre da sessão pode aplicar o descanso.');
  if (bloqueio) return { situacao: 'erro', mensagem: bloqueio };
  if (!resposta.ok) {
    return { situacao: 'erro', mensagem: await mensagemDaResposta(resposta, 'Não foi possível aplicar o descanso.') };
  }

  const resultado = await resposta.json().catch(() => null) as { sheets?: number; powers?: number } | null;
  const fichas = resultado?.sheets ?? 0;
  revalidar(formulario);
  if (fichas === 0) {
    return {
      situacao: 'sucesso',
      mensagem: 'Descanso aplicado, mas nenhuma ficha tinha usos gastos para restaurar.',
    };
  }
  return {
    situacao: 'sucesso',
    mensagem: `Descanso aplicado: usos restaurados em ${fichas} ${fichas === 1 ? 'ficha' : 'fichas'}.`,
  };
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

function normalizarChaoCenario(bruto: unknown): Record<string, string> | null {
  if (bruto === undefined || bruto === null) return {};
  if (typeof bruto !== 'object' || Array.isArray(bruto)) return null;
  const chao: Record<string, string> = {};
  for (const [celula, cor] of Object.entries(bruto as Record<string, unknown>)) {
    if (!/^\d+:\d+$/.test(celula)) return null;
    if (typeof cor !== 'string' || !/^#[0-9A-Fa-f]{6}$/.test(cor.trim())) return null;
    chao[celula] = cor.trim().toLowerCase();
  }
  if (Object.keys(chao).length > 96) return null;
  return chao;
}

function normalizarTitulosCenario(bruto: unknown): TituloCenario[] | null {
  if (bruto === undefined || bruto === null) return [];
  if (!Array.isArray(bruto) || bruto.length > 100) return null;
  const ids = new Set<string>();
  const titulos: TituloCenario[] = [];
  for (const item of bruto) {
    if (!item || typeof item !== 'object') return null;
    const registro = item as Record<string, unknown>;
    const id = typeof registro.id === 'string' ? registro.id.trim() : '';
    const text = typeof registro.text === 'string' ? registro.text.trim() : '';
    const column = Number(registro.column);
    const row = Number(registro.row);
    if (!id || !text || text.length > 120 || ids.has(id)) return null;
    if (!Number.isInteger(column) || column < 0 || column > 99) return null;
    if (!Number.isInteger(row) || row < 0 || row > 99) return null;
    ids.add(id);
    const color = typeof registro.color === 'string' && /^#[0-9A-Fa-f]{6}$/.test(registro.color.trim())
      ? registro.color.trim().toLowerCase()
      : null;
    const fonteBruta = registro.fonte === null || registro.fonte === undefined
      ? null
      : Number(registro.fonte);
    const fonte = fonteBruta !== null && Number.isInteger(fonteBruta)
      ? Math.min(48, Math.max(8, fonteBruta))
      : null;
    titulos.push({ id, text, column, row, color, fonte });
  }
  return titulos;
}

/** Publica tokens, chão e títulos do cenário (o mestre edita, todos veem). */
export async function publicarCombate(
  sessaoId: string,
  cenario: { tokens: unknown; chao?: unknown; titulos?: unknown },
): Promise<EstadoMesa> {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');

  if (!sessaoId) return { situacao: 'erro', mensagem: 'Sessão inválida.' };
  const normalizados = normalizarTokens(cenario.tokens);
  if (!normalizados) return { situacao: 'erro', mensagem: 'Cenário inválido.' };
  const chao = normalizarChaoCenario(cenario.chao);
  if (!chao) return { situacao: 'erro', mensagem: 'Cores de chão inválidas no cenário.' };
  const titulos = normalizarTitulosCenario(cenario.titulos);
  if (!titulos) return { situacao: 'erro', mensagem: 'Títulos inválidos no cenário.' };

  const resposta = await requisitarApi(`/sessions/${encodeURIComponent(sessaoId)}/combat-map`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ tokens: normalizados, chao, titulos }),
  }, token).catch(() => null);
  if (!resposta) return { situacao: 'erro', mensagem: 'Não foi possível atualizar o cenário.' };

  const bloqueio = await mensagemDeErro(resposta, 'Sem permissão para alterar o cenário.');
  if (bloqueio) return { situacao: 'erro', mensagem: bloqueio };
  if (!resposta.ok) {
    return {
      situacao: 'erro',
      mensagem: await mensagemDaResposta(resposta, 'Não foi possível atualizar o cenário.'),
    };
  }

  // Sem revalidar a página inteira: o Socket.IO entrega o estado a todos.
  return { situacao: 'sucesso', mensagem: '' };
}

function normalizarCombatentesBatalha(bruto: unknown): CombatenteBatalha[] | null {
  if (!Array.isArray(bruto) || bruto.length > 100) return null;
  const ids = new Set<string>();
  const combatentes: CombatenteBatalha[] = [];
  for (const item of bruto) {
    if (!item || typeof item !== 'object') return null;
    const combatente = item as Record<string, unknown>;
    const id = typeof combatente.id === 'string' ? combatente.id.trim() : '';
    const name = typeof combatente.name === 'string' ? combatente.name.trim() : '';
    const current = Number(combatente.current);
    const maximum = Number(combatente.maximum);
    if (!id || !name || name.length > 80 || ids.has(id)) return null;
    if (
      !Number.isInteger(current)
      || !Number.isInteger(maximum)
      || maximum < 1
      || maximum > 9999
      || current < 0
      || current > 9999
    ) return null;
    ids.add(id);
    combatentes.push({ id, name, current: Math.min(current, maximum), maximum });
  }
  return combatentes;
}

export type ResultadoBatalha = {
  situacao: 'sucesso' | 'erro';
  mensagem: string;
  battle?: BatalhaSessao | null;
};

/** Salva o modo de batalha (contador rápido de PV) do mestre da sessão. */
export async function salvarBatalha(sessaoId: string, combatentes: unknown): Promise<ResultadoBatalha> {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');
  if (!sessaoId) return { situacao: 'erro', mensagem: 'Sessão inválida.' };

  const normalizados = normalizarCombatentesBatalha(combatentes);
  if (!normalizados) return { situacao: 'erro', mensagem: 'Dados da batalha inválidos.' };

  const resposta = await requisitarApi(`/sessions/${encodeURIComponent(sessaoId)}/battle`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ combatants: normalizados }),
  }, token).catch(() => null);
  if (!resposta) return { situacao: 'erro', mensagem: 'Não foi possível salvar o modo de batalha.' };

  const bloqueio = await mensagemDeErro(resposta, 'Sem permissão para alterar o modo de batalha.');
  if (bloqueio) return { situacao: 'erro', mensagem: bloqueio };
  if (!resposta.ok) {
    return {
      situacao: 'erro',
      mensagem: await mensagemDaResposta(resposta, 'Não foi possível salvar o modo de batalha.'),
    };
  }

  const corpo = await resposta.json().catch(() => null) as { battle?: BatalhaSessao } | null;
  return { situacao: 'sucesso', mensagem: '', battle: corpo?.battle ?? null };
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
