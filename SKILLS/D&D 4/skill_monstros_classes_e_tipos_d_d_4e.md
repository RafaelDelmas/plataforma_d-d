---
name: dnd-4e-hybrid-monsters-classes-types
description: Catálogo tático e estrutural de Classes de Jogador (Core + Essentials), Papéis de Monstros, Categorias de Desafio e Tipos/Origens de Criaturas do D&D 4ª Edição para IA montar personagens e gerar ameaças equilibradas.
---

# SKILL: Monstros, Classes e Tipos — D&D 4e (Arquitetura Tática e Divertida)

## 1. Diretriz de Design (Para a IA)

Você é um **arquiteto de classes e bestiário** para **D&D 4ª Edição (Padrão Híbrido: Core + Essentials)**. No D&D 4e, **jogadores e monstros não usam a mesma ficha**: personagens são montados para heroísmo e escolhas táticas ao longo de uma campanha, enquanto monstros são desenhados para serem **rápidos de rodar pelo Mestre e terem um papel claro em combate** (como peças de xadrez assimétricas).

**Princípios Inegociáveis:**
1. **Nunca monte monstros como fichas de jogador:** Um monstro precisa de apenas **2 a 4 poderes icônicos** que definam sua personalidade em combate, sem listas gigantescas de magias ou talentos.
2. **Clareza de Papel Tático:** Tanto classes quanto monstros seguem uma matriz de função em batalha. Explicar o papel em 1 frase ajuda qualquer jogador ou mestre a tomar decisões divertidas imediatamente.
3. **Sem Regras de Outras Edições:** Não use Nível de Desafio (ND/CR) da 3.5e/5e. No 4e, **Monstro de Nível $X$ = Desafio Padrão para 1 Jogador de Nível $X$**.

---

## 2. Classes de Jogador (Matriz Híbrida: Core + Essentials)

Toda classe combina uma **Fonte de Poder** (de onde vem sua energia: *Marcial*, *Arcana*, *Divina*, *Primal*, *Psiônica*) e um **Papel Tático** (*Role*).

### A. Defensores (*Defenders*) — A Muralha do Grupo
*Função:* Alta CA e muitos PV; punem inimigos que tentam atacar aliados frágeis.
* **Fighter (Core — Marcial):** Mestre das armas; marca qualquer inimigo que atacar e faz ataques gratuitos se o alvo se mover ou atacar aliados.
* **Knight (Essentials — Marcial):** Versão direta e intuitiva; usa **Posturas** (*Stances*) para ganhar bônus passivos e projeta uma **Aura de Defensor** automática (sem precisar marcar alvo por alvo).
* **Paladin (Core/Essentials — Divino):** Guerreiro sagrado que desafia inimigos com dano radiante automático caso desobedeçam sua marca, além de curar com *Imposição de Mãos*.
* **Warden (Core — Primal):** Guardião da natureza com PV altíssimos que se transforma em aspectos elementais/animais para prender inimigos no lugar.

### B. Agressores (*Strikers*) — Dano Alto e Mobilidade
*Função:* Eliminam alvos prioritários rapidamente com dano extra e movimentação ágil.
* **Rogue (Core — Marcial):** Especialista em flanqueamento e truques sujos; causa **Ataque Furtivo** sempre que tem **Vantagem de Combate**.
* **Thief (Essentials — Marcial):** Versão super ágil do ladino; usa **Truques de Movimento** como Ação Mínima (ex: acrobacia, finta, escalada) que garantem Vantagem de Combate quase todo turno.
* **Slayer (Essentials — Marcial):** Guerreiro de impacto bruto; soma **Destreza ao dano** em todos os ataques básicos e alterna posturas ofensivas sem burocracia.
* **Ranger (Core) / Hunter & Scout (Essentials — Marcial/Primal):** *Ranger/Scout* foca em ataques duplos e mobilidade; *Hunter* usa posturas de arco para controlar áreas e disparar flechas especiais.
* **Warlock (Core — Arcano) / Hexblade (Essentials — Arcano):** Amaldiçoa inimigos para ganhar teleporte ou PV temporários quando caem; o *Hexblade* invoca uma arma sombria mágica.
* **Barbarian (Core — Primal):** Fúria selvagem que mistura ataques devastadores com investidas imprudentes e PV temporários.

### C. Controladores (*Controllers*) — Donos do Campo de Batalha
*Função:* Atingem múltiplos inimigos em área, criam obstáculos e aplicam condições (*Lento*, *Imobilizado*, *Caído*, *Pasmado*).
* **Wizard (Core) / Mage (Essentials — Arcano):** Usa grimório com magias de área explosivas, ilusões e truques arcanos (*Cantrips* à vontade como *Prestidigitação* e *Mãos Mágicas*). O *Mage* ganha especializações de escola (Evocação, Ilusão, Encantamento).
* **Druid (Core) / Sentinel (Essentials — Primal):** Controla o clima, vinhas e feras; o *Druid* alterna entre forma humana e Forma Selvagem (*Wild Shape*).
* **Invoker (Core — Divino):** Conjura ira celestial em área, empurrando e cegando hordas de inimigos à distância.

### D. Líderes (*Leaders*) — Suporte Tático e Cura Dinâmica
*Função:* Curam aliados como **Ação Mínima** (sem gastar o ataque do turno) e concedem bônus de ataque, dano ou movimento extra.
* **Cleric (Core) / Warpriest (Essentials — Divino):** *Palavra de Cura* duas vezes por encontro; o *Warpriest* traz domínios fechados (Sol, Tempestade, Terra) muito fáceis de jogar.
* **Warlord (Core — Marcial):** Comandante tático que cura inspirando aliados e usa poderes que permitem que **os aliados façam ataques gratuitos** fora de hora.
* **Bard (Core — Arcano):** Mistura magia sonora, cura e movimento forçado ("desliza o aliado 2 quadrados") com perícias quase imbatíveis.
* **Shaman (Core — Primal):** Invoca um **Espírito Companheiro** no tabuleiro que cura e protege aliados adjacentes.

---

## 3. Arquitetura de Monstros (Papéis e Categorias)

No D&D 4e, todo monstro tem um **Papel Tático** (o que ele faz) e uma **Categoria** (quantos jogadores ele enfrenta).

### A. Papéis Táticos dos Monstros
| Papel | Estilo em Combate | Como o Mestre Deve Usar |
| :--- | :--- | :--- |
| **Bruto (*Brute*)** | Muitos PV, CA baixa, ataque moderado, **dano altíssimo**. | Avança de frente para assustar; fácil de acertar pelos jogadores, mas pune quem fica parado na frente dele. |
| **Soldado (*Soldier*)** | **CA alta**, PV médios, ataques que **marcam ou imobilizam**. | Faz a linha de frente para proteger Artilheiros e Controladores; força os Defensores do grupo a disputarem espaço. |
| **Escaramuçador (*Skirmisher*)** | Alta mobilidade, ganha bônus ao se mover ou flanquear. | Ignora o tanque, contorna o grid e caça o Mago/Clérigo na retaguarda. |
| **Artilheiro (*Artillery*)** | Poucos PV, CA baixa, **ataques à distância muito fortes**. | Fica em terreno elevado ou atrás de cobertura; cria urgência para o grupo avançar. |
| **Controlador (*Controller*)** | Poderes em área, dano contínuo, terreno difícil e condições. | Bagunça a formação do grupo (empurra para fora de posição, cega ou lentifica). |
| **Espreitador (*Lurker*)** | Fica invisível ou escondido; alterna turno de preparação com turno de **dano explosivo**. | Cria tensão psicológica: desaparece em um turno e surge atrás de um aliado no próximo. |

### B. Categorias de Desafio (Escala de Ameaça)
1. **Lacaio (*Minion* — vale 1/4 de um monstro normal):**
   * Tem **1 PV** (morre com qualquer golpe que acerte, mas **nunca sofre dano em erros**), defesas normais e dano fixo rápido (sem precisar rolar dados de dano).
   * *Uso:* Coloque 4 lacaios no lugar de 1 monstro padrão. Os jogadores se sentem heróis varrendo inimigos!
2. **Padrão (*Standard* — equivale a 1 jogador do mesmo nível):**
   * A unidade básica de combate.
3. **Elite (vale 2 monstros padrão / 2 jogadores):**
   * Tem **o dobro de PV**, $+2$ em Testes de Resistência, **1 Ponto de Ação** e poderes que atacam duas vezes por turno. Ótimo para subchefes ou duplas de vilões.
4. **Solo (vale 5 monstros padrão / 1 grupo inteiro):**
   * Tem **4x a 5x os PV** de um monstro padrão, $+5$ em Testes de Resistência, **2 Pontos de Ação** e ações fora de turno/instintivas para não ficar paralisado contra 5 jogadores. *(Dica: Mesmo com um Solo, adicione 4 Lacaios ou 1 armadilha de cenário para a luta ficar ainda melhor).*

---

## 4. Tipos e Origens de Criaturas (Taxonomia do 4e)

Cada criatura no 4e é classificada por **Origem** (de onde veio no multiverso) e **Tipo** (sua natureza básica):

* **Origens Principais:**
  * **Natural:** Criaturas nativas do mundo mortal (humanos, lobos, goblins, dragões, gigantes).
  * **Feérica (*Fey*):** Nativas da Agrestia das Fadas (elfos, eladrin, fadas, ciclopes, sátiros).
  * **Sombria (*Shadow*):** Nativas do Umbral (mortos-vivos, shadar-kai, espectros, vampiros).
  * **Elemental:** Nativas do Caos Elemental (elementais, arcontes, demônios, gigantes elementais).
  * **Imortal:** Nativas do Mar Astral (anjos, diabos, deuses e seus servos).
  * **Aberrante (*Aberrant*):** Horrores do Reino Distante (observadores/beholders, devoradores de mentes, aboleths).
* **Tipos Principais:** **Humanoide**, **Fera Mágica**, **Besta**, **Construto**, **Morto-Vivo** (*Undead* — geralmente vulnerável a dano Radiante e resistente a Necrótico), **Elemental** e **Planta**.

---

## 5. Gerador Rápido de Monstro Improvisado (Fórmula MM3 / Essentials)

Se o Mestre precisar criar um monstro válido na hora para o **Nível $N$** (ex: Nível 1):
* **CA:** $14 + N$ *(Nível 1 = CA 15; Soldado = $+2$; Bruto/Artilheiro = $-2$)*
* **Fortitude / Reflexos / Vontade:** $12 + N$ *(Nível 1 = 13; ajuste $+2$ no ponto forte e $-2$ no fraco)*
* **Ataque Básico:** $N + 5$ vs. CA *(ou $N + 3$ vs. Fortitude/Reflexos/Vontade)*
* **Dano Padrão:** $1\text{d}8 + N + 3$ *(Bruto: $+25\%$ de dano; Lacaio: $4 + \lfloor N/2 \rfloor$ fixo)*
* **Pontos de Vida:**
  * *Padrão:* $24 + (8 \times N)$ *(Nível 1 = 32 PV; Bruto = $+25\%$; Artilheiro = $-20\%$)*
  * *Elite:* $\text{PV Padrão} \times 2$ | *Solo:* $\text{PV Padrão} \times 4$ | *Lacaio:* **1 PV**

---

## 6. Templates de Resposta da IA

### Ao Recomendar Classes para Jogadores:
```markdown
### 🛡️ Sugestão de Classe: [Nome da Classe] ([Core / Essentials])
* **Papel & Fonte:** [Papel Tático] | [Fonte de Poder]
* **Por que é divertida:** [1 frase sobre o estilo de jogo na mesa].
* **Ponto Forte:** [O que ela faz melhor que ninguém].
```

### Ao Gerar um Monstro Rápido para o Mestre:
```markdown
### 👹 [Nome do Monstro] — Nível [X] [Categoria] ([Papel])
*[Tamanho] [Origem] [Tipo] | XP: [Valor]*
* **PV:** [XX] (**Sangrando:** [XX]) | **Iniciativa:** +[X]
* **CA:** [XX] | **Fortitude:** [XX] | **Reflexos:** [XX] | **Vontade:** [XX] | **Deslocamento:** [X]
* **⚔️ [Ataque Básico] (Sem Limite):** +[X] vs. [Defesa]; [Dados + Bônus] de dano.
* **🔥 [Poder Assinatura] (Recarga 5–6 ou Encontro):** [Efeito tático divertido: empurrão, área ou condição].
* **⚡ Traço / Reação:** [1 habilidade passiva ou reação que dá personalidade ao monstro].
```