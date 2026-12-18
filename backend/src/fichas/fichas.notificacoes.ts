import type { ChaveAtributo, ConteudoFicha, ItemInventario } from '../banco/esquema.js';
import { tendencias } from './fichas.conteudo.js';

export type CategoriaEdicaoFicha =
  | 'vida'
  | 'inventario'
  | 'moedas'
  | 'poder'
  | 'anotacoes'
  | 'ficha';

const ROTULOS_ATRIBUTOS: Record<ChaveAtributo, string> = {
  strength: 'Força',
  dexterity: 'Destreza',
  constitution: 'Constituição',
  intelligence: 'Inteligência',
  wisdom: 'Sabedoria',
  charisma: 'Carisma',
};

const ROTULOS_DEFESAS_EXTRAS: Record<keyof ConteudoFicha['defenseExtras'], string> = {
  ac: 'CA',
  fortitude: 'Fortitude',
  reflex: 'Reflexos',
  will: 'Vontade',
};

function formatarNumero(valor: number) {
  return valor.toLocaleString('pt-BR');
}

function formatarDelta(delta: number) {
  return `${delta > 0 ? '+' : ''}${formatarNumero(delta)}`;
}

function rotuloTendencia(chave: string) {
  if (!chave) return '—';
  return tendencias.find((tendencia) => tendencia.chave === chave)?.rotulo ?? chave;
}

function compararCampo(
  mudancas: string[],
  rotulo: string,
  anterior: string | number,
  atual: string | number,
) {
  if (anterior === atual) return;
  const antes = String(anterior).trim() || '—';
  const depois = String(atual).trim() || '—';
  mudancas.push(`${rotulo}: ${antes} → ${depois}`);
}

export function descreverMudancaVida(
  anterior: { current: number; maximum: number } | null | undefined,
  atual: { current: number; maximum: number },
) {
  const mudancas: string[] = [];
  const antigoAtual = anterior?.current ?? 0;
  const antigoMaximo = anterior?.maximum ?? 0;
  if (antigoAtual !== atual.current) {
    const delta = atual.current - antigoAtual;
    mudancas.push(
      `Pontos de vida: ${formatarNumero(antigoAtual)} → ${formatarNumero(atual.current)} (${formatarDelta(delta)})`,
    );
  }
  if (antigoMaximo !== atual.maximum) {
    mudancas.push(`PV máximo: ${formatarNumero(antigoMaximo)} → ${formatarNumero(atual.maximum)}`);
  }
  return mudancas;
}

export function descreverMudancaInventario(
  anterior: ItemInventario[] | null | undefined,
  atual: ItemInventario[],
) {
  const antes = new Map((anterior ?? []).map((item) => [item.id, item]));
  const depois = new Map(atual.map((item) => [item.id, item]));
  const mudancas: string[] = [];

  for (const item of atual) {
    const velho = antes.get(item.id);
    const nomeAtual = item.name.trim() || 'item sem nome';
    if (!velho) {
      mudancas.push(`Adicionou ${nomeAtual}${item.quantity > 1 ? ` ×${item.quantity}` : ''}`);
      continue;
    }

    const nomeVelho = velho.name.trim() || 'item sem nome';
    if (nomeVelho !== nomeAtual) {
      mudancas.push(`Renomeou item: ${nomeVelho} → ${nomeAtual}`);
    }
    if (velho.quantity !== item.quantity) {
      mudancas.push(
        `Quantidade de ${nomeAtual}: ${formatarNumero(velho.quantity)} → ${formatarNumero(item.quantity)}`,
      );
    }
    if (velho.equipped !== item.equipped) {
      mudancas.push(`${item.equipped ? 'Equipou' : 'Desequipou'} ${nomeAtual}`);
    }

    const campos: string[] = [];
    if (velho.category !== item.category) campos.push('categoria');
    if (velho.damage !== item.damage) campos.push('dano');
    if (velho.defense !== item.defense) campos.push('defesa');
    if (velho.value !== item.value) campos.push('valor');
    if (velho.description !== item.description) campos.push('descrição');
    if (velho.icon !== item.icon) campos.push('ícone');
    if (campos.length > 0) {
      mudancas.push(`Alterou ${nomeAtual} (${campos.join(', ')})`);
    }
  }

  for (const item of anterior ?? []) {
    if (depois.has(item.id)) continue;
    const nome = item.name.trim() || 'item sem nome';
    mudancas.push(`Removeu ${nome}${item.quantity > 1 ? ` ×${item.quantity}` : ''}`);
  }

  return mudancas;
}

export function descreverMudancaMoedas(
  anterior: { gold: number; silver: number } | null | undefined,
  atual: { gold: number; silver: number },
) {
  const mudancas: string[] = [];
  const ouroAnterior = anterior?.gold ?? 0;
  const prataAnterior = anterior?.silver ?? 0;
  if (ouroAnterior !== atual.gold) {
    mudancas.push(
      `Ouro: ${formatarNumero(ouroAnterior)} → ${formatarNumero(atual.gold)} PO (${formatarDelta(atual.gold - ouroAnterior)})`,
    );
  }
  if (prataAnterior !== atual.silver) {
    mudancas.push(
      `Prata: ${formatarNumero(prataAnterior)} → ${formatarNumero(atual.silver)} PP (${formatarDelta(atual.silver - prataAnterior)})`,
    );
  }
  return mudancas;
}

export function descreverMudancaPoder(
  nomePoder: string,
  usosAnteriores: number,
  usosAtuais: number,
  usosMaximos: number | null,
  delta: number,
) {
  const nome = nomePoder.trim() || 'magia/poder';
  const quantidade = Math.abs(delta) || 1;
  const acao = delta < 0 ? 'Usou' : 'Devolveu';
  const detalhe = usosMaximos !== null
    ? ` (${formatarNumero(usosAtuais)}/${formatarNumero(usosMaximos)} restantes)`
    : ` (${formatarNumero(usosAnteriores)} → ${formatarNumero(usosAtuais)} restantes)`;
  return [`${acao} ${quantidade} ${quantidade === 1 ? 'uso' : 'usos'} de ${nome}${detalhe}`];
}

export function descreverMudancaAnotacoes(anterior: string, atual: string) {
  if (anterior === atual) return [];
  if (!anterior.trim() && atual.trim()) {
    return [`Adicionou anotações (${formatarNumero(atual.length)} caracteres)`];
  }
  if (anterior.trim() && !atual.trim()) return ['Apagou as anotações'];
  return [
    `Atualizou as anotações (${formatarNumero(anterior.length)} → ${formatarNumero(atual.length)} caracteres)`,
  ];
}

function descreverLista(rotulo: string, anterior: string[], atual: string[]) {
  const antes = new Set(anterior);
  const depois = new Set(atual);
  const adicionados = atual.filter((item) => !antes.has(item));
  const removidos = anterior.filter((item) => !depois.has(item));
  const mudancas: string[] = [];
  if (adicionados.length > 0) mudancas.push(`${rotulo}: adicionou ${adicionados.join(', ')}`);
  if (removidos.length > 0) mudancas.push(`${rotulo}: removeu ${removidos.join(', ')}`);
  return mudancas;
}

function descreverListaTalentos(
  rotulo: string,
  anterior: ConteudoFicha['archetypes'],
  atual: ConteudoFicha['archetypes'],
) {
  const mapa = (lista: ConteudoFicha['archetypes']) => {
    const resultado = new Map<string, ConteudoFicha['archetypes'][number]>();
    for (const item of lista) {
      const chave = item.name.trim().toLowerCase();
      if (chave && !resultado.has(chave)) resultado.set(chave, item);
    }
    return resultado;
  };
  const antes = mapa(anterior);
  const depois = mapa(atual);
  const adicionados = atual
    .filter((item) => !antes.has(item.name.trim().toLowerCase()))
    .map((item) => item.name.trim());
  const removidos = anterior
    .filter((item) => !depois.has(item.name.trim().toLowerCase()))
    .map((item) => item.name.trim());
  const atualizados = atual
    .filter((item) => {
      const velho = antes.get(item.name.trim().toLowerCase());
      return velho && velho.description.trim() !== item.description.trim();
    })
    .map((item) => item.name.trim());
  const mudancas: string[] = [];
  if (adicionados.length > 0) mudancas.push(`${rotulo}: adicionou ${adicionados.join(', ')}`);
  if (removidos.length > 0) mudancas.push(`${rotulo}: removeu ${removidos.join(', ')}`);
  if (atualizados.length > 0) mudancas.push(`${rotulo}: atualizou a descrição de ${atualizados.join(', ')}`);
  return mudancas;
}

function compararPoderes(anterior: ConteudoFicha['powers'], atual: ConteudoFicha['powers']) {
  const mudancas: string[] = [];
  const mapa = (lista: ConteudoFicha['powers']) => {
    const resultado = new Map<string, ConteudoFicha['powers'][number]>();
    for (const poder of lista) {
      const chave = poder.name.trim().toLowerCase() || `__sem_nome_${resultado.size}`;
      if (!resultado.has(chave)) resultado.set(chave, poder);
    }
    return resultado;
  };
  const antes = mapa(anterior);
  const depois = mapa(atual);

  for (const [chave, poder] of depois) {
    const nome = poder.name.trim() || 'sem nome';
    const velho = antes.get(chave);
    if (!velho) {
      mudancas.push(`Adicionou magia/poder: ${nome}`);
      continue;
    }
    if (JSON.stringify(velho) !== JSON.stringify(poder)) {
      mudancas.push(`Alterou magia/poder: ${nome}`);
    }
  }
  for (const [chave, poder] of antes) {
    if (depois.has(chave)) continue;
    mudancas.push(`Removeu magia/poder: ${poder.name.trim() || 'sem nome'}`);
  }
  return mudancas;
}

function compararAcoes(anterior: ConteudoFicha['actions'], atual: ConteudoFicha['actions']) {
  const mudancas: string[] = [];
  const paraMapa = (lista: ConteudoFicha['actions']) => {
    const mapa = new Map<string, ConteudoFicha['actions'][number]>();
    for (const acao of lista) {
      const chave = acao.name.trim().toLowerCase() || `__sem_nome_${mapa.size}`;
      if (!mapa.has(chave)) mapa.set(chave, acao);
    }
    return mapa;
  };
  const antes = paraMapa(anterior);
  const depois = paraMapa(atual);
  for (const [chave, acao] of depois) {
    const nome = acao.name.trim() || 'sem nome';
    const velha = antes.get(chave);
    if (!velha) mudancas.push(`Adicionou ação: ${nome}`);
    else if (JSON.stringify(velha) !== JSON.stringify(acao)) mudancas.push(`Alterou ação: ${nome}`);
  }
  for (const [chave, acao] of antes) {
    if (depois.has(chave)) continue;
    mudancas.push(`Removeu ação: ${acao.name.trim() || 'sem nome'}`);
  }
  return mudancas;
}

/** Descreve de forma legível o que mudou entre duas versões da ficha inteira. */
export function descreverMudancaFicha(anterior: ConteudoFicha, atual: ConteudoFicha) {
  const mudancas: string[] = [];

  compararCampo(mudancas, 'Nome', anterior.characterName, atual.characterName);
  compararCampo(mudancas, 'Raça', anterior.race, atual.race);
  compararCampo(mudancas, 'Classe', anterior.characterClass, atual.characterClass);
  compararCampo(mudancas, 'Antecedente', anterior.background, atual.background);
  compararCampo(
    mudancas,
    'Tendência',
    rotuloTendencia(anterior.alignment),
    rotuloTendencia(atual.alignment),
  );
  compararCampo(mudancas, 'Nível', anterior.level, atual.level);
  compararCampo(mudancas, 'Iniciativa', anterior.initiative, atual.initiative);
  compararCampo(mudancas, 'Deslocamento', anterior.speed, atual.speed);

  for (const chave of Object.keys(ROTULOS_ATRIBUTOS) as ChaveAtributo[]) {
    compararCampo(
      mudancas,
      ROTULOS_ATRIBUTOS[chave],
      anterior.attributes[chave],
      atual.attributes[chave],
    );
  }

  for (const chave of Object.keys(ROTULOS_DEFESAS_EXTRAS) as (keyof ConteudoFicha['defenseExtras'])[]) {
    compararCampo(
      mudancas,
      ROTULOS_DEFESAS_EXTRAS[chave],
      anterior.defenseExtras[chave],
      atual.defenseExtras[chave],
    );
  }

  mudancas.push(...descreverMudancaVida(anterior.hitPoints, atual.hitPoints));

  const salvaguardasAntes = [...anterior.savingThrows].sort().join(',');
  const salvaguardasDepois = [...atual.savingThrows].sort().join(',');
  if (salvaguardasAntes !== salvaguardasDepois) {
    mudancas.push('Testes de resistência atualizados');
  }

  const periciasAntes = new Map(anterior.skills.map((pericia) => [pericia.key, pericia.value]));
  const periciasDepois = new Map(atual.skills.map((pericia) => [pericia.key, pericia.value]));
  const periciasAlteradas = new Set([...periciasAntes.keys(), ...periciasDepois.keys()]);
  let totalPericiasAlteradas = 0;
  for (const chave of periciasAlteradas) {
    if ((periciasAntes.get(chave) ?? 0) !== (periciasDepois.get(chave) ?? 0)) {
      totalPericiasAlteradas += 1;
    }
  }
  if (totalPericiasAlteradas > 0) {
    mudancas.push(
      `Perícias: ${totalPericiasAlteradas} ${totalPericiasAlteradas === 1 ? 'valor alterado' : 'valores alterados'}`,
    );
  }

  mudancas.push(...compararPoderes(anterior.powers, atual.powers));
  mudancas.push(...compararAcoes(anterior.actions, atual.actions));
  mudancas.push(...descreverListaTalentos('Arquétipos', anterior.archetypes, atual.archetypes));
  mudancas.push(...descreverListaTalentos('Estilos de luta', anterior.fightingStyles, atual.fightingStyles));
  mudancas.push(...descreverListaTalentos('Vantagens', anterior.advantages, atual.advantages));
  mudancas.push(...descreverLista('Idiomas', anterior.languages, atual.languages));
  mudancas.push(...descreverMudancaInventario(anterior.inventory, atual.inventory));
  mudancas.push(...descreverMudancaMoedas(anterior.coins, atual.coins));

  if (anterior.history !== atual.history) {
    mudancas.push('Atualizou a história do personagem');
  }
  if (anterior.notes !== atual.notes) {
    mudancas.push('Atualizou as anotações');
  }

  return mudancas;
}
