import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { requisitarApi } from '../../../../infraestrutura/api';
import { exigirUsuario, obterTokenSessao } from '../../../../infraestrutura/sessao';
import { aprovarFicha, rejeitarFicha, salvarFicha } from '../../acoes-ficha';
import { atributos, calcularDefesas, normalizarConteudo, rotuloTendencia, type FichaDeUsuario } from '../../dados-ficha';
import { carregarPericiasCustom } from '../../carregar-pericias';
import { FormularioFicha } from '../../formulario-ficha';
import { PainelInventario } from '../../painel-inventario';

export const metadata: Metadata = { title: 'Editar Ficha | D&D' };

function formatarDataHora(iso: string) {
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) return 'data desconhecida';
  return data.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}

function recortar(texto: string, max = 240) {
  const limpo = texto.trim();
  const caracteres = [...limpo];
  return caracteres.length > max ? `${caracteres.slice(0, max).join('')}…` : limpo;
}

export default async function PaginaEdicaoDeFicha(props: { params: Promise<{ usuarioId: string }> }) {
  const { usuarioId } = await props.params;
  const usuario = await exigirUsuario();
  if (usuario.role !== 'admin' && !usuario.isMaster) redirect('/dnd');

  const token = await obterTokenSessao();
  const resposta = await requisitarApi(`/admin/sheets/${encodeURIComponent(usuarioId)}`, undefined, token)
    .catch(() => null);
  if (resposta?.status === 401) redirect('/login');
  if (resposta?.status === 403) redirect('/dnd');
  if (resposta?.status === 404) notFound();

  if (!resposta?.ok) {
    return (
      <main className="pagina-dnd">
        <header>
          <p className="rotulo-dnd">Área do mestre</p>
          <h1>Editar ficha</h1>
          <p className="introducao-dnd">Não foi possível carregar esta ficha agora.</p>
        </header>
        <section className="painel-dnd">
          <div className="acoes-formulario">
            <Link href="/dnd/fichas" className="botao-dnd-secundario">Voltar para a lista</Link>
          </div>
        </section>
      </main>
    );
  }

  const ficha = (await resposta.json()) as FichaDeUsuario;
  const periciasCustom = await carregarPericiasCustom();
  const pendente = ficha.pendingAt ? normalizarConteudo(ficha.pendingContent, periciasCustom) : null;
  const conteudoAtual = normalizarConteudo(ficha.content, periciasCustom);

  return (
    <main className="pagina-dnd">
      <header>
        <p className="rotulo-dnd">Área do mestre</p>
        <h1>Ficha de {ficha.user.name}</h1>
        <p className="introducao-dnd">
          {ficha.editable ? (
            <>
              Você está editando a ficha de <strong>{ficha.user.email}</strong>.{' '}
              {usuario.role === 'admin'
                ? 'Como administrador, você pode salvar a qualquer momento, com ou sem sessão em andamento.'
                : 'As edições do jogador durante a sessão entram por aprovação.'}
            </>
          ) : (
            'A edição direta desta ficha está bloqueada agora.'
          )}
        </p>
      </header>

      {pendente && ficha.pendingAt && (
        <section className="painel-dnd destaque-notas" aria-labelledby="titulo-pendente">
          <h2 id="titulo-pendente">Edição aguardando aprovação</h2>
          <p className="texto-dnd">
            Enviada por {ficha.user.name} em {formatarDataHora(ficha.pendingAt)}.
            Aprovar publica esta versão; recusar descarta a edição.
          </p>
          <div className="notas-destaque">
            <strong>{pendente.characterName.trim() || 'Personagem sem nome'}</strong>
            {' · '}{pendente.race} {pendente.characterClass} · Nível {pendente.level}
            {rotuloTendencia(pendente.alignment) && <>{' · '}{rotuloTendencia(pendente.alignment)}</>}
            <br />
            PV {pendente.hitPoints.current}/{pendente.hitPoints.maximum} · CA {calcularDefesas(pendente).ac} ·
            Deslocamento {pendente.speed}
            <br />
            Atributos:{' '}
            {atributos.map((atributo) => `${atributo.sigla} ${pendente.attributes[atributo.chave]}`).join(' · ')}
            {pendente.powers.length > 0 && (
              <><br />Poderes: {recortar(pendente.powers.map((poder) => poder.name.trim() || 'Sem nome').join(' · '))}</>
            )}
            {(pendente.archetypes.length + pendente.fightingStyles.length + pendente.advantages.length) > 0 && (
              <>
                <br />Arquétipos e estilos:{' '}
                {recortar([
                  ...pendente.archetypes.map((item) => item.name),
                  ...pendente.fightingStyles.map((item) => `Estilo: ${item.name}`),
                  ...pendente.advantages.map((item) => `Vantagem: ${item.name}`),
                ].join(' · '))}
              </>
            )}
            {pendente.languages.length > 0 && (<><br />Idiomas: {pendente.languages.join(' · ')}</>)}
            {pendente.inventory.length > 0 && (
              <><br />Itens: {recortar(pendente.inventory.map((item) => `${item.name}${item.quantity > 1 ? ` ×${item.quantity}` : ''}`).join(' · '))}</>
            )}
            {pendente.history.trim() && (<><br />História: {recortar(pendente.history)}</>)}
            {pendente.notes.trim() && (<><br />Anotações: {recortar(pendente.notes)}</>)}
          </div>
          <div className="acoes-formulario">
            <form action={aprovarFicha}>
              <input type="hidden" name="usuarioId" value={usuarioId} />
              <button type="submit" className="botao-dnd">Aprovar edição</button>
            </form>
            <form action={rejeitarFicha}>
              <input type="hidden" name="usuarioId" value={usuarioId} />
              <button type="submit" className="botao-dnd-secundario">Recusar</button>
            </form>
          </div>
        </section>
      )}

      <PainelInventario
        itens={conteudoAtual.inventory}
        escopo="equipamentos"
        podeEditar={ficha.editable}
        usuarioId={usuarioId}
        donoId={usuarioId}
        titulo={`Equipamentos de ${ficha.user.name}`}
        idTitulo="titulo-equipamentos-mestre"
        descricao="Armas, armaduras e escudos. Durante a sessão, o mestre e o jogador podem editar e equipar diretamente. Fora da sessão, fica somente leitura (o administrador pode editar a qualquer momento)."
      />

      <PainelInventario
        itens={conteudoAtual.inventory}
        escopo="inventario"
        podeEditar={ficha.editable}
        usuarioId={usuarioId}
        donoId={usuarioId}
        titulo={`Inventário geral/outros itens de ${ficha.user.name}`}
        idTitulo="titulo-inventario-mestre"
        descricao="Poções e itens diversos. Durante a sessão, o mestre e o jogador podem adicionar ou remover itens diretamente. Fora da sessão, fica somente leitura (o administrador pode editar a qualquer momento)."
      />

      {ficha.editable ? (
        <>
          <div className="acoes-formulario">
            <Link href="/dnd/fichas" className="botao-dnd-secundario">Voltar para a lista</Link>
          </div>

          <FormularioFicha
            conteudo={conteudoAtual}
            usuarioId={usuarioId}
            periciasCustom={periciasCustom}
            caminhoDeVolta="/dnd/fichas"
            acao={salvarFicha}
          />
        </>
      ) : (
        <section className="painel-dnd" aria-labelledby="titulo-bloqueio">
          <h2 id="titulo-bloqueio">Edição liberada durante a sessão</h2>
          <p className="texto-dnd">
            Pela regra da mesa, a ficha de <strong>{ficha.user.name}</strong> só pode ser editada{' '}
            <strong>durante uma sessão em andamento</strong> da qual ele participe. Quando o mestre iniciar
            a sessão, este formulário é liberado.
          </p>
          <p className="texto-dnd">As anotações do jogador continuam disponíveis a qualquer momento em Minha Ficha.</p>
          <div className="acoes-formulario">
            <Link href="/dnd/fichas" className="botao-dnd">Voltar para a lista</Link>
            <Link href="/dnd/sessoes" className="botao-dnd-secundario">Ver sessões</Link>
          </div>
        </section>
      )}
    </main>
  );
}
