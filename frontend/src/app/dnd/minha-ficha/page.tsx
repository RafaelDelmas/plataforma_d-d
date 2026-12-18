import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { requisitarApi } from '../../../infraestrutura/api';
import { exigirUsuario, obterTokenSessao } from '../../../infraestrutura/sessao';
import { MarcaDado } from '../../marca-dado';
import { BotaoImprimir } from '../botao-imprimir';
import { carregarPericiasCustom } from '../carregar-pericias';
import { EdicaoRapida } from '../edicao-rapida';
import { FormularioAnotacoes } from '../formulario-anotacoes';
import { ListaPoderesFicha } from '../lista-poderes-ficha';
import { PainelEquipamento } from '../painel-equipamento';
import { PainelInventario } from '../painel-inventario';
import { PainelMoedas } from '../painel-moedas';
import { PainelVida } from '../painel-vida';
import { AtualizacaoPeriodica } from '../atualizacao-periodica';
import { Sanfonas } from '../sanfonas';
import { ehItemEquipamento } from '../dados-itens';
import { AtalhosFicha, type AtalhoFicha } from './atalhos-ficha';
import { AvisoEdicaoInicial } from './aviso-edicao-inicial';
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

export default async function PaginaMinhaFicha({
  searchParams,
}: {
  searchParams: Promise<{ criada?: string }>;
}) {
  const usuario = await exigirUsuario();
  const { criada } = await searchParams;
  const token = await obterTokenSessao();
  const resposta = await requisitarApi('/sheets/me', undefined, token).catch(() => null);
  if (resposta?.status === 401) redirect('/login');

  const primeiroNome = usuario.name.trim().split(/\s+/)[0] ?? usuario.name;
  const corpo = resposta?.ok ? await resposta.json() : null;
  const periciasCustom = await carregarPericiasCustom();
  const listaPericias = [...pericias, ...periciasCustom];
  const ficha: ConteudoFicha | null = corpo ? normalizarConteudo(corpo.content, periciasCustom) : null;
  const pendenteEm: string | null = corpo?.pendingAt ?? null;
  const sessaoAoVivo: { id: string; name: string; adventureId?: string | null } | null = corpo?.liveSession ?? null;
  const condicoesMinhas: Condicao[] = corpo?.conditions ?? [];
  const semFicha = corpo?.hasSheet === false;
  const initialEditUntil: string | null = corpo?.initialEditUntil ?? null;
  const inInitialEditWindow = corpo?.inInitialEditWindow === true && Boolean(initialEditUntil);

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

  if (semFicha) {
    return (
      <main className="pagina-dnd">
        <header className="cabecalho-ficha">
          <span className="retrato-ficha"><MarcaDado /></span>
          <div className="identidade-ficha">
            <p className="rotulo-dnd">Personagem</p>
            <h1>Crie sua primeira ficha</h1>
            <p className="meta-ficha">Olá, {primeiroNome}! Seu personagem ainda não foi criado.</p>
          </div>
        </header>

        <section className="painel-dnd onboarding-criacao" aria-labelledby="titulo-primeira-ficha">
          <h2 id="titulo-primeira-ficha">Vamos começar pelo seu personagem</h2>
          <p className="texto-dnd">
            Preencha nome, raça, classe, atributos, vida, poderes e o que mais quiser. Ao salvar a
            primeira vez, sua ficha fica pronta na hora e você tem <strong>5 minutos</strong> para
            continuar editando, mesmo fora de sessão. Depois disso, somente o administrador (ou uma
            sessão ativa, com aprovação do mestre) pode alterar a ficha.
          </p>
          <ol className="onboarding-passos">
            <li><strong>Abra o editor</strong> e preencha os dados do personagem nas sanfonas.</li>
            <li><strong>Salve a primeira vez</strong> para criar a ficha sem esperar sessão nem aprovação.</li>
            <li><strong>Aproveite os 5 minutos</strong> para revisar e ajustar detalhes antes do bloqueio.</li>
          </ol>
          <div className="acoes-formulario">
            <Link href="/dnd/minha-ficha/editar?primeira=1" className="botao-dnd">
              Criar minha primeira ficha
            </Link>
            <Link href="/dnd" className="botao-dnd-secundario">Voltar para o início</Link>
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
  const poderesComLimite = ficha.powers.filter(
    (poder) => poder.uses.trim().length > 0 || poder.usesMax !== null,
  ).length;
  const periciasPontuadas = listaPericias.filter((pericia) => valorPericia(ficha, pericia.chave) !== 0).length;
  const equipamentos = ficha.inventory.filter((item) => ehItemEquipamento(item));
  const itensInventario = ficha.inventory.filter((item) => !ehItemEquipamento(item));
  const equipamentosEquipados = equipamentos.filter((item) => item.equipped).length;
  const unidadesInventario = itensInventario.reduce((total, item) => total + item.quantity, 0);
  const totalArquetipos = ficha.archetypes.length + ficha.fightingStyles.length;
  const palavrasAnotacoes = ficha.notes.trim() ? ficha.notes.trim().split(/\s+/).length : 0;
  const atalhosFicha: AtalhoFicha[] = [
    ...(sessaoAoVivo
      ? [
          { href: '#edicao-rapida', rotulo: '⚡ Edição rápida', destaque: true, evento: 'edicao-rapida:abrir' },
          { href: '#vida', rotulo: '❤️ Vida', destaque: true },
        ]
      : []),
    { href: '#equipamentos', rotulo: '⚔️ Equipamentos' },
    { href: '#inventario', rotulo: '🎒 Inventário geral/outros itens' },
    { href: '#moedas', rotulo: '🪙 Moedas' },
    { href: '#anotacoes', rotulo: '📝 Anotações' },
    { href: '#poderes', rotulo: '✨ Poderes' },
    { href: '#combate', rotulo: '⚔️ Combate' },
    { href: '#pericias', rotulo: '🎯 Perícias' },
    { href: '#atributos', rotulo: '📜 Atributos' },
  ];

  return (
    <main className="pagina-dnd">
      <AtualizacaoPeriodica ativo={Boolean(sessaoAoVivo)} intervalo={4000} />
      <header className="cabecalho-ficha">
        <span className="retrato-ficha"><MarcaDado /></span>
        <div className="identidade-ficha">
          <p className="rotulo-dnd">Personagem</p>
          <h1>{nomePersonagem}</h1>
          <p className="meta-ficha">{meta || 'Raça, classe e antecedente ainda não definidos'}</p>
          <ul className="chips-ficha">
            <li className="chip-ficha">Jogador · {primeiroNome}</li>
            <li className="chip-ficha">{ficha.hitPoints.current} / {ficha.hitPoints.maximum} PV</li>
            {sessaoAoVivo && (
              <li className="chip-ficha chip-ao-vivo">
                <span className="ponto-ao-vivo" aria-hidden="true" /> Sessão ao vivo
              </li>
            )}
          </ul>
        </div>
        <div className="selo-nivel">
          <span>Nível</span>
          <strong>{ficha.level}</strong>
        </div>
        <div className="acoes-cabecalho-ficha">
          <BotaoImprimir className="cabecalho-acao" titulo={`${nomePersonagem} — Ficha`} />
          {sessaoAoVivo && (
            <EdicaoRapida
              sessaoId={sessaoAoVivo.id}
              sessaoNome={sessaoAoVivo.name}
              usuarioId={usuario.id}
              moedas={ficha.coins}
              poderes={ficha.powers}
              itens={ficha.inventory}
              notas={ficha.notes}
            />
          )}
          <Link href="/dnd/minha-ficha/editar" className="botao-dnd cabecalho-acao">
            Editar ficha
          </Link>
        </div>
      </header>

      <AtalhosFicha atalhos={atalhosFicha} />

      {inInitialEditWindow && initialEditUntil && (
        <AvisoEdicaoInicial prazo={initialEditUntil} modo={criada ? 'criacao' : 'edicao'} />
      )}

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
        <div id="vida" className="vida-ao-vivo">
          <PainelVida
            sessaoId={sessaoAoVivo.id}
            sessaoNome={sessaoAoVivo.name}
            usuarioId={usuario.id}
            vida={{ current: ficha.hitPoints.current, maximum: ficha.hitPoints.maximum }}
            condicoes={condicoesMinhas}
          />
        </div>
      )}

      <section className="painel-dnd resumo-combate" id="combate" aria-labelledby="titulo-combate">
        <div className="resumo-combate-topo">
          <h2 id="titulo-combate">Resumo de combate</h2>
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
        <div className="barra-vida resumo-combate-vida">
          <div className="rotulo-barra">
            <span>Pontos de vida</span>
            <span>{ficha.hitPoints.current} / {ficha.hitPoints.maximum}</span>
          </div>
          <div className="trilho-barra">
            <span className="preenchimento-barra" style={{ width: `${porcentagemVida(ficha)}%` }} />
          </div>
        </div>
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

      <section className="painel-dnd resumo-ficha" id="resumo" aria-labelledby="titulo-resumo">
        <div className="resumo-ficha-topo">
          <h2 id="titulo-resumo">Resumo da ficha</h2>
          <span className="resumo-ficha-nota">Visão rápida e atalhos</span>
        </div>
        <ul className="resumo-cartoes">
          <li>
            <a href="#poderes" className="resumo-cartao">
              <span className="resumo-cartao-rotulo">Habilidades e magias</span>
              <strong>{ficha.powers.length}</strong>
              <small>
                {poderesComLimite > 0
                  ? `${poderesComLimite} com limite de uso`
                  : 'Nenhum limite registrado'}
              </small>
            </a>
          </li>
          <li>
            <a href="#arquetipos" className="resumo-cartao">
              <span className="resumo-cartao-rotulo">Arquétipos e estilos</span>
              <strong>{totalArquetipos}</strong>
              <small>
                {ficha.advantages.length === 1
                  ? '1 vantagem'
                  : `${ficha.advantages.length} vantagens`}
              </small>
            </a>
          </li>
          <li>
            <a href="#equipamentos" className="resumo-cartao">
              <span className="resumo-cartao-rotulo">Equipamentos</span>
              <strong>{equipamentosEquipados}</strong>
              <small>
                {equipamentosEquipados === 1 ? '1 equipado' : `${equipamentosEquipados} equipados`}
                {' · '}{equipamentos.length} {equipamentos.length === 1 ? 'arma/armadura' : 'armas/armaduras'}
              </small>
            </a>
          </li>
          <li>
            <a href="#inventario" className="resumo-cartao">
              <span className="resumo-cartao-rotulo">Inventário geral/outros itens</span>
              <strong>{itensInventario.length}</strong>
              <small>
                {itensInventario.length === 1 ? '1 item' : `${itensInventario.length} itens`}
                {' · '}{unidadesInventario} {unidadesInventario === 1 ? 'unidade' : 'unidades'}
              </small>
            </a>
          </li>
          <li>
            <a href="#moedas" className="resumo-cartao">
              <span className="resumo-cartao-rotulo">Moedas</span>
              <strong>🪙 {ficha.coins.gold.toLocaleString('pt-BR')} PO</strong>
              <small>🥈 {ficha.coins.silver.toLocaleString('pt-BR')} PP</small>
            </a>
          </li>
          <li>
            <a href="#idiomas" className="resumo-cartao">
              <span className="resumo-cartao-rotulo">Idiomas</span>
              <strong>{ficha.languages.length}</strong>
              <small>{ficha.languages.slice(0, 3).join(' · ') || 'Nenhum registrado'}</small>
            </a>
          </li>
          <li>
            <a href="#anotacoes" className="resumo-cartao resumo-cartao-anotacoes">
              <span className="resumo-cartao-rotulo">Anotações</span>
              <strong>{palavrasAnotacoes}</strong>
              <small>
                {palavrasAnotacoes > 0
                  ? `${palavrasAnotacoes === 1 ? 'palavra' : 'palavras'} · toque para editar`
                  : 'Toque para escrever'}
              </small>
            </a>
          </li>
        </ul>
      </section>

      <Sanfonas
        secoes={[
          {
            id: 'atributos',
            rotulo: 'Atributos, testes e defesas',
            icone: '📜',
            resumo: `Nível ${ficha.level} · CA ${defesasTotais.ac}`,
            conteudo: (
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
                </div>

                <div className="coluna-ficha">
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
              </div>
            ),
          },
          {
            id: 'pericias',
            rotulo: 'Perícias',
            icone: '🎯',
            resumo: `${periciasPontuadas} pontuadas`,
            conteudo: (
              <div className="ficha-grade">
                <section className="painel-dnd largo-ficha" aria-labelledby="titulo-pericias" id="pericias">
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
            ),
          },
          {
            id: 'habilidades',
            rotulo: 'Magias, habilidades e poderes',
            icone: '✨',
            resumo: `${ficha.powers.length} ${ficha.powers.length === 1 ? 'registro' : 'registros'} · ${poderesComLimite} com limite`,
            conteudo: (
              <div className="ficha-grade">
                <section className="painel-dnd largo-ficha" aria-label="Magias, habilidades e poderes" id="poderes">
                  {ficha.powers.length > 0 ? (
                    <ListaPoderesFicha poderes={ficha.powers} />
                  ) : (
                    <div className="estado-vazio">
                      <IconeVazio />
                      <strong>Nada registrado.</strong>
                      <span>Edite a ficha para adicionar magias, habilidades e poderes.</span>
                    </div>
                  )}
                  {sessaoAoVivo && (
                    <p className="texto-dnd dica-ao-vivo">
                      Durante a sessão, use <strong>⚡ Edição rápida</strong> para registrar o uso das
                      magias e poderes com limite; o descanso do mestre restaura os usos.
                    </p>
                  )}
                </section>
              </div>
            ),
          },
          {
            id: 'talentos',
            rotulo: 'Arquétipos, estilos de luta e vantagens',
            icone: '🏅',
            resumo: `${ficha.archetypes.length} arquétipos · ${ficha.fightingStyles.length} estilos · ${ficha.advantages.length} vantagens`,
            conteudo: (
              <div className="ficha-grade">
                <section className="painel-dnd largo-ficha" aria-label="Arquétipos, estilos de luta e vantagens" id="arquetipos">
                  <div className="grade-talentos">
                    <div className="grupo-talentos">
                      <h3>Arquétipos</h3>
                      {ficha.archetypes.length > 0 ? (
                        <ul className="chips-ficha chips-talentos">
                          {ficha.archetypes.map((arquetipo, indice) => (
                            <li key={`${arquetipo}-${indice}`} className="chip-ficha">{arquetipo}</li>
                          ))}
                        </ul>
                      ) : (
                        <p className="texto-dnd resumo-vazio">Nenhum arquétipo registrado.</p>
                      )}
                    </div>
                    <div className="grupo-talentos">
                      <h3>Estilos de luta</h3>
                      {ficha.fightingStyles.length > 0 ? (
                        <ul className="chips-ficha chips-talentos">
                          {ficha.fightingStyles.map((estilo, indice) => (
                            <li key={`${estilo}-${indice}`} className="chip-ficha">{estilo}</li>
                          ))}
                        </ul>
                      ) : (
                        <p className="texto-dnd resumo-vazio">Nenhum estilo registrado.</p>
                      )}
                    </div>
                    <div className="grupo-talentos">
                      <h3>Vantagens</h3>
                      {ficha.advantages.length > 0 ? (
                        <ul className="chips-ficha chips-talentos">
                          {ficha.advantages.map((vantagem, indice) => (
                            <li key={`${vantagem}-${indice}`} className="chip-ficha">{vantagem}</li>
                          ))}
                        </ul>
                      ) : (
                        <p className="texto-dnd resumo-vazio">Nenhuma vantagem registrada.</p>
                      )}
                    </div>
                  </div>
                </section>
              </div>
            ),
          },
          {
            id: 'equipamentos',
            rotulo: 'Equipamentos',
            icone: '⚔️',
            resumo: `${equipamentosEquipados} equipado(s) · ${equipamentos.length} ${equipamentos.length === 1 ? 'equipamento' : 'equipamentos'}`,
            conteudo: (
              <div className="ficha-grade">
                <div id="equipamentos">
                  {sessaoAoVivo ? (
                    <PainelInventario
                      itens={ficha.inventory}
                      escopo="equipamentos"
                      podeEditar
                      donoId={usuario.id}
                      sessaoId={sessaoAoVivo.id}
                      titulo="Equipamentos"
                      idTitulo="titulo-equipamentos-ficha"
                      descricao="Armas, armaduras e escudos. Marque como “Equipado” o que está em uso; o que não estiver equipado fica na reserva. Durante a sessão, edite direto por aqui ou pela Edição rápida, sem aprovação."
                    />
                  ) : (
                    <PainelEquipamento itens={ficha.inventory} />
                  )}
                </div>
              </div>
            ),
          },
          {
            id: 'inventario',
            rotulo: 'Inventário geral/outros itens',
            icone: '🎒',
            resumo: `${itensInventario.length} ${itensInventario.length === 1 ? 'item' : 'itens'} · ${unidadesInventario} ${unidadesInventario === 1 ? 'unidade' : 'unidades'}`,
            conteudo: (
              <div className="ficha-grade">
                <div id="inventario">
                  <PainelInventario
                    itens={ficha.inventory}
                    escopo="inventario"
                    podeEditar={Boolean(sessaoAoVivo)}
                    donoId={usuario.id}
                    sessaoId={sessaoAoVivo?.id ?? null}
                    titulo="Inventário geral/outros itens"
                    idTitulo="titulo-inventario-ficha"
                    descricao="Poções, itens gerais, tesouros e outros itens diversos. Durante a sessão, adicione ou edite direto pelo celular, sem aprovação da ficha."
                  />
                </div>
              </div>
            ),
          },
          {
            id: 'moedas',
            rotulo: 'Moedas',
            icone: '🪙',
            resumo: `${ficha.coins.gold.toLocaleString('pt-BR')} PO · ${ficha.coins.silver.toLocaleString('pt-BR')} PP`,
            conteudo: (
              <div className="ficha-grade">
                <section className="painel-dnd largo-ficha moedas-ficha" aria-label="Moedas" id="moedas">
                  <PainelMoedas moedas={ficha.coins} podeEditar={Boolean(sessaoAoVivo)} />
                  <p className="texto-dnd">
                    Apenas peças de ouro e prata.{' '}
                    {sessaoAoVivo
                      ? 'Durante a sessão você edita direto aqui ou pela Edição rápida, sem aprovação.'
                      : 'Fora da sessão, edite pelo formulário completo da ficha.'}
                  </p>
                </section>
              </div>
            ),
          },
          {
            id: 'idiomas',
            rotulo: 'Idiomas',
            icone: '🗣️',
            resumo: `${ficha.languages.length} ${ficha.languages.length === 1 ? 'idioma' : 'idiomas'}`,
            conteudo: (
              <div className="ficha-grade">
                <section className="painel-dnd largo-ficha" aria-label="Idiomas" id="idiomas">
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
              </div>
            ),
          },
          {
            id: 'historia',
            rotulo: 'História do personagem',
            icone: '📖',
            resumo: ficha.history.trim() ? 'Registrada' : 'Não registrada',
            conteudo: (
              <div className="ficha-grade">
                <section className="painel-dnd largo-ficha" aria-label="História do personagem" id="historia">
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
              </div>
            ),
          },
          {
            id: 'anotacoes',
            rotulo: 'Anotações',
            icone: '📝',
            resumo: ficha.notes.trim() ? 'Com anotações' : 'Sem anotações',
            conteudo: (
              <div className="ficha-grade">
                <section className="painel-dnd largo-ficha" aria-label="Anotações" id="anotacoes">
                  <FormularioAnotacoes notas={ficha.notes} />
                  <p className="texto-dnd texto-quebrado anotacoes-impressao">{ficha.notes.trim() || 'Sem anotações.'}</p>
                </section>
              </div>
            ),
          },
        ]}
      />
    </main>
  );
}
