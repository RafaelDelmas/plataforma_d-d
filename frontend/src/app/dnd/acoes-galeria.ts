'use server';

import { redirect } from 'next/navigation';
import { requisitarApi } from '../../infraestrutura/api';
import { obterTokenSessao } from '../../infraestrutura/sessao';
import type { ImagemSessao, ProjecaoSessao } from './dados-ficha';

export type ResultadoGaleria = {
  situacao: 'sucesso' | 'erro';
  mensagem: string;
  images?: ImagemSessao[];
  projection?: ProjecaoSessao | null;
};

async function mensagemDaResposta(resposta: Response, padrao: string) {
  const corpo = await resposta.json().catch(() => null) as { message?: string | string[] } | null;
  if (!corpo?.message) return padrao;
  return Array.isArray(corpo.message) ? corpo.message.join(' ') : corpo.message;
}

/** Remove uma imagem do mural da sessão (só o mestre). */
export async function excluirImagemSessao(sessaoId: string, imagemId: string): Promise<ResultadoGaleria> {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');
  if (!sessaoId || !imagemId) return { situacao: 'erro', mensagem: 'Imagem inválida.' };

  const resposta = await requisitarApi(
    `/sessions/${encodeURIComponent(sessaoId)}/images/${encodeURIComponent(imagemId)}`,
    { method: 'DELETE' },
    token,
  ).catch(() => null);
  if (!resposta) return { situacao: 'erro', mensagem: 'Não foi possível remover a imagem.' };
  if (resposta.status === 401) redirect('/login');
  if (!resposta.ok) {
    return { situacao: 'erro', mensagem: await mensagemDaResposta(resposta, 'Não foi possível remover a imagem.') };
  }

  const corpo = await resposta.json().catch(() => null) as
    | { images?: ImagemSessao[]; projection?: ProjecaoSessao | null }
    | null;
  return {
    situacao: 'sucesso',
    mensagem: 'Imagem removida do mural.',
    images: corpo?.images,
    projection: corpo?.projection,
  };
}

/** Coloca uma imagem do mural no telão de todos os participantes (só o mestre). */
export async function projetarImagemSessao(
  sessaoId: string,
  imagemId: string,
  caption?: string,
): Promise<ResultadoGaleria> {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');
  if (!sessaoId || !imagemId) return { situacao: 'erro', mensagem: 'Imagem inválida.' };

  const resposta = await requisitarApi(`/sessions/${encodeURIComponent(sessaoId)}/projection`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ imageId: imagemId, caption: caption?.slice(0, 200) ?? '' }),
  }, token).catch(() => null);
  if (!resposta) return { situacao: 'erro', mensagem: 'Não foi possível projetar a imagem.' };
  if (resposta.status === 401) redirect('/login');
  if (!resposta.ok) {
    return { situacao: 'erro', mensagem: await mensagemDaResposta(resposta, 'Não foi possível projetar a imagem.') };
  }

  const corpo = await resposta.json().catch(() => null) as { projection?: ProjecaoSessao | null } | null;
  return { situacao: 'sucesso', mensagem: '', projection: corpo?.projection ?? null };
}

/** Encerra a projeção e devolve os jogadores à mesa (só o mestre). */
export async function encerrarProjecaoSessao(sessaoId: string): Promise<ResultadoGaleria> {
  const token = await obterTokenSessao();
  if (!token) redirect('/login');
  if (!sessaoId) return { situacao: 'erro', mensagem: 'Sessão inválida.' };

  const resposta = await requisitarApi(`/sessions/${encodeURIComponent(sessaoId)}/projection`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ imageId: null }),
  }, token).catch(() => null);
  if (!resposta) return { situacao: 'erro', mensagem: 'Não foi possível encerrar a projeção.' };
  if (resposta.status === 401) redirect('/login');
  if (!resposta.ok) {
    return { situacao: 'erro', mensagem: await mensagemDaResposta(resposta, 'Não foi possível encerrar a projeção.') };
  }

  return { situacao: 'sucesso', mensagem: '', projection: null };
}
