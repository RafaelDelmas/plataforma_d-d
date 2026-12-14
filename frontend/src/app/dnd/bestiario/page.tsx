import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { requisitarApi } from '../../../infraestrutura/api';
import { exigirUsuario, obterTokenSessao } from '../../../infraestrutura/sessao';
import { mapearCriaturasApi, type CriaturaBestiarioApi } from '../dados-bestiario';
import { PainelBestiario } from './painel-bestiario';

export const metadata: Metadata = { title: 'Bestiário | D&D' };

export default async function PaginaBestiario({
  searchParams,
}: {
  searchParams: Promise<{ erro?: string; busca?: string }>;
}) {
  const usuario = await exigirUsuario();
  const { erro, busca } = await searchParams;

  const token = await obterTokenSessao();
  const resposta = await requisitarApi('/bestiary', undefined, token).catch(() => null);
  if (resposta?.status === 401) redirect('/login');
  const criaturasCustom = resposta?.ok
    ? mapearCriaturasApi(await resposta.json() as CriaturaBestiarioApi[])
    : [];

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

      <PainelBestiario criaturasCustom={criaturasCustom} admin={usuario.role === 'admin'} buscaInicial={busca} />
    </main>
  );
}
