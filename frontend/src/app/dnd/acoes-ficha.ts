'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requisitarApi } from '../../infraestrutura/api';
import { obterTokenSessao } from '../../infraestrutura/sessao';
import { normalizarConteudo, type ConteudoFicha } from './dados-ficha';
import { normalizarInventario, type ItemInventario } from './dados-itens';
import { carregarPericiasCustom } from './carregar-pericias';

export type EstadoFicha = { situacao: 'inicial' | 'sucesso' | 'erro'; mensagem: string };

async function lerConteudo(formulario: FormData): Promise<ConteudoFicha | null> {
  const bruto = formulario.get('conteudo');
  if (typeof bruto !== 'string') return null;
  try {
    return normalizarConteudo(JSON.parse(bruto), await carregarPericiasCustom());
  } catch {
    return null;
  }
}

export async function salvarFicha(_estado: EstadoFicha, formulario: FormData): Promise<EstadoFicha> {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');

  const conteudo = await lerConteudo(formulario);
  if (!conteudo) return { situacao: 'erro', mensagem: 'Não foi possível ler os dados da ficha.' };

  const usuarioId = typeof formulario.get('usuarioId') === 'string' ? String(formulario.get('usuarioId')) : '';
  const caminho = usuarioId ? `/admin/sheets/${encodeURIComponent(usuarioId)}` : '/sheets/me';

  const resposta = await requisitarApi(caminho, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ content: conteudo }),
  }, token).catch(() => null);

  if (resposta?.status === 401) redirect('/login');
  if (resposta?.status === 403) {
    const corpo = await resposta.json().catch(() => null) as { message?: string } | null;
    return { situacao: 'erro', mensagem: corpo?.message ?? 'Você não tem permissão para editar esta ficha.' };
  }
  if (resposta?.status === 404) return { situacao: 'erro', mensagem: 'Usuário não encontrado.' };
  if (resposta?.status === 400) return { situacao: 'erro', mensagem: 'Confira os valores informados na ficha.' };
  if (!resposta?.ok) return { situacao: 'erro', mensagem: 'Não foi possível salvar a ficha. Tente novamente.' };

  const retorno = await resposta.json().catch(() => null) as {
    pendingAt?: string | null;
    firstSave?: boolean;
    savedDirectly?: boolean;
  } | null;

  revalidatePath(usuarioId ? `/dnd/fichas/${usuarioId}` : '/dnd/minha-ficha');
  revalidatePath('/dnd/minha-ficha');
  revalidatePath('/dnd/fichas');
  revalidatePath('/dnd');

  if (!usuarioId && retorno?.firstSave) {
    // Primeira ficha criada: mostra a ficha com o aviso da janela inicial de 5 minutos.
    redirect('/dnd/minha-ficha?criada=1');
  }

  return {
    situacao: 'sucesso',
    mensagem: usuarioId
      ? 'Ficha salva com sucesso.'
      : retorno?.pendingAt
        ? 'Edição enviada para aprovação do mestre.'
        : 'Ficha salva com sucesso.',
  };
}

/** Inventário: grava direto (sem aprovação) durante a sessão, pelo jogador ou pelo mestre. */
export async function salvarInventario(_estado: EstadoFicha, formulario: FormData): Promise<EstadoFicha> {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');

  const bruto = formulario.get('inventario');
  let itens: ItemInventario[] = [];
  try {
    itens = normalizarInventario(typeof bruto === 'string' ? JSON.parse(bruto) : []);
  } catch {
    return { situacao: 'erro', mensagem: 'Não foi possível ler os itens do inventário.' };
  }

  const usuarioId = typeof formulario.get('usuarioId') === 'string' ? String(formulario.get('usuarioId')) : '';
  const caminho = usuarioId
    ? `/admin/sheets/${encodeURIComponent(usuarioId)}/inventory`
    : '/sheets/me/inventory';

  const resposta = await requisitarApi(caminho, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ inventory: itens }),
  }, token).catch(() => null);

  if (resposta?.status === 401) redirect('/login');
  if (resposta?.status === 403) {
    const corpo = await resposta.json().catch(() => null) as { message?: string } | null;
    return { situacao: 'erro', mensagem: corpo?.message ?? 'A edição do inventário só é liberada durante a sessão.' };
  }
  if (!resposta?.ok) return { situacao: 'erro', mensagem: 'Não foi possível salvar o inventário. Tente novamente.' };

  revalidatePath(usuarioId ? `/dnd/fichas/${usuarioId}` : '/dnd/minha-ficha');
  revalidatePath('/dnd/minha-ficha');
  return { situacao: 'sucesso', mensagem: 'Inventário atualizado.' };
}

function lerMoeda(formulario: FormData, chave: string) {
  const bruto = formulario.get(chave);
  if (typeof bruto !== 'string' || bruto.trim() === '') return 0;
  const valor = Number.parseInt(bruto, 10);
  if (!Number.isFinite(valor) || valor < 0 || valor > 99_999_999) return null;
  return valor;
}

/** Moedas (ouro e prata): edição direta durante a sessão, sem aprovação. */
export async function salvarMoedas(_estado: EstadoFicha, formulario: FormData): Promise<EstadoFicha> {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');

  const gold = lerMoeda(formulario, 'gold');
  const silver = lerMoeda(formulario, 'silver');
  if (gold === null || silver === null) {
    return { situacao: 'erro', mensagem: 'Informe quantidades válidas de ouro e prata (0 a 99.999.999).' };
  }

  const resposta = await requisitarApi('/sheets/me/coins', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ gold, silver }),
  }, token).catch(() => null);

  if (resposta?.status === 401) redirect('/login');
  if (resposta?.status === 403) {
    const corpo = await resposta.json().catch(() => null) as { message?: string } | null;
    return { situacao: 'erro', mensagem: corpo?.message ?? 'As moedas só podem ser editadas durante a sessão.' };
  }
  if (!resposta?.ok) return { situacao: 'erro', mensagem: 'Não foi possível salvar as moedas. Tente novamente.' };

  revalidatePath('/dnd/minha-ficha');
  return { situacao: 'sucesso', mensagem: 'Moedas atualizadas.' };
}

/** Registra o uso (-1) ou a devolução (+1) de um poder com limite controlado. */
export async function usarPoder(_estado: EstadoFicha, formulario: FormData): Promise<EstadoFicha> {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');

  const indice = Number.parseInt(String(formulario.get('indice') ?? ''), 10);
  const delta = Number.parseInt(String(formulario.get('delta') ?? ''), 10);
  if (!Number.isInteger(indice) || indice < 0 || (delta !== -1 && delta !== 1)) {
    return { situacao: 'erro', mensagem: 'Magia ou poder inválido.' };
  }

  const resposta = await requisitarApi(`/sheets/me/powers/${indice}/uses`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ delta }),
  }, token).catch(() => null);

  if (resposta?.status === 401) redirect('/login');
  if (resposta?.status === 403) {
    const corpo = await resposta.json().catch(() => null) as { message?: string } | null;
    return { situacao: 'erro', mensagem: corpo?.message ?? 'O registro de uso só é liberado durante a sessão.' };
  }
  if (resposta?.status === 404 || resposta?.status === 409 || resposta?.status === 400) {
    const corpo = await resposta.json().catch(() => null) as { message?: string } | null;
    return { situacao: 'erro', mensagem: corpo?.message ?? 'Não foi possível registrar o uso.' };
  }
  if (!resposta?.ok) return { situacao: 'erro', mensagem: 'Não foi possível registrar o uso. Tente novamente.' };

  revalidatePath('/dnd/minha-ficha');
  const deltaPositivo = delta > 0;
  return { situacao: 'sucesso', mensagem: deltaPositivo ? 'Uso devolvido.' : 'Uso registrado.' };
}

export async function salvarAnotacoes(_estado: EstadoFicha, formulario: FormData): Promise<EstadoFicha> {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');

  const notas = typeof formulario.get('notes') === 'string' ? String(formulario.get('notes')) : '';
  if ([...notas].length > 4000) {
    return { situacao: 'erro', mensagem: 'Anotação muito longa: use no máximo 4000 caracteres.' };
  }

  const resposta = await requisitarApi('/sheets/me/notes', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ notes: notas }),
  }, token).catch(() => null);

  if (resposta?.status === 401) redirect('/login');
  if (resposta?.status === 400) return { situacao: 'erro', mensagem: 'Confira o texto das anotações.' };
  if (!resposta?.ok) return { situacao: 'erro', mensagem: 'Não foi possível salvar as anotações. Tente novamente.' };

  revalidatePath('/dnd/minha-ficha');
  return { situacao: 'sucesso', mensagem: 'Anotações salvas.' };
}

async function responderAprovacao(formulario: FormData, acao: 'approve' | 'reject') {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');

  const usuarioId = typeof formulario.get('usuarioId') === 'string' ? String(formulario.get('usuarioId')) : '';
  if (!usuarioId) return;

  const caminho = `/admin/sheets/${encodeURIComponent(usuarioId)}/${acao}`;
  const resposta = await requisitarApi(caminho, { method: 'POST' }, token).catch(() => null);
  if (resposta?.status === 401) redirect('/login');
  if (!resposta?.ok) return;

  revalidatePath('/dnd/fichas');
  revalidatePath(`/dnd/fichas/${usuarioId}`);
  revalidatePath('/dnd/minha-ficha');
}

export async function aprovarFicha(formulario: FormData) {
  await responderAprovacao(formulario, 'approve');
}

export async function rejeitarFicha(formulario: FormData) {
  await responderAprovacao(formulario, 'reject');
}
