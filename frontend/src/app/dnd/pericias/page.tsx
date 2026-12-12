import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { requisitarApi } from '../../../infraestrutura/api';
import { exigirUsuario, obterTokenSessao } from '../../../infraestrutura/sessao';
import { BotaoConfirmar } from '../aventuras/[id]/botao-confirmar';
import { atributos } from '../dados-ficha';
import { criarPericia, excluirPericia } from './acoes-pericias';

export const metadata: Metadata = { title: 'Perícias | D&D' };

type PericiaCustom = { id: string; key: string; name: string; ability: string };

export default async function PaginaPericias({
  searchParams,
}: {
  searchParams: Promise<{ erro?: string }>;
}) {
  const usuario = await exigirUsuario();
  if (usuario.role !== 'admin' && !usuario.isMaster) redirect('/dnd');
  const { erro } = await searchParams;

  const token = await obterTokenSessao();
  const resposta = await requisitarApi('/sheets/skills', undefined, token).catch(() => null);
  if (resposta?.status === 401) redirect('/login');
  const periciasCustom: PericiaCustom[] = resposta?.ok ? await resposta.json() : [];

  return (
    <main className="pagina-dnd">
      <header>
        <p className="rotulo-dnd">Administração</p>
        <h1>Perícias</h1>
        <p className="introducao-dnd">
          Crie perícias novas para a mesa. Elas entram na lista de perícias de todas as fichas,
          prontas para receber grau 0, 1 ou 2.
        </p>
      </header>

      {erro && <p className="aviso erro" role="alert">{erro}</p>}

      <section className="painel-dnd" aria-labelledby="titulo-criar-pericia">
        <h2 id="titulo-criar-pericia">Criar perícia</h2>
        <form action={criarPericia} className="formulario-simples formulario-inline">
          <label className="campo">
            <span>Nome da perícia</span>
            <input name="name" maxLength={120} placeholder="Ex.: Pilotagem" required />
          </label>
          <label className="campo">
            <span>Atributo</span>
            <select name="ability" defaultValue="dexterity" required>
              {atributos.map((atributo) => (
                <option key={atributo.chave} value={atributo.chave}>
                  {atributo.nome} ({atributo.sigla})
                </option>
              ))}
            </select>
          </label>
          <div className="acoes-formulario">
            <button type="submit" className="botao-dnd">Criar perícia</button>
          </div>
        </form>
      </section>

      <section className="painel-dnd" aria-labelledby="titulo-lista-pericias">
        <h2 id="titulo-lista-pericias">
          Perícias personalizadas
          <span className="contador-dnd">{periciasCustom.length}</span>
        </h2>

        {periciasCustom.length === 0 ? (
          <div className="estado-vazio">
            <strong>Nenhuma perícia personalizada.</strong>
            <span>Crie a primeira acima e ela aparece para todos os jogadores.</span>
          </div>
        ) : (
          <ul className="lista-pericias-admin">
            {periciasCustom.map((pericia) => {
              const sigla = atributos.find((atributo) => atributo.chave === pericia.ability)?.sigla ?? '';
              return (
                <li key={pericia.id}>
                  <span className="nome">{pericia.name}</span>
                  <span className="attr">{sigla}</span>
                  <form action={excluirPericia}>
                    <input type="hidden" name="periciaId" value={pericia.id} />
                    <BotaoConfirmar
                      mensagem={`Excluir a perícia “${pericia.name}”? Os graus salvos nas fichas serão descartados.`}
                      className="botao-dnd-secundario perigo"
                    >
                      Excluir
                    </BotaoConfirmar>
                  </form>
                </li>
              );
            })}
          </ul>
        )}

        <p className="texto-dnd">
          Ao excluir uma perícia, ela sai da lista de todas as fichas e os graus salvos são
          descartados na próxima leitura. As perícias padrão do D&amp;D não podem ser removidas aqui.
        </p>
      </section>
    </main>
  );
}
