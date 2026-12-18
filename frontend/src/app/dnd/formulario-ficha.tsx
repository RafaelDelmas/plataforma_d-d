'use client';

import Link from 'next/link';
import { useActionState, useState, type ReactNode } from 'react';
import type { EstadoFicha } from './acoes-ficha';
import {
  categoriasItemEquipamento,
  categoriasItemInventario,
  ehItemEquipamento,
  iconeCategoriaItem,
  itemPadrao,
  nomeCategoriaItem,
  type ItemInventario,
} from './dados-itens';
import {
  atributos,
  bonusProficiencia,
  calcularDefesas,
  defesas,
  formatarBonus,
  modificadorAtributo,
  paraInteiro,
  pericias,
  siglaAtributo,
  tendencias,
  valorPericia,
  type ChaveAtributo,
  type ChaveDefesa,
  type ConteudoFicha,
  type Pericia,
  type TalentoFicha,
} from './dados-ficha';

type Props = {
  conteudo: ConteudoFicha;
  usuarioId?: string;
  periciasCustom?: Pericia[];
  caminhoDeVolta: string;
  acao: (estado: EstadoFicha, formulario: FormData) => Promise<EstadoFicha>;
  /** Campos ocultos adicionais enviados junto do formulário (ex.: npcId e kind). */
  camposOcultos?: Record<string, string>;
  /** Rótulo do primeiro campo, usado também para fichas de NPC/aliado. */
  rotuloNome?: string;
  /** Exibe a sanfona de ações (nome + descrição) usada por NPCs e vilões. */
  mostrarAcoes?: boolean;
};

type EditorListaTalentosProps = {
  rotulo: string;
  descricao: string;
  itens: TalentoFicha[];
  placeholder: string;
  aoAdicionar: () => void;
  aoAtualizar: (indice: number, parcial: Partial<TalentoFicha>) => void;
  aoRemover: (indice: number) => void;
};

function EditorListaTalentos({
  rotulo,
  descricao,
  itens,
  placeholder,
  aoAdicionar,
  aoAtualizar,
  aoRemover,
}: EditorListaTalentosProps) {
  return (
    <div className="grupo-editor-lista">
      <h4>{rotulo}</h4>
      <p className="descricao-secao">{descricao}</p>
      {itens.length > 0 && (
        <div className="lista-talentos-edicao">
          {itens.map((item, indice) => (
            <div className="linha-talento-edicao" key={indice}>
              <input
                value={item.name}
                maxLength={120}
                placeholder={placeholder}
                aria-label={`${rotulo} ${indice + 1} — nome`}
                onChange={(evento) => aoAtualizar(indice, { name: evento.target.value })}
              />
              <textarea
                rows={2}
                maxLength={2000}
                value={item.description}
                placeholder="Descrição (opcional)"
                aria-label={`${rotulo} ${indice + 1} — descrição`}
                onChange={(evento) => aoAtualizar(indice, { description: evento.target.value })}
              />
              <button
                type="button"
                className="botao-dnd-secundario perigo remover-idioma"
                onClick={() => aoRemover(indice)}
              >
                Remover
              </button>
            </div>
          ))}
        </div>
      )}
      <button
        type="button"
        className="botao-dnd-secundario adicionar-poder"
        onClick={aoAdicionar}
        disabled={itens.length >= 20}
      >
        + Adicionar {rotulo.toLowerCase().replace(/s$/, '')}
      </button>
    </div>
  );
}

type SecaoFormularioProps = {
  id: string;
  titulo: string;
  resumo?: string;
  aberta: boolean;
  onToggle: () => void;
  children: ReactNode;
};

function SecaoFormulario({ id, titulo, resumo, aberta, onToggle, children }: SecaoFormularioProps) {
  return (
    <section
      className={`secao-formulario sanfona-edicao${aberta ? ' aberta' : ''}`}
      data-sanfona-id={id}
    >
      <h3 className="sanfona-titulo">
        <button
          type="button"
          className="sanfona-cabecalho"
          aria-expanded={aberta}
          aria-controls={`form-secao-${id}`}
          onClick={onToggle}
        >
          <span className="sanfona-rotulo">
            <strong>{titulo}</strong>
            {resumo && <small>{resumo}</small>}
          </span>
          <span className="sanfona-seta" aria-hidden="true" />
        </button>
      </h3>
      <div id={`form-secao-${id}`} className="sanfona-conteudo-edicao" hidden={!aberta}>
        {children}
      </div>
    </section>
  );
}

const SECOES_EDICAO = [
  'identidade',
  'recursos',
  'defesas',
  'atributos',
  'salvaguardas',
  'pericias',
  'poderes',
  'acoes',
  'talentos',
  'idiomas',
  'moedas',
  'equipamentos',
  'inventario',
  'historia',
  'anotacoes',
] as const;

export function FormularioFicha({
  conteudo,
  usuarioId = '',
  periciasCustom = [],
  caminhoDeVolta,
  acao,
  camposOcultos,
  rotuloNome = 'Nome do personagem',
  mostrarAcoes = false,
}: Props) {
  const [ficha, setFicha] = useState<ConteudoFicha>(conteudo);
  const [estado, enviar, pendente] = useActionState<EstadoFicha, FormData>(acao, {
    situacao: 'inicial',
    mensagem: '',
  });
  const [secoesAbertas, setSecoesAbertas] = useState<string[]>([]);

  const proficiencia = bonusProficiencia(ficha.level);
  const defesasTotais = calcularDefesas(ficha);
  const listaPericias = [...pericias, ...periciasCustom];
  const poderesComLimite = ficha.powers.filter(
    (poder) => poder.uses.trim().length > 0 || poder.usesMax !== null,
  ).length;
  const acoesRegistradas = ficha.actions.filter((acao) => acao.name.trim() || acao.description.trim()).length;
  const itensComIndice = ficha.inventory.map((item, indice) => ({ item, indice }));
  const itensEquipamentos = itensComIndice.filter(({ item }) => ehItemEquipamento(item));
  const itensInventario = itensComIndice.filter(({ item }) => !ehItemEquipamento(item));
  const itensEquipados = itensEquipamentos.filter(({ item }) => item.equipped).length;
  const periciasPontuadas = listaPericias.filter((pericia) => valorPericia(ficha, pericia.chave) !== 0).length;
  const todasSecoesAbertas = SECOES_EDICAO.every((id) => secoesAbertas.includes(id));
  const algumaSecaoAberta = secoesAbertas.length > 0;

  function alternarSecao(id: string) {
    setSecoesAbertas((atuais) => (
      atuais.includes(id) ? atuais.filter((outra) => outra !== id) : [...atuais, id]
    ));
  }

  function atualizar(parcial: Partial<ConteudoFicha>) {
    setFicha((atual) => ({ ...atual, ...parcial }));
  }

  function atualizarAtributo(chave: ChaveAtributo, valor: string) {
    setFicha((atual) => ({
      ...atual,
      attributes: { ...atual.attributes, [chave]: paraInteiro(valor, 1, 30, 10) },
    }));
  }

  function atualizarVida(campo: 'current' | 'maximum', valor: string) {
    setFicha((atual) => ({
      ...atual,
      hitPoints: { ...atual.hitPoints, [campo]: paraInteiro(valor, 0, 999, 0) },
    }));
  }

  function atualizarDefesa(campo: ChaveDefesa, valor: string) {
    setFicha((atual) => ({
      ...atual,
      defenseExtras: { ...atual.defenseExtras, [campo]: paraInteiro(valor, -99, 999, 0) },
    }));
  }

  function alternarSalvaguarda(chave: ChaveAtributo) {
    setFicha((atual) => ({
      ...atual,
      savingThrows: atual.savingThrows.includes(chave)
        ? atual.savingThrows.filter((outra) => outra !== chave)
        : [...atual.savingThrows, chave],
    }));
  }

  function definirPericia(chave: string, valor: string) {
    const pontuacao = paraInteiro(valor, -99, 99, 0);
    setFicha((atual) => ({
      ...atual,
      skills: listaPericias.map((pericia) => ({
        key: pericia.chave,
        value: pericia.chave === chave
          ? pontuacao
          : (atual.skills.find((outra) => outra.key === pericia.chave)?.value ?? 0),
      })),
    }));
  }

  function removerPoder(indice: number) {
    setFicha((atual) => ({ ...atual, powers: atual.powers.filter((_, posicao) => posicao !== indice) }));
  }

  function adicionarPoder() {
    setFicha((atual) => ({
      ...atual,
      powers: [...atual.powers, { name: '', description: '', level: null, uses: '', usesMax: null, usesLeft: null }],
    }));
  }

  function atualizarMoeda(campo: 'gold' | 'silver', valor: string) {
    setFicha((atual) => ({
      ...atual,
      coins: { ...atual.coins, [campo]: paraInteiro(valor, 0, 99_999_999, 0) },
    }));
  }

  function atualizarPoder(indice: number, parcial: Partial<ConteudoFicha['powers'][number]>) {
    setFicha((atual) => ({
      ...atual,
      powers: atual.powers.map((poder, posicao) => (posicao === indice ? { ...poder, ...parcial } : poder)),
    }));
  }

  function adicionarAcao() {
    setFicha((atual) => ({
      ...atual,
      actions: [...atual.actions, { name: '', description: '' }],
    }));
  }

  function atualizarAcao(indice: number, parcial: Partial<ConteudoFicha['actions'][number]>) {
    setFicha((atual) => ({
      ...atual,
      actions: atual.actions.map((acao, posicao) => (posicao === indice ? { ...acao, ...parcial } : acao)),
    }));
  }

  function removerAcao(indice: number) {
    setFicha((atual) => ({ ...atual, actions: atual.actions.filter((_, posicao) => posicao !== indice) }));
  }

  type CampoLista = 'archetypes' | 'fightingStyles' | 'advantages';

  function adicionarNaLista(campo: CampoLista) {
    setFicha((atual) => ({
      ...atual,
      [campo]: atual[campo].length >= 20
        ? atual[campo]
        : [...atual[campo], { name: '', description: '' }],
    }));
  }

  function atualizarNaLista(campo: CampoLista, indice: number, parcial: Partial<TalentoFicha>) {
    setFicha((atual) => ({
      ...atual,
      [campo]: atual[campo].map((item, posicao) => (
        posicao === indice ? { ...item, ...parcial } : item
      )),
    }));
  }

  function removerDaLista(campo: CampoLista, indice: number) {
    setFicha((atual) => ({
      ...atual,
      [campo]: atual[campo].filter((_, posicao) => posicao !== indice),
    }));
  }

  function adicionarIdioma() {
    setFicha((atual) => ({
      ...atual,
      languages: atual.languages.length >= 20 ? atual.languages : [...atual.languages, ''],
    }));
  }

  function atualizarIdioma(indice: number, valor: string) {
    setFicha((atual) => ({
      ...atual,
      languages: atual.languages.map((idioma, posicao) => (posicao === indice ? valor : idioma)),
    }));
  }

  function removerIdioma(indice: number) {
    setFicha((atual) => ({ ...atual, languages: atual.languages.filter((_, posicao) => posicao !== indice) }));
  }

  function adicionarItemInventario(categoria: string) {
    setFicha((atual) => ({
      ...atual,
      inventory: atual.inventory.length >= 200
        ? atual.inventory
        : [...atual.inventory, itemPadrao(categoria)],
    }));
  }

  function atualizarItemInventario(indice: number, parcial: Partial<ItemInventario>) {
    setFicha((atual) => ({
      ...atual,
      inventory: atual.inventory.map((item, posicao) => (
        posicao === indice ? { ...item, ...parcial } : item
      )),
    }));
  }

  function removerItemInventario(indice: number) {
    setFicha((atual) => ({
      ...atual,
      inventory: atual.inventory.filter((_, posicao) => posicao !== indice),
    }));
  }

  const conteudoParaSalvar = {
    ...ficha,
    powers: ficha.powers.filter((poder) => poder.name.trim() || poder.description.trim()),
    actions: ficha.actions.filter((acao) => acao.name.trim() || acao.description.trim()),
    archetypes: ficha.archetypes
      .map((item) => ({ name: item.name.trim(), description: item.description.trim() }))
      .filter((item) => item.name),
    fightingStyles: ficha.fightingStyles
      .map((item) => ({ name: item.name.trim(), description: item.description.trim() }))
      .filter((item) => item.name),
    advantages: ficha.advantages
      .map((item) => ({ name: item.name.trim(), description: item.description.trim() }))
      .filter((item) => item.name),
    languages: ficha.languages.map((idioma) => idioma.trim()).filter(Boolean),
    inventory: ficha.inventory.filter((item) => item.name.trim()),
  };

  function renderizarItensEdicao(
    itens: { item: ItemInventario; indice: number }[],
    escopo: 'equipamentos' | 'inventario',
  ) {
    const ehEquipamento = escopo === 'equipamentos';
    const categoriasEscopo = ehEquipamento ? categoriasItemEquipamento : categoriasItemInventario;
    const categoriaPadrao = ehEquipamento ? 'arma' : 'outro';
    return (
      <>
        {itens.length === 0 ? (
          <p className="texto-vazio-edicao">
            {ehEquipamento ? 'Nenhum equipamento cadastrado ainda.' : 'Nenhum item no inventário ainda.'}
          </p>
        ) : (
          <div className="lista-inventario-edicao">
            {itens.map(({ item, indice }) => {
              const categoriaListada = categoriasEscopo.some((opcao) => opcao.chave === item.category);
              const opcoesCategoria = categoriaListada
                ? categoriasEscopo
                : [
                    ...categoriasEscopo,
                    {
                      chave: item.category,
                      nome: nomeCategoriaItem(item.category),
                      icone: iconeCategoriaItem(item.category),
                    },
                  ];
              return (
                <div className="cartao-item-edicao" key={item.id}>
                  <div className="grade-campos">
                    <label className="campo campo-mini">
                      <span>Ícone</span>
                      <input
                        value={item.icon}
                        maxLength={12}
                        placeholder="⚔️"
                        aria-label={`Ícone de ${item.name || 'item'}`}
                        onChange={(evento) => atualizarItemInventario(indice, { icon: evento.target.value })}
                      />
                    </label>
                    <label className="campo campo-largo">
                      <span>Nome</span>
                      <input
                        value={item.name}
                        maxLength={120}
                        placeholder={ehEquipamento ? 'Ex.: Espada longa' : 'Ex.: Poção de cura'}
                        onChange={(evento) => atualizarItemInventario(indice, { name: evento.target.value })}
                      />
                    </label>
                    <label className="campo">
                      <span>Categoria</span>
                      <select
                        value={item.category}
                        onChange={(evento) => atualizarItemInventario(indice, {
                          category: evento.target.value,
                          icon: item.icon || iconeCategoriaItem(evento.target.value),
                        })}
                      >
                        {opcoesCategoria.map((opcao) => (
                          <option key={opcao.chave} value={opcao.chave}>{opcao.nome}</option>
                        ))}
                      </select>
                    </label>
                    <label className="campo campo-mini">
                      <span>Qtd.</span>
                      <input
                        type="number"
                        min={0}
                        max={9999}
                        value={item.quantity}
                        onChange={(evento) => atualizarItemInventario(indice, {
                          quantity: paraInteiro(evento.target.value, 0, 9999, 1),
                        })}
                      />
                    </label>
                    <label className="campo campo-mini">
                      <span>Defesa</span>
                      <input
                        type="number"
                        min={-99}
                        max={99}
                        value={item.defense}
                        onChange={(evento) => atualizarItemInventario(indice, {
                          defense: paraInteiro(evento.target.value, -99, 99, 0),
                        })}
                      />
                    </label>
                    <label className="campo campo-mini">
                      <span>Dano</span>
                      <input
                        value={item.damage}
                        maxLength={120}
                        placeholder="1d8"
                        onChange={(evento) => atualizarItemInventario(indice, { damage: evento.target.value })}
                      />
                    </label>
                    <label className="campo campo-mini">
                      <span>Valor</span>
                      <input
                        value={item.value}
                        maxLength={80}
                        placeholder="15 po"
                        onChange={(evento) => atualizarItemInventario(indice, { value: evento.target.value })}
                      />
                    </label>
                    {ehEquipamento && (
                      <label className="campo campo-check">
                        <span>Equipado</span>
                        <input
                          type="checkbox"
                          checked={item.equipped}
                          onChange={(evento) => atualizarItemInventario(indice, { equipped: evento.target.checked })}
                        />
                      </label>
                    )}
                  </div>
                  <label className="campo">
                    <span>Descrição e propriedades</span>
                    <textarea
                      rows={2}
                      maxLength={2000}
                      value={item.description}
                      placeholder="Efeitos, propriedades, observações…"
                      onChange={(evento) => atualizarItemInventario(indice, { description: evento.target.value })}
                    />
                  </label>
                  <div className="acoes-poder">
                    <button
                      type="button"
                      className="botao-dnd-secundario perigo remover-poder"
                      onClick={() => removerItemInventario(indice)}
                    >
                      Remover
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
        <div className="acoes-formulario adicionar-item-inventario">
          <label className="campo campo-estreito">
            <span>{ehEquipamento ? 'Nova categoria de equipamento' : 'Nova categoria'}</span>
            <select
              defaultValue=""
              onChange={(evento) => {
                if (evento.target.value) adicionarItemInventario(evento.target.value);
              }}
            >
              <option value="">Escolher…</option>
              {categoriasEscopo.map((opcao) => (
                <option key={opcao.chave} value={opcao.chave}>{opcao.nome}</option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className="botao-dnd-secundario"
            onClick={() => adicionarItemInventario(categoriaPadrao)}
            disabled={ficha.inventory.length >= 200}
          >
            + Adicionar {ehEquipamento ? 'equipamento' : 'item'}
          </button>
        </div>
      </>
    );
  }

  return (
    <form className="formulario-ficha" action={enviar}>
      {camposOcultos && Object.entries(camposOcultos).map(([campo, valor]) => (
        <input key={campo} type="hidden" name={campo} value={valor} />
      ))}
      <input type="hidden" name="usuarioId" value={usuarioId} />
      <input type="hidden" name="conteudo" value={JSON.stringify(conteudoParaSalvar)} />

      <div className="sanfonas-controle">
        <button
          type="button"
          className="sanfonas-alternar"
          onClick={() => setSecoesAbertas([...SECOES_EDICAO])}
          disabled={todasSecoesAbertas}
        >
          Abrir tudo
        </button>
        <button
          type="button"
          className="sanfonas-alternar"
          onClick={() => setSecoesAbertas([])}
          disabled={!algumaSecaoAberta}
        >
          Fechar tudo
        </button>
      </div>

      <SecaoFormulario
        id="identidade"
        titulo="Identidade"
        resumo={ficha.characterName.trim() || 'Sem nome'}
        aberta={secoesAbertas.includes('identidade')}
        onToggle={() => alternarSecao('identidade')}
      >
        <div className="grade-campos">
          <label className="campo">
            <span>{rotuloNome}</span>
            <input
              value={ficha.characterName}
              maxLength={120}
              placeholder="Ex.: Thorin, elfo da floresta"
              onChange={(evento) => atualizar({ characterName: evento.target.value })}
            />
          </label>
          <label className="campo">
            <span>Raça</span>
            <input value={ficha.race} maxLength={60} onChange={(evento) => atualizar({ race: evento.target.value })} />
          </label>
          <label className="campo">
            <span>Classe</span>
            <input
              value={ficha.characterClass}
              maxLength={60}
              onChange={(evento) => atualizar({ characterClass: evento.target.value })}
            />
          </label>
          <label className="campo">
            <span>Antecedente</span>
            <input
              value={ficha.background}
              maxLength={60}
              onChange={(evento) => atualizar({ background: evento.target.value })}
            />
          </label>
          <label className="campo">
            <span>Tendência</span>
            <select
              value={ficha.alignment}
              onChange={(evento) => atualizar({ alignment: evento.target.value })}
            >
              <option value="">Não definida</option>
              {tendencias.map((tendencia) => (
                <option key={tendencia.chave} value={tendencia.chave}>{tendencia.rotulo}</option>
              ))}
            </select>
          </label>
          <label className="campo">
            <span>Nível</span>
            <input
              type="number"
              min={1}
              max={20}
              value={ficha.level}
              onChange={(evento) => atualizar({ level: paraInteiro(evento.target.value, 1, 20, 1) })}
            />
          </label>
        </div>
      </SecaoFormulario>

      <SecaoFormulario
        id="recursos"
        titulo="Recursos"
        resumo={`${ficha.hitPoints.current}/${ficha.hitPoints.maximum} PV · Iniciativa ${formatarBonus(ficha.initiative)}`}
        aberta={secoesAbertas.includes('recursos')}
        onToggle={() => alternarSecao('recursos')}
      >
        <div className="grade-campos">
          <label className="campo">
            <span>Iniciativa</span>
            <input
              type="number"
              min={-10}
              max={30}
              value={ficha.initiative}
              onChange={(evento) => atualizar({ initiative: paraInteiro(evento.target.value, -10, 30, 0) })}
            />
          </label>
          <label className="campo">
            <span>Deslocamento (pés)</span>
            <input
              type="number"
              min={0}
              max={120}
              value={ficha.speed}
              onChange={(evento) => atualizar({ speed: paraInteiro(evento.target.value, 0, 120, 30) })}
            />
          </label>
          <label className="campo">
            <span>PV atuais</span>
            <input
              type="number"
              min={0}
              max={999}
              value={ficha.hitPoints.current}
              onChange={(evento) => atualizarVida('current', evento.target.value)}
            />
          </label>
          <label className="campo">
            <span>PV máximo</span>
            <input
              type="number"
              min={0}
              max={999}
              value={ficha.hitPoints.maximum}
              onChange={(evento) => atualizarVida('maximum', evento.target.value)}
            />
          </label>
        </div>
      </SecaoFormulario>

      <SecaoFormulario
        id="defesas"
        titulo="Defesas"
        resumo={`CA ${defesasTotais.ac}`}
        aberta={secoesAbertas.includes('defesas')}
        onToggle={() => alternarSecao('defesas')}
      >
        <div className="grade-campos">
          {defesas.map((defesa) => (
            <label key={defesa.chave} className="campo">
              <span>{defesa.nome}</span>
              <input
                type="number"
                min={-99}
                max={999}
                value={ficha.defenseExtras[defesa.chave]}
                aria-label={defesa.nome}
                onChange={(evento) => atualizarDefesa(defesa.chave, evento.target.value)}
              />
            </label>
          ))}
        </div>
      </SecaoFormulario>

      <SecaoFormulario
        id="atributos"
        titulo="Atributos"
        resumo={atributos.map((atributo) => `${atributo.sigla} ${ficha.attributes[atributo.chave]}`).join(' · ')}
        aberta={secoesAbertas.includes('atributos')}
        onToggle={() => alternarSecao('atributos')}
      >
        <div className="grade-edicao-atributos">
          {atributos.map((atributo) => (
            <label key={atributo.chave} className="campo campo-atributo">
              <span>{atributo.nome}</span>
              <input
                type="number"
                min={1}
                max={30}
                value={ficha.attributes[atributo.chave]}
                onChange={(evento) => atualizarAtributo(atributo.chave, evento.target.value)}
              />
              <small className="valor-calculado" title={`Modificador de ${atributo.nome}`}>
                {formatarBonus(modificadorAtributo(ficha.attributes[atributo.chave]))}
              </small>
            </label>
          ))}
        </div>
      </SecaoFormulario>

      <SecaoFormulario
        id="salvaguardas"
        titulo="Testes de resistência"
        resumo={`${ficha.savingThrows.length} ${ficha.savingThrows.length === 1 ? 'proficiência' : 'proficiências'}`}
        aberta={secoesAbertas.includes('salvaguardas')}
        onToggle={() => alternarSecao('salvaguardas')}
      >
        <div className="lista-edicao">
          {atributos.map((atributo) => {
            const proficiente = ficha.savingThrows.includes(atributo.chave);
            const bonus = modificadorAtributo(ficha.attributes[atributo.chave]) + (proficiente ? proficiencia : 0);
            return (
              <label key={atributo.chave} className="linha-edicao">
                <input
                  type="checkbox"
                  checked={proficiente}
                  onChange={() => alternarSalvaguarda(atributo.chave)}
                />
                <span className="nome">{atributo.nome}</span>
                <span className="attr">{atributo.sigla}</span>
                <span className="valor">{formatarBonus(bonus)}</span>
              </label>
            );
          })}
        </div>
      </SecaoFormulario>

      <SecaoFormulario
        id="pericias"
        titulo="Perícias"
        resumo={`${periciasPontuadas} pontuadas`}
        aberta={secoesAbertas.includes('pericias')}
        onToggle={() => alternarSecao('pericias')}
      >
        <div className="lista-edicao">
          {listaPericias.map((pericia) => (
            <label key={pericia.chave} className="linha-edicao">
              <input
                type="number"
                className="entrada-numerica"
                min={-99}
                max={99}
                value={valorPericia(ficha, pericia.chave)}
                aria-label={`Pontuação de ${pericia.nome}`}
                onChange={(evento) => definirPericia(pericia.chave, evento.target.value)}
              />
              <span className="nome">{pericia.nome}</span>
              <span className="attr">{siglaAtributo(pericia.atributo)}</span>
            </label>
          ))}
        </div>
      </SecaoFormulario>

      <SecaoFormulario
        id="poderes"
        titulo="Magias, habilidades e poderes"
        resumo={`${ficha.powers.length} ${ficha.powers.length === 1 ? 'registro' : 'registros'} · ${poderesComLimite} com limite`}
        aberta={secoesAbertas.includes('poderes')}
        onToggle={() => alternarSecao('poderes')}
      >
        <p className="descricao-secao">
          Adicione quantas quiser. O nome é o único campo obrigatório; o nível é opcional.
        </p>
        {ficha.powers.length === 0 ? (
          <p className="texto-vazio-edicao">Nenhuma magia ou poder adicionado ainda.</p>
        ) : (
          <div className="lista-poderes-edicao">
            {ficha.powers.map((poder, indice) => (
              <div className="cartao-poder-edicao" key={indice}>
                <div className="grade-campos">
                  <label className="campo">
                    <span>Nome</span>
                    <input
                      value={poder.name}
                      maxLength={120}
                      placeholder="Ex.: Bola de fogo"
                      onChange={(evento) => atualizarPoder(indice, { name: evento.target.value })}
                    />
                  </label>
                  <label className="campo campo-estreito">
                    <span>Nível (opcional)</span>
                    <input
                      type="number"
                      min={0}
                      max={30}
                      value={poder.level ?? ''}
                      placeholder="—"
                      onChange={(evento) => {
                        const valorDigitado = evento.target.value.trim();
                        atualizarPoder(indice, {
                          level: valorDigitado === '' ? null : paraInteiro(valorDigitado, 0, 30, 0),
                        });
                      }}
                    />
                  </label>
                  <label className="campo campo-estreito">
                    <span>Usos por descanso (nº)</span>
                    <input
                      type="number"
                      min={1}
                      max={99}
                      value={poder.usesMax ?? ''}
                      placeholder="—"
                      onChange={(evento) => {
                        const valorDigitado = evento.target.value.trim();
                        const maximo = valorDigitado === '' ? null : paraInteiro(valorDigitado, 1, 99, 1);
                        atualizarPoder(indice, { usesMax: maximo, usesLeft: maximo });
                      }}
                    />
                  </label>
                </div>
                <label className="campo">
                  <span>Limite de uso (descrição opcional)</span>
                  <input
                    value={poder.uses}
                    maxLength={120}
                    placeholder="Ex.: 3 vezes por descanso curto, 1/dia, recarrega no descanso longo"
                    onChange={(evento) => atualizarPoder(indice, { uses: evento.target.value })}
                  />
                </label>
                <p className="ajuda-campo">
                  Preencha “Usos por descanso (nº)” para controlar o limite durante a sessão: o jogador
                  registra cada uso na Edição rápida e o descanso do mestre restaura tudo.
                </p>
                <label className="campo">
                  <span>Descrição</span>
                  <textarea
                    rows={3}
                    maxLength={4000}
                    value={poder.description}
                    placeholder="Efeito, alcance, dano, custo…"
                    onChange={(evento) => atualizarPoder(indice, { description: evento.target.value })}
                  />
                </label>
                <div className="acoes-poder">
                  <button
                    type="button"
                    className="botao-dnd-secundario perigo remover-poder"
                    onClick={() => removerPoder(indice)}
                  >
                    Remover
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
        <button type="button" className="botao-dnd-secundario adicionar-poder" onClick={adicionarPoder}>
          + Adicionar magia/poder
        </button>
      </SecaoFormulario>

      {mostrarAcoes && (
        <SecaoFormulario
          id="acoes"
          titulo="Ações"
          resumo={`${acoesRegistradas} ${acoesRegistradas === 1 ? 'ação' : 'ações'}`}
          aberta={secoesAbertas.includes('acoes')}
          onToggle={() => alternarSecao('acoes')}
        >
          <p className="descricao-secao">
            Ataques, reações, ações lendárias e outras jogadas do NPC/vilão. Informe nome e descrição.
          </p>
          {ficha.actions.length === 0 ? (
            <p className="texto-vazio-edicao">Nenhuma ação adicionada ainda.</p>
          ) : (
            <div className="lista-poderes-edicao">
              {ficha.actions.map((acao, indice) => (
                <div className="cartao-poder-edicao" key={indice}>
                  <label className="campo">
                    <span>Nome da ação</span>
                    <input
                      value={acao.name}
                      maxLength={120}
                      placeholder="Ex.: Golpe sombrio"
                      onChange={(evento) => atualizarAcao(indice, { name: evento.target.value })}
                    />
                  </label>
                  <label className="campo">
                    <span>Descrição</span>
                    <textarea
                      rows={3}
                      maxLength={2000}
                      value={acao.description}
                      placeholder="Efeito, alcance, dano, teste de resistência…"
                      onChange={(evento) => atualizarAcao(indice, { description: evento.target.value })}
                    />
                  </label>
                  <div className="acoes-poder">
                    <button
                      type="button"
                      className="botao-dnd-secundario perigo remover-poder"
                      onClick={() => removerAcao(indice)}
                    >
                      Remover
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
          <button type="button" className="botao-dnd-secundario adicionar-poder" onClick={adicionarAcao}>
            + Adicionar ação
          </button>
        </SecaoFormulario>
      )}

      <SecaoFormulario
        id="talentos"
        titulo="Arquétipos, estilos de luta e vantagens"
        resumo={`${ficha.archetypes.length} arquétipos · ${ficha.fightingStyles.length} estilos · ${ficha.advantages.length} vantagens`}
        aberta={secoesAbertas.includes('talentos')}
        onToggle={() => alternarSecao('talentos')}
      >
        <p className="descricao-secao">
          Registre até 20 itens em cada lista, com nome e descrição opcional. Itens sem nome não são salvos.
        </p>
        <div className="grade-editor-listas">
          <EditorListaTalentos
            rotulo="Arquétipos"
            descricao="Caminhos, subclasses e especializações."
            itens={ficha.archetypes}
            placeholder="Ex.: Mestre das Sombras"
            aoAdicionar={() => adicionarNaLista('archetypes')}
            aoAtualizar={(indice, parcial) => atualizarNaLista('archetypes', indice, parcial)}
            aoRemover={(indice) => removerDaLista('archetypes', indice)}
          />
          <EditorListaTalentos
            rotulo="Estilos de luta"
            descricao="Técnicas e estilos marciais do personagem."
            itens={ficha.fightingStyles}
            placeholder="Ex.: Esgrima, Defesa com escudo"
            aoAdicionar={() => adicionarNaLista('fightingStyles')}
            aoAtualizar={(indice, parcial) => atualizarNaLista('fightingStyles', indice, parcial)}
            aoRemover={(indice) => removerDaLista('fightingStyles', indice)}
          />
          <EditorListaTalentos
            rotulo="Vantagens"
            descricao="Talentos, benefícios e vantagens especiais."
            itens={ficha.advantages}
            placeholder="Ex.: Visão no escuro, Sorte do herói"
            aoAdicionar={() => adicionarNaLista('advantages')}
            aoAtualizar={(indice, parcial) => atualizarNaLista('advantages', indice, parcial)}
            aoRemover={(indice) => removerDaLista('advantages', indice)}
          />
        </div>
      </SecaoFormulario>

      <SecaoFormulario
        id="idiomas"
        titulo="Idiomas"
        resumo={`${ficha.languages.length} ${ficha.languages.length === 1 ? 'idioma' : 'idiomas'}`}
        aberta={secoesAbertas.includes('idiomas')}
        onToggle={() => alternarSecao('idiomas')}
      >
        <p className="descricao-secao">Até 20 idiomas. Campos em branco não são salvos.</p>
        {ficha.languages.length > 0 && (
          <div className="lista-idiomas-edicao">
            {ficha.languages.map((idioma, indice) => (
              <div className="linha-idioma" key={indice}>
                <input
                  className="entrada-idioma"
                  value={idioma}
                  maxLength={60}
                  placeholder="Ex.: Comum, Élfico"
                  aria-label={`Idioma ${indice + 1}`}
                  onChange={(evento) => atualizarIdioma(indice, evento.target.value)}
                />
                <button
                  type="button"
                  className="botao-dnd-secundario perigo remover-idioma"
                  onClick={() => removerIdioma(indice)}
                >
                  Remover
                </button>
              </div>
            ))}
          </div>
        )}
        <button
          type="button"
          className="botao-dnd-secundario adicionar-idioma"
          onClick={adicionarIdioma}
          disabled={ficha.languages.length >= 20}
        >
          + Adicionar idioma
        </button>
      </SecaoFormulario>

      <SecaoFormulario
        id="moedas"
        titulo="Moedas"
        resumo={`${(ficha.coins?.gold ?? 0).toLocaleString('pt-BR')} PO · ${(ficha.coins?.silver ?? 0).toLocaleString('pt-BR')} PP`}
        aberta={secoesAbertas.includes('moedas')}
        onToggle={() => alternarSecao('moedas')}
      >
        <p className="descricao-secao">
          Apenas peças de ouro (PO) e prata (PP). Durante a sessão, o jogador também edita as moedas
          direto na ficha (e na Edição rápida), sem aprovação.
        </p>
        <div className="grade-campos">
          <label className="campo campo-estreito">
            <span>🪙 Peças de ouro (PO)</span>
            <input
              type="number"
              min={0}
              max={99999999}
              value={ficha.coins?.gold ?? 0}
              onChange={(evento) => atualizarMoeda('gold', evento.target.value)}
            />
          </label>
          <label className="campo campo-estreito">
            <span>🥈 Peças de prata (PP)</span>
            <input
              type="number"
              min={0}
              max={99999999}
              value={ficha.coins?.silver ?? 0}
              onChange={(evento) => atualizarMoeda('silver', evento.target.value)}
            />
          </label>
        </div>
      </SecaoFormulario>

      <SecaoFormulario
        id="equipamentos"
        titulo="Equipamentos"
        resumo={`${itensEquipados} equipado(s) · ${itensEquipamentos.length} ${itensEquipamentos.length === 1 ? 'equipamento' : 'equipamentos'}`}
        aberta={secoesAbertas.includes('equipamentos')}
        onToggle={() => alternarSecao('equipamentos')}
      >
        <p className="descricao-secao">
          Armas, armaduras e escudos. Marque como “Equipado” o que está em uso; o restante fica na
          reserva. Durante a sessão, também pode ser alterado direto na ficha, sem aprovação.
        </p>
        {renderizarItensEdicao(itensEquipamentos, 'equipamentos')}
      </SecaoFormulario>

      <SecaoFormulario
        id="inventario"
        titulo="Outros itens"
        resumo={`${itensInventario.length} ${itensInventario.length === 1 ? 'item' : 'itens'} · inventário geral`}
        aberta={secoesAbertas.includes('inventario')}
        onToggle={() => alternarSecao('inventario')}
      >
        <p className="descricao-secao">
          Inventário geral: poções, itens gerais, tesouros e outros itens diversos. Durante a
          sessão, também pode ser alterado direto na ficha, sem aprovação.
        </p>
        {renderizarItensEdicao(itensInventario, 'inventario')}
      </SecaoFormulario>

      <SecaoFormulario
        id="historia"
        titulo="História do personagem"
        resumo={ficha.history.trim() ? 'Registrada' : 'Não registrada'}
        aberta={secoesAbertas.includes('historia')}
        onToggle={() => alternarSecao('historia')}
      >
        <label className="campo">
          <span>História, origem e objetivos</span>
          <textarea
            rows={6}
            maxLength={8000}
            value={ficha.history}
            placeholder="Conte de onde o personagem veio, o que busca e o que já viveu…"
            onChange={(evento) => atualizar({ history: evento.target.value })}
          />
        </label>
      </SecaoFormulario>

      <SecaoFormulario
        id="anotacoes"
        titulo="Condições e observações"
        resumo={ficha.notes.trim() ? 'Preenchidas' : 'Vazias'}
        aberta={secoesAbertas.includes('anotacoes')}
        onToggle={() => alternarSecao('anotacoes')}
      >
        <label className="campo">
          <span>Condições, equipamento e notas</span>
          <textarea
            rows={4}
            maxLength={4000}
            value={ficha.notes}
            placeholder="Ex.: Envenenado, poção de cura, ouro restante…"
            onChange={(evento) => atualizar({ notes: evento.target.value })}
          />
        </label>
      </SecaoFormulario>

      <div className="acoes-formulario">
        <button type="submit" className="botao-dnd" disabled={pendente}>
          {pendente ? 'Salvando…' : 'Salvar ficha'}
        </button>
        <Link href={caminhoDeVolta} className="botao-dnd-secundario">
          Cancelar
        </Link>
        <p className={`aviso ${estado.situacao}`} aria-live="polite">
          {estado.mensagem}
        </p>
      </div>
    </form>
  );
}
