import { requisitarApi } from '../../infraestrutura/api';
import { obterTokenSessao } from '../../infraestrutura/sessao';
import type { Pericia } from './dados-ficha';

/**
 * Perícias personalizadas criadas pelo administrador, devolvidas pelo backend.
 * Usadas pelas páginas de ficha para exibir e salvar os graus junto com as perícias padrão.
 */
export async function carregarPericiasCustom(): Promise<Pericia[]> {
  try {
    const resposta = await requisitarApi('/sheets/skills', undefined, await obterTokenSessao());
    if (!resposta.ok) return [];
    const dados = (await resposta.json()) as { key: string; name: string; ability: string }[];
    return dados.map((item) => ({
      chave: item.key,
      nome: item.name,
      atributo: item.ability as Pericia['atributo'],
    }));
  } catch {
    return [];
  }
}
