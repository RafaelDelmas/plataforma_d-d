import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { requisitarApi } from '../../../../infraestrutura/api';
import { exigirUsuario, obterTokenSessao } from '../../../../infraestrutura/sessao';
import { salvarFicha } from '../../acoes-ficha';
import { carregarPericiasCustom } from '../../carregar-pericias';
import { normalizarConteudo } from '../../dados-ficha';
import { FormularioFicha } from '../../formulario-ficha';
import { AvisoEdicaoInicial } from '../aviso-edicao-inicial';

export const metadata: Metadata = { title: 'Editar Ficha | D&D' };

function formatarDataHora(iso: string) {
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) return 'data desconhecida';
  return data.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}

export default async function PaginaEditarMinhaFicha() {
  await exigirUsuario();
  const token = await obterTokenSessao();
  const resposta = await requisitarApi('/sheets/me', undefined, token).catch(() => null);
  if (resposta?.status === 401) redirect('/login');

  if (!resposta?.ok) {
    return (
      <main className="pagina-dnd">
        <header>
          <p className="rotulo-dnd">Personagem</p>
          <h1>Editar ficha</h1>
          <p className="introducao-dnd">Não foi possível carregar a ficha agora.</p>
        </header>
        <section className="painel-dnd">
          <div className="acoes-formulario">
            <Link href="/dnd/minha-ficha" className="botao-dnd-secundario">Voltar</Link>
          </div>
        </section>
      </main>
    );
  }

  const corpo = await resposta.json();
  const periciasCustom = await carregarPericiasCustom();
  const ficha = normalizarConteudo(corpo.pendingContent ?? corpo.content, periciasCustom);
  const editavel = corpo.editable === true;
  const pendenteEm: string | null = corpo.pendingAt ?? null;
  const hasSheet = corpo.hasSheet === true;
  const initialEditUntil: string | null = corpo.initialEditUntil ?? null;
  const inInitialEditWindow = corpo.inInitialEditWindow === true && Boolean(initialEditUntil);

  if (!editavel) {
    return (
      <main className="pagina-dnd">
        <header>
          <p className="rotulo-dnd">Personagem</p>
          <h1>Editar minha ficha</h1>
          <p className="introducao-dnd">A edição da ficha está bloqueada agora.</p>
        </header>

        <section className="painel-dnd" aria-labelledby="titulo-bloqueio">
          <h2 id="titulo-bloqueio">Edição liberada na sessão ou nos primeiros 5 minutos</h2>
          <p className="texto-dnd">
            A ficha pode ser editada <strong>durante uma sessão em andamento</strong> da qual você
            participe e, depois do primeiro salvamento, por <strong>5 minutos</strong> mesmo fora de
            sessão. Passado esse prazo, somente o administrador pode editar (ou o mestre durante a
            sessão, com aprovação).
          </p>
          <p className="texto-dnd">
            Suas <strong>anotações</strong> continuam disponíveis a qualquer momento, mesmo fora de sessão.
          </p>
          <div className="acoes-formulario">
            <Link href="/dnd/minha-ficha" className="botao-dnd">Ver minha ficha</Link>
            <Link href="/dnd/minha-ficha#anotacoes" className="botao-dnd-secundario">Ir para anotações</Link>
            <Link href="/dnd/sessoes" className="botao-dnd-secundario">Ver sessões</Link>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="pagina-dnd">
      <header>
        <p className="rotulo-dnd">Personagem</p>
        <h1>{hasSheet ? 'Editar minha ficha' : 'Crie sua primeira ficha'}</h1>
        <p className="introducao-dnd">
          {hasSheet
            ? 'Preencha os campos e clique em Salvar ficha. Durante a sessão, a edição vai para aprovação do mestre.'
            : 'Bem-vindo(a)! Comece preenchendo o nome e os dados do seu personagem. Ao salvar a primeira vez, sua ficha é criada e você ganha 5 minutos para continuar ajustando, mesmo fora de sessão.'}
        </p>
      </header>

      {!hasSheet && (
        <section className="painel-dnd onboarding-criacao" aria-labelledby="titulo-onboarding">
          <h2 id="titulo-onboarding">Como funciona a primeira ficha</h2>
          <ol className="onboarding-passos">
            <li>
              <strong>Preencha os dados do personagem.</strong> Você pode usar as sanfonas para abrir só
              as seções que quiser editar.
            </li>
            <li>
              <strong>Clique em “Salvar ficha”.</strong> A primeira versão é salva na hora, sem precisar
              esperar uma sessão ou aprovação.
            </li>
            <li>
              <strong>Ajuste por 5 minutos.</strong> Depois do primeiro salvamento, você pode continuar
              editando e salvando por 5 minutos. Passado esse prazo, a ficha só pode ser editada pelo
              administrador ou durante uma sessão ativa (com aprovação do mestre).
            </li>
          </ol>
        </section>
      )}

      {hasSheet && inInitialEditWindow && initialEditUntil && (
        <AvisoEdicaoInicial prazo={initialEditUntil} />
      )}

      {pendenteEm && (
        <section className="painel-dnd destaque-notas" aria-labelledby="titulo-pendente">
          <h2 id="titulo-pendente">Edição pendente</h2>
          <p className="texto-dnd">
            Sua última edição (enviada em {formatarDataHora(pendenteEm)}) aguarda aprovação do mestre.
            Ao salvar novamente, ela será substituída.
          </p>
        </section>
      )}

      <FormularioFicha
        conteudo={ficha}
        periciasCustom={periciasCustom}
        caminhoDeVolta="/dnd/minha-ficha"
        acao={salvarFicha}
      />
    </main>
  );
}
