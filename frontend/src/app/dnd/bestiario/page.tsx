import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { requisitarApi } from '../../../infraestrutura/api';
import { exigirUsuario, obterTokenSessao } from '../../../infraestrutura/sessao';
import { criaturasBestiario, mapearCriaturasApi, type CriaturaBestiarioApi } from '../dados-bestiario';
import { PainelBestiario } from './painel-bestiario';

export const metadata: Metadata = { title: 'Bestiário | D&D' };

export default async function PaginaBestiario({
  searchParams,
}: {
  searchParams: Promise<{ erro?: string; busca?: string; criatura?: string }>;
}) {
  const usuario = await exigirUsuario();
  const { erro, busca, criatura } = await searchParams;

  const token = await obterTokenSessao();
  const resposta = await requisitarApi('/bestiary', undefined, token).catch(() => null);
  if (resposta?.status === 401) redirect('/login');
  const criaturasCustom = resposta?.ok
    ? mapearCriaturasApi(await resposta.json() as CriaturaBestiarioApi[])
    : [];

  // Links dinâmicos dos textos apontam para `?criatura=<id>` (UUID ou `base:<nome>`).
  let buscaInicial = busca;
  if (criatura) {
    const nome = criatura.startsWith('base:')
      ? criaturasBestiario.find((item) => item.nome === criatura.slice('base:'.length))?.nome
      : criaturasCustom.find((item) => item.id === criatura)?.nome;
    buscaInicial = nome ?? busca;
  }

  return (
    <main className="pagina-dnd">
      <header>
        <p className="rotulo-dnd">Referência</p>
        <h1>Bestiário</h1>
        <p className="introducao-dnd">
          Criaturas prontas para usar na mesa, com CA, vida e golpes. Monte um encontro em um clique.
        </p>
      </header>

      {erro && <p className="aviso erro" role="alert">{erro}</p>}

      <PainelBestiario criaturasCustom={criaturasCustom} admin={usuario.role === 'admin'} buscaInicial={buscaInicial} />
    </main>
  );
}
