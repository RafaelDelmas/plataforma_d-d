import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { requisitarApi } from '../../../infraestrutura/api';
import { exigirUsuario, obterTokenSessao } from '../../../infraestrutura/sessao';
import { MarcaDado } from '../../marca-dado';
import { BotaoImprimir } from '../botao-imprimir';
import { carregarPericiasCustom } from '../carregar-pericias';
import { FormularioAnotacoes } from '../formulario-anotacoes';
import { PainelInventario } from '../painel-inventario';
import { PainelVida } from '../painel-vida';
import {
  atributos,
  bonusSalvaguarda,
  calcularDefesas,
  defesas,
  formatarBonus,
  modificadorAtributo,
  normalizarConteudo,
  parDefesa,
  pericias,
  porcentagemVida,
  rotuloTendencia,
  siglaAtributo,
  valorPericia,
  type Condicao,
  type ConteudoFicha,
} from '../dados-ficha';

export const metadata: Metadata = { title: 'Minha Ficha | D&D' };

function Pontos({ preenchidos }: { preenchidos: number }) {
  return (
    <span className="pontos" aria-hidden="true">
      {[0, 1, 2].map((indice) => (
        <i key={indice} className={indice < preenchidos ? 'ativo' : undefined} />
      ))}
    </span>
  );
}

function formatarDataHora(iso: string) {
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) return 'data desconhecida';
  return data.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}

function IconeVazio() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3.5 19 7v6.5c0 4-3 6.4-7 7.5-4-1.1-7-3.5-7-7.5V7Z" />
      <path d="M12 8.5v5M9.5 11h5" />
    </svg>
  );
}

export default async function PaginaMinhaFicha() {
  const usuario = await exigirUsuario();
  const token = await obterTokenSessao();
  const resposta = await requisitarApi('/sheets/me', undefined, token).catch(() => null);
  if (resposta?.status === 401) redirect('/login');

  const primeiroNome = usuario.name.trim().split(/\s+/)[0] ?? usuario.name;
  const corpo = resposta?.ok ? await resposta.json() : null;
  const periciasCustom = await carregarPericiasCustom();
  const listaPericias = [...pericias, ...periciasCustom];
  const ficha: ConteudoFicha | null = corpo ? normalizarConteudo(corpo.content, periciasCustom) : null;
  const pendenteEm: string | null = corpo?.pendingAt ?? null;
  const sessaoAoVivo: { id: string; name: string } | null = corpo?.liveSession ?? null;
  const condicoesMinhas: Condicao[] = corpo?.conditions ?? [];

  if (!ficha) {
    return (
      <main className="pagina-dnd">
        <header>
          <p className="rotulo-dnd">Personagem</p>
          <h1>Minha Ficha</h1>
          <p className="introducao-dnd">Não foi possível carregar a ficha agora.</p>
        </header>
        <section className="painel-dnd">
          <p className="texto-dnd">Tente novamente em instantes. Se o problema continuar, fale com o administrador.</p>
          <div className="acoes-formulario">
            <Link href="/dnd" className="botao-dnd-secundario">Voltar</Link>
          </div>
        </section>
      </main>
    );
  }

  const nomePersonagem = ficha.characterName.trim() || 'Personagem sem nome';
  const meta = [ficha.race, ficha.characterClass, ficha.background, rotuloTendencia(ficha.alignment)]
    .map((parte) => parte.trim())
    .filter(Boolean)
    .join(' · ');
  const defesasTotais = calcularDefesas(ficha);
  const periciasDestaque = listaPericias
    .map((pericia) => ({ nome: pericia.nome, valor: valorPericia(ficha, pericia.chave) }))
    .filter((pericia) => pericia.valor !== 0)
    .sort((a, b) => b.valor - a.valor)
    .slice(0, 6);

  return (
    <main className="pagina-dnd">
      <header className="cabecalho-ficha">
        <span className="retrato-ficha"><MarcaDado /></span>
        <div className="identidade-ficha">
          <p className="rotulo-dnd">Personagem</p>
          <h1>{nomePersonagem}</h1>
          <p className="meta-ficha">{meta || 'Raça, classe e antecedente ainda não definidos'}</p>
          <ul className="chips-ficha">
            <li className="chip-ficha">Jogador · {primeiroNome}</li>
            <li className="chip-ficha">{ficha.hitPoints.current} / {ficha.hitPoints.maximum} PV</li>
          </ul>
        </div>
        <div className="selo-nivel">
          <span>Nível</span>
          <strong>{ficha.level}</strong>
        </div>
        <div className="acoes-cabecalho-ficha">
          <BotaoImprimir className="cabecalho-acao" titulo={`${nomePersonagem} — Ficha`} />
          <Link href="/dnd/minha-ficha/editar" className="botao-dnd cabecalho-acao">
            Editar ficha
          </Link>
        </div>
      </header>

      <section className="painel-dnd resumo-combate" id="combate" aria-labelledby="titulo-combate">
        <div className="resumo-combate-topo">
          <h2 id="titulo-combate">Modo combate</h2>
          <span className="resumo-combate-nota">Visão rápida para a mesa</span>
        </div>
        <dl className="resumo-combate-recursos">
          <div>
            <dt>CA</dt>
            <dd>{defesasTotais.ac}</dd>
          </div>
          <div>
            <dt>PV</dt>
            <dd>{ficha.hitPoints.current}/{ficha.hitPoints.maximum}</dd>
          </div>
          <div>
            <dt>Iniciativa</dt>
            <dd>{formatarBonus(ficha.initiative)}</dd>
          </div>
          <div>
            <dt>Deslocamento</dt>
            <dd>{ficha.speed}</dd>
          </div>
        </dl>
        <div className="resumo-combate-rodape">
          <ul className="resumo-combate-defesas" aria-label="Defesas">
            <li>
              <span>Fort</span>
              <strong>{defesasTotais.fortitude}</strong>
            </li>
            <li>
              <span>Ref</span>
              <strong>{defesasTotais.reflex}</strong>
            </li>
            <li>
              <span>Von</span>
              <strong>{defesasTotais.will}</strong>
            </li>
          </ul>
          <div className="resumo-combate-pericias">
            <span className="resumo-combate-rotulo">Perícias principais</span>
            {periciasDestaque.length > 0 ? (
              <ul>
                {periciasDestaque.map((pericia) => (
                  <li key={pericia.nome}>
                    <span>{pericia.nome}</span>
                    <strong>{formatarBonus(pericia.valor)}</strong>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="texto-dnd">Nenhuma perícia pontuada ainda.</p>
            )}
          </div>
        </div>
      </section>

      <nav className="atalhos-sessao-mobile" aria-label="Ir para uma seção da ficha">
        <a href="#combate">Combate</a>
        <a href="#recursos">Recursos</a>
        <a href="#atributos">Atributos</a>
        <a href="#defesas">Defesas</a>
        <a href="#pericias">Perícias</a>
        <a href="#itens">Itens</a>
        <a href="#poderes">Poderes</a>
        <a href="#idiomas">Idiomas</a>
        <a href="#historia">História</a>
        <a href="#anotacoes">Anotações</a>
      </nav>

      {pendenteEm && (
        <section className="painel-dnd destaque-notas" aria-labelledby="titulo-aprovacao">
          <h2 id="titulo-aprovacao">Edição aguardando aprovação</h2>
          <p className="texto-dnd">
            Você enviou uma edição em {formatarDataHora(pendenteEm)} que aguarda a aprovação do mestre.
            A versão aprovada continua exibida abaixo; uma nova edição substitui a pendente.
          </p>
        </section>
      )}

      {sessaoAoVivo && (
        <PainelVida
          sessaoId={sessaoAoVivo.id}
          sessaoNome={sessaoAoVivo.name}
          usuarioId={usuario.id}
          vida={{ current: ficha.hitPoints.current, maximum: ficha.hitPoints.maximum }}
          condicoes={condicoesMinhas}
        />
      )}

      <section className="painel-dnd recursos-ficha" aria-labelledby="titulo-recursos" id="recursos">
        <h2 id="titulo-recursos">Recursos</h2>
        <dl className="grade-recursos">
          <div className="recurso">
            <dt>Classe de Armadura</dt>
            <dd>{defesasTotais.ac}</dd>
          </div>
          <div className="recurso">
            <dt>Pontos de Vida</dt>
            <dd>{ficha.hitPoints.current}/{ficha.hitPoints.maximum}</dd>
          </div>
          <div className="recurso">
            <dt>Iniciativa</dt>
            <dd>{formatarBonus(ficha.initiative)}</dd>
          </div>
          <div className="recurso">
            <dt>Deslocamento</dt>
            <dd>{ficha.speed}</dd>
          </div>
        </dl>
        <div className="barra-vida">
          <div className="rotulo-barra">
            <span>Pontos de vida</span>
            <span>{ficha.hitPoints.current} / {ficha.hitPoints.maximum}</span>
          </div>
          <div className="trilho-barra">
            <span className="preenchimento-barra" style={{ width: `${porcentagemVida(ficha)}%` }} />
          </div>
        </div>
      </section>

      <div className="ficha-grade">
        <div className="coluna-ficha">
          <section className="painel-dnd" aria-labelledby="titulo-atributos" id="atributos">
            <h2 id="titulo-atributos">Atributos</h2>
            <dl className="grade-atributos">
              {atributos.map((atributo) => (
                <div key={atributo.chave} className="atributo">
                  <dt>{atributo.sigla}</dt>
                  <dd>{ficha.attributes[atributo.chave]}</dd>
                  <span className="modificador" title={atributo.nome}>
                    {formatarBonus(modificadorAtributo(ficha.attributes[atributo.chave]))}
                  </span>
                </div>
              ))}
            </dl>
          </section>

          <section className="painel-dnd" aria-labelledby="titulo-testes">
            <h2 id="titulo-testes">Testes de resistência</h2>
            <ul className="lista-pericias">
              {atributos.map((atributo) => (
                <li key={atributo.chave} className="pericia">
                  <Pontos preenchidos={ficha.savingThrows.includes(atributo.chave) ? 1 : 0} />
                  <span className="nome">{atributo.nome}</span>
                  <span className="attr">{atributo.sigla}</span>
                  <span className="valor">{formatarBonus(bonusSalvaguarda(ficha, atributo.chave))}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="painel-dnd" aria-labelledby="titulo-defesas" id="defesas">
            <h2 id="titulo-defesas">Defesas</h2>
            <ul className="lista-pericias">
              {defesas.map((defesa) => {
                const [primeiro, segundo] = defesa.par;
                const modificador = Math.max(
                  modificadorAtributo(ficha.attributes[primeiro]),
                  modificadorAtributo(ficha.attributes[segundo]),
                );
                const detalhe =
                  `Base ${ficha.defenseExtras.base} · ${parDefesa(defesa)} ${formatarBonus(modificador)}` +
                  ` · ⌊nível/2⌋ +${Math.floor(ficha.level / 2)}` +
                  ` · extra ${formatarBonus(ficha.defenseExtras[defesa.chave])}`;
                return (
                  <li key={defesa.chave} className="pericia pericia-com-valor" title={detalhe}>
                    <span className="valor">{defesasTotais[defesa.chave]}</span>
                    <span className="nome">{defesa.nome}</span>
                    <span className="attr">{parDefesa(defesa)}</span>
                  </li>
                );
              })}
            </ul>
          </section>
        </div>

        <div className="coluna-ficha">
          <section className="painel-dnd" aria-labelledby="titulo-pericias" id="pericias">
            <h2 id="titulo-pericias">Perícias</h2>
            <ul className="lista-pericias">
              {listaPericias.map((pericia) => (
                <li key={pericia.chave} className="pericia pericia-com-valor">
                  <span className="valor">{formatarBonus(valorPericia(ficha, pericia.chave))}</span>
                  <span className="nome">{pericia.nome}</span>
                  <span className="attr">{siglaAtributo(pericia.atributo)}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <section className="painel-dnd largo-ficha" aria-labelledby="titulo-poderes" id="poderes">
          <h2 id="titulo-poderes">Magias, habilidades e poderes</h2>
          {ficha.powers.length > 0 ? (
            <ul className="lista-poderes">
              {ficha.powers.map((poder, indice) => (
                <li key={indice} className="poder-ficha">
                  <div className="poder-cabecalho">
                    <strong>{poder.name.trim() || 'Sem nome'}</strong>
                    {poder.level !== null && <span className="poder-nivel">Nível {poder.level}</span>}
                  </div>
                  {poder.description.trim() && (
                    <p className="texto-dnd texto-quebrado">{poder.description}</p>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <div className="estado-vazio">
              <IconeVazio />
              <strong>Nada registrado.</strong>
              <span>Edite a ficha para adicionar magias, habilidades e poderes.</span>
            </div>
          )}
        </section>

        <section className="largo-ficha" id="itens">
          <PainelInventario
            itens={ficha.inventory}
            podeEditar={Boolean(sessaoAoVivo)}
            donoId={usuario.id}
            sessaoId={sessaoAoVivo?.id ?? null}
            titulo="Itens e equipamento"
          />
        </section>

        <section className="painel-dnd largo-ficha" aria-labelledby="titulo-idiomas" id="idiomas">
          <h2 id="titulo-idiomas">Idiomas</h2>
          {ficha.languages.length > 0 ? (
            <ul className="chips-ficha">
              {ficha.languages.map((idioma, indice) => (
                <li key={`${idioma}-${indice}`} className="chip-ficha">{idioma}</li>
              ))}
            </ul>
          ) : (
            <div className="estado-vazio">
              <IconeVazio />
              <strong>Nenhum idioma registrado.</strong>
              <span>Edite a ficha para adicionar idiomas.</span>
            </div>
          )}
        </section>

        <section className="painel-dnd largo-ficha" aria-labelledby="titulo-historia" id="historia">
          <h2 id="titulo-historia">História do personagem</h2>
          {ficha.history.trim() ? (
            <p className="texto-dnd texto-quebrado">{ficha.history}</p>
          ) : (
            <div className="estado-vazio">
              <IconeVazio />
              <strong>Nada registrado.</strong>
              <span>Edite a ficha para contar a história do personagem.</span>
            </div>
          )}
        </section>

        <section className="painel-dnd largo-ficha" aria-labelledby="titulo-observacoes" id="anotacoes">
          <h2 id="titulo-observacoes">Anotações</h2>
          <FormularioAnotacoes notas={ficha.notes} />
          <p className="texto-dnd texto-quebrado anotacoes-impressao">{ficha.notes.trim() || 'Sem anotações.'}</p>
        </section>
      </div>
    </main>
  );
}
