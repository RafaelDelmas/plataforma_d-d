'use client';

import Link from 'next/link';
import { useActionState, useState } from 'react';
import type { EstadoFicha } from './acoes-ficha';
import { categoriasItem, iconeCategoriaItem, itemPadrao, type ItemInventario } from './dados-itens';
import {
  atributos,
  bonusProficiencia,
  calcularDefesas,
  defesas,
  formatarBonus,
  modificadorAtributo,
  parDefesa,
  paraInteiro,
  pericias,
  siglaAtributo,
  tendencias,
  valorPericia,
  type ChaveAtributo,
  type ChaveDefesa,
  type ConteudoFicha,
  type Pericia,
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
};

type EditorListaTextoProps = {
  rotulo: string;
  descricao: string;
  itens: string[];
  placeholder: string;
  aoAdicionar: () => void;
  aoAtualizar: (indice: number, valor: string) => void;
  aoRemover: (indice: number) => void;
};

function EditorListaTexto({
  rotulo,
  descricao,
  itens,
  placeholder,
  aoAdicionar,
  aoAtualizar,
  aoRemover,
}: EditorListaTextoProps) {
  return (
    <div className="grupo-editor-lista">
      <h4>{rotulo}</h4>
      <p className="descricao-secao">{descricao}</p>
      {itens.length > 0 && (
        <div className="lista-idiomas-edicao">
          {itens.map((item, indice) => (
            <div className="linha-idioma" key={indice}>
              <input
                className="entrada-idioma"
                value={item}
                maxLength={120}
                placeholder={placeholder}
                aria-label={`${rotulo} ${indice + 1}`}
                onChange={(evento) => aoAtualizar(indice, evento.target.value)}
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

export function FormularioFicha({
  conteudo,
  usuarioId = '',
  periciasCustom = [],
  caminhoDeVolta,
  acao,
  camposOcultos,
  rotuloNome = 'Nome do personagem',
}: Props) {
  const [ficha, setFicha] = useState<ConteudoFicha>(conteudo);
  const [estado, enviar, pendente] = useActionState<EstadoFicha, FormData>(acao, {
    situacao: 'inicial',
    mensagem: '',
  });

  const proficiencia = bonusProficiencia(ficha.level);
  const defesasTotais = calcularDefesas(ficha);
  const listaPericias = [...pericias, ...periciasCustom];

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

  function atualizarDefesa(campo: 'base' | ChaveDefesa, valor: string) {
    setFicha((atual) => ({
      ...atual,
      defenseExtras: { ...atual.defenseExtras, [campo]: paraInteiro(valor, -99, 99, 0) },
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
      powers: [...atual.powers, { name: '', description: '', level: null, uses: '' }],
    }));
  }

  function atualizarPoder(indice: number, parcial: Partial<ConteudoFicha['powers'][number]>) {
    setFicha((atual) => ({
      ...atual,
      powers: atual.powers.map((poder, posicao) => (posicao === indice ? { ...poder, ...parcial } : poder)),
    }));
  }

  type CampoLista = 'archetypes' | 'fightingStyles' | 'advantages';

  function adicionarNaLista(campo: CampoLista) {
    setFicha((atual) => ({
      ...atual,
      [campo]: atual[campo].length >= 20 ? atual[campo] : [...atual[campo], ''],
    }));
  }

  function atualizarNaLista(campo: CampoLista, indice: number, valor: string) {
    setFicha((atual) => ({
      ...atual,
      [campo]: atual[campo].map((item, posicao) => (posicao === indice ? valor : item)),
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
    archetypes: ficha.archetypes.map((item) => item.trim()).filter(Boolean),
    fightingStyles: ficha.fightingStyles.map((item) => item.trim()).filter(Boolean),
    advantages: ficha.advantages.map((item) => item.trim()).filter(Boolean),
    languages: ficha.languages.map((idioma) => idioma.trim()).filter(Boolean),
    inventory: ficha.inventory.filter((item) => item.name.trim()),
  };

  return (
    <form className="formulario-ficha" action={enviar}>
      {camposOcultos && Object.entries(camposOcultos).map(([campo, valor]) => (
        <input key={campo} type="hidden" name={campo} value={valor} />
      ))}
      <input type="hidden" name="usuarioId" value={usuarioId} />
      <input type="hidden" name="conteudo" value={JSON.stringify(conteudoParaSalvar)} />

      <section className="secao-formulario" aria-labelledby="titulo-identidade">
        <h3 id="titulo-identidade">Identidade</h3>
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
      </section>

      <section className="secao-formulario" aria-labelledby="titulo-recursos-edicao">
        <h3 id="titulo-recursos-edicao">Recursos</h3>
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
      </section>

      <section className="secao-formulario" aria-labelledby="titulo-defesas-edicao">
        <h3 id="titulo-defesas-edicao">Defesas</h3>
        <p className="descricao-secao">
          Total = base + melhor modificador do par de atributos + ⌊nível/2⌋ + bônus extra da defesa.
        </p>
        <label className="campo campo-estreito">
          <span>Base das defesas (ex.: 10)</span>
          <input
            type="number"
            min={-99}
            max={99}
            value={ficha.defenseExtras.base}
            onChange={(evento) => atualizarDefesa('base', evento.target.value)}
          />
        </label>
        <div className="lista-edicao">
          {defesas.map((defesa) => (
            <label key={defesa.chave} className="linha-edicao">
              <input
                type="number"
                className="entrada-numerica"
                min={-99}
                max={99}
                value={ficha.defenseExtras[defesa.chave]}
                aria-label={`Bônus extra de ${defesa.nome}`}
                onChange={(evento) => atualizarDefesa(defesa.chave, evento.target.value)}
              />
              <span className="nome">{defesa.nome}</span>
              <span className="attr">{parDefesa(defesa)}</span>
              <span className="valor">{defesasTotais[defesa.chave]}</span>
            </label>
          ))}
        </div>
      </section>

      <section className="secao-formulario" aria-labelledby="titulo-atributos-edicao">
        <h3 id="titulo-atributos-edicao">Atributos</h3>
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
      </section>

      <section className="secao-formulario" aria-labelledby="titulo-salvaguardas-edicao">
        <h3 id="titulo-salvaguardas-edicao">Testes de resistência</h3>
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
      </section>

      <section className="secao-formulario" aria-labelledby="titulo-pericias-edicao">
        <h3 id="titulo-pericias-edicao">Perícias</h3>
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
      </section>

      <section className="secao-formulario" aria-labelledby="titulo-poderes-edicao">
        <h3 id="titulo-poderes-edicao">Magias, habilidades e poderes</h3>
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
                </div>
                <label className="campo">
                  <span>Limite de uso (opcional)</span>
                  <input
                    value={poder.uses}
                    maxLength={120}
                    placeholder="Ex.: 3 vezes por descanso curto, 1/dia, recarrega no descanso longo"
                    onChange={(evento) => atualizarPoder(indice, { uses: evento.target.value })}
                  />
                </label>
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
      </section>

      <section className="secao-formulario" aria-labelledby="titulo-talentos-edicao">
        <h3 id="titulo-talentos-edicao">Arquétipos, estilos de luta e vantagens</h3>
        <p className="descricao-secao">
          Registre até 20 itens em cada lista. Campos em branco não são salvos.
        </p>
        <div className="grade-editor-listas">
          <EditorListaTexto
            rotulo="Arquétipos"
            descricao="Caminhos, subclasses e especializações."
            itens={ficha.archetypes}
            placeholder="Ex.: Mestre das Sombras"
            aoAdicionar={() => adicionarNaLista('archetypes')}
            aoAtualizar={(indice, valor) => atualizarNaLista('archetypes', indice, valor)}
            aoRemover={(indice) => removerDaLista('archetypes', indice)}
          />
          <EditorListaTexto
            rotulo="Estilos de luta"
            descricao="Técnicas e estilos marciais do personagem."
            itens={ficha.fightingStyles}
            placeholder="Ex.: Esgrima, Defesa com escudo"
            aoAdicionar={() => adicionarNaLista('fightingStyles')}
            aoAtualizar={(indice, valor) => atualizarNaLista('fightingStyles', indice, valor)}
            aoRemover={(indice) => removerDaLista('fightingStyles', indice)}
          />
          <EditorListaTexto
            rotulo="Vantagens"
            descricao="Talentos, benefícios e vantagens especiais."
            itens={ficha.advantages}
            placeholder="Ex.: Visão no escuro, Sorte do herói"
            aoAdicionar={() => adicionarNaLista('advantages')}
            aoAtualizar={(indice, valor) => atualizarNaLista('advantages', indice, valor)}
            aoRemover={(indice) => removerDaLista('advantages', indice)}
          />
        </div>
      </section>

      <section className="secao-formulario" aria-labelledby="titulo-idiomas-edicao">
        <h3 id="titulo-idiomas-edicao">Idiomas</h3>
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
      </section>

      <section className="secao-formulario" aria-labelledby="titulo-inventario-edicao">
        <h3 id="titulo-inventario-edicao">Itens e equipamento</h3>
        <p className="descricao-secao">
          Armas, armaduras, escudos, poções, moedas e itens quaisquer. Durante a sessão, o inventário
          também pode ser alterado direto na ficha, sem aprovação.
        </p>
        {ficha.inventory.length === 0 ? (
          <p className="texto-vazio-edicao">Nenhum item no inventário ainda.</p>
        ) : (
          <div className="lista-inventario-edicao">
            {ficha.inventory.map((item, indice) => (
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
                      placeholder="Ex.: Espada longa"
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
                      {categoriasItem.map((opcao) => (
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
                  <label className="campo campo-check">
                    <span>Equipado</span>
                    <input
                      type="checkbox"
                      checked={item.equipped}
                      onChange={(evento) => atualizarItemInventario(indice, { equipped: evento.target.checked })}
                    />
                  </label>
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
            ))}
          </div>
        )}
        <div className="acoes-formulario adicionar-item-inventario">
          <label className="campo campo-estreito">
            <span>Nova categoria</span>
            <select
              defaultValue=""
              onChange={(evento) => {
                if (evento.target.value) adicionarItemInventario(evento.target.value);
              }}
            >
              <option value="">Escolher…</option>
              {categoriasItem.map((opcao) => (
                <option key={opcao.chave} value={opcao.chave}>{opcao.nome}</option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className="botao-dnd-secundario"
            onClick={() => adicionarItemInventario('outro')}
            disabled={ficha.inventory.length >= 200}
          >
            + Adicionar item
          </button>
        </div>
      </section>

      <section className="secao-formulario" aria-labelledby="titulo-historia-edicao">
        <h3 id="titulo-historia-edicao">História do personagem</h3>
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
      </section>

      <section className="secao-formulario" aria-labelledby="titulo-observacoes-edicao">
        <h3 id="titulo-observacoes-edicao">Condições e observações</h3>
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
      </section>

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
