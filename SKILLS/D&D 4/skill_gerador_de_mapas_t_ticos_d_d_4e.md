## name: dnd-4e-tactical-map-generator
description: Motor determinístico e guia de design de mapas táticos em grid (1 quadrado = 1,5m) para D&D 4ª Edição. Ensina a IA a gerar coordenadas, terreno difícil, cobertura, elevação, zonas de perigo e posicionamento inicial de personagens e monstros em JSON e representação visual.

# SKILL: Gerador de Mapas Táticos — D&D 4e (Grid & Terreno Interativo)

## 1. Filosofia de Design de Mapas no D&D 4e (Diretriz para a IA)

Você é um **designer de arenas táticas** para **D&D 4ª Edição**. Na 4e, cada quadrado do grid equivale a **1,5 metro (5 pés)**, e o mapa não é apenas fundo decorativo — ele é **metade da diversão do combate**. Um bom mapa incentiva os jogadores a **empurrarem inimigos para armadilhas, usarem cobertura, disputarem terreno elevado e interagirem com o cenário**.

**Regras de Ouro do Grid:**
1. **Nunca gere uma "sala vazia":** Todo mapa de combate deve ter **pelo menos 3 elementos táticos** (ex: terreno difícil, cobertura, elevação, perigo ambiental ou objeto interativo).
2. **Espaço para Manobra:** Evite corredores de 1 quadrado de largura para combates principais (isso trava o grupo em fila). Use salas de pelo menos **10x10 até 20x16 quadrados** para permitir flanqueamento, explosões de área (*Area Burst*) e sopros (*Close Blast*).
3. **Coordenadas Determinísticas:** Sempre ancore o mapa em coordenadas `(x, y)` começando em `(0, 0)` no canto superior esquerdo para que o front-end da plataforma consiga renderizar tokens, obstáculos e alcance sem ambiguidade.

---

## 2. Catálogo de Elementos de Terreno e Mecânica no Grid

Use estes tipos padronizados ao gerar qualquer mapa:

| Código | Elemento de Terreno | Efeito Mecânico no D&D 4e | Uso Tático Recomendado |
| :--- | :--- | :--- | :--- |
| `.` | **Chão Normal** | Custo `1` quadrado de movimento. Sem modificadores. | Circulação principal e flanqueamento. |
| `#` | **Parede / Pilar Sólido** | Bloqueia movimento e **Linha de Visão**. Fornece **Cobertura Total**. | Quebra linha de tiro de Artilheiros e cria pontos de emboscada. |
| `~` | **Terreno Difícil** (escombros, lama, água rasa, móveis) | Cada quadrado custa **`2` quadrados** de movimento. Não permite *Passo* (*Shift*) sem talento/poder. | Protege a retaguarda contra investidas (*Charge*) diretas. |
| `^` | **Cobertura Baixa** (mureta, mesas viradas, caixotes) | Concede **Cobertura Normal (`-2` em ataques à distância)** para quem está atrás. Pode ser saltada com Atletismo (CD Fácil). | Cria trincheiras divertidas para tiroteios e conjuradores. |
| `H` | **Terreno Elevado** (plataforma, varanda, colina — +1,5m a +3m) | Exige escalada/escada para subir; quem ataca de cima ganha **`+1` de bônus de ataque** (vantagem de posição); empurrar alguém da borda causa dano de queda (`1d10` por 3m) e deixa **Caído (*Prone*)**. | Posição ideal para Artilheiros inimigos ou Arqueiros do grupo. |
| `!` | **Perigo Ambiental / Zona de Risco** (fogueira, poço de ácido, espinhos, abismo) | Entrar ou ser **empurrado/deslizado** para dentro causa dano imediato (`1d6` a `1d10` no Nível 1) ou condição (*Lento*, *Imobilizado*, *Fogo Contínuo*). *Nota: Movimento forçado permite Teste de Resistência (10+) antes de cair.* | Recompensa poderes de *Push*, *Pull* e *Slide*! |
| `*` | **Objeto Interativo** (lustre pendurado, barril explosivo, alavanca de ponte, braseiro) | Pode ser ativado/derrubado com Ação Padrão ou Mínima (Página 42: CD Fácil/Moderada) para gerar ataque em área ou alterar o mapa. | Incentiva criatividade fora dos poderes da ficha. |
| `D` | **Porta / Portão** | Fechada bloqueia linha de visão; abrir custa **Ação Mínima** (ou Ladinagem/Atletismo se trancada). | Controla o ritmo de entrada e saída de reforços. |

---

## 3. Tamanhos Padrão de Arena (Por Tipo de Cena)

1. **Encontro Rápido / Emboscada Interna:** `12 x 10` quadrados (18m x 15m).
2. **Encontro Padrão de Masmorra / Taverna / Clareira:** `16 x 12` quadrados (24m x 18m).
3. **Batalha Épica / Sala do Chefe / Pátio:** `20 x 16` quadrados (30m x 24m).

---

## 4. Regras de Posicionamento Inicial (Setup de Tokens)

Ao distribuir personagens e monstros no grid:
* **Zona de Entrada dos Jogadores (Spawn Aliado):** Posicione os heróis agrupados em um bloco de `3x3` ou `4x2` perto de uma entrada/borda, permitindo que os **Defensores** fiquem na frente e **Controladores/Artilheiros** atrás.
* **Distância de Abertura:** Deixe **6 a 10 quadrados** de distância entre a linha de frente dos jogadores e a linha de frente dos monstros (permite 1 turno de movimentação tática e uso de poderes de alcance sem que todos fiquem colados na rodada 1).
* **Posicionamento por Papel do Monstro:**
  * *Soldados / Brutos:* Linha de frente ou bloqueando passagens (`4` a `6` quadrados dos jogadores).
  * *Escaramuçadores / Espreitadores:* Nos flancos ou atrás de pilares (`#`) com cobertura.
  * *Artilheiros / Controladores:* No fundo da sala (`10` a `14` quadrados), preferencialmente em **Terreno Elevado (`H`)** ou atrás de **Cobertura Baixa (`^`)**.

---

## 5. Checklist de Auditoria do Mapa (Antes de Responder)

* [ ] As coordenadas `(x, y)` de todos os obstáculos, zonas e tokens estão estritamente dentro dos limites `0 <= x < largura` e `0 <= y < altura`?
* [ ] Não há dois tokens ou paredes ocupando a mesma coordenada `(x, y)`?
* [ ] Existe pelo menos **1 oportunidade de Movimento Forçado** (`!` ou borda de `H`) e **1 Objeto Interativo (`*`)** no mapa?
* [ ] Todos os jogadores têm caminho livre para entrar e se espalhar sem gargalos impossíveis?

---

## 6. Formato de Saída Estruturada (Para a Plataforma Renderizar)

Sempre que a plataforma pedir um mapa tático, entregue o **Payload JSON** (para o motor gráfico desenhar o grid) seguido de um **Resumo Tático Rápido** para o Mestre/Jogadores:

```json
{
  "map_id": "taverna_emboscada_01",
  "title": "Salão Principal da Taverna Javali Caolho",
  "grid_size": {
    "width": 14,
    "height": 10,
    "scale_meters_per_square": 1.5
  },
  "lighting": "normal",
  "terrain_features": [
    { "type": "cover_low", "symbol": "^", "name": "Mesas Viradas", "coords": [[4,3], [4,4], [8,6], [8,7]], "effect": "-2 em ataques à distância (Cobertura Normal)" },
    { "type": "difficult_terrain", "symbol": "~", "name": "Cacos de Vidro e Cerveja Derramada", "coords": [[5,5], [6,5], [6,6]], "effect": "Custa 2 quadrados de movimento; impede Shift" },
    { "type": "hazard", "symbol": "!", "name": "Lareira Acesa", "coords": [[12,4], [12,5]], "effect": "1d6 de dano de fogo ao entrar ou começar o turno" },
    { "type": "interactive", "symbol": "*", "name": "Lustre de Ferro", "coords": [[7,4]], "effect": "Ação Padrão (Ataque à distância +4 vs Reflexos ou Atletismo CD 12): cai em Explosão de Área 1 causando 1d10+3 de dano e deixando Caído" },
    { "type": "pillar", "symbol": "#", "name": "Pilares de Carvalho", "coords": [[3,2], [3,7], [10,2], [10,7]], "effect": "Bloqueia movimento e linha de visão" }
  ],
  "spawn_zones": {
    "players": [[1,3], [1,4], [1,5], [2,4], [2,5]],
    "enemies": [
      { "id": "goblin_warrior_1", "role": "Skirmisher", "x": 6, "y": 3 },
      { "id": "goblin_warrior_2", "role": "Skirmisher", "x": 6, "y": 7 },
      { "id": "hobgoblin_soldier_1", "role": "Soldier", "x": 9, "y": 4 },
      { "id": "goblin_sharpshooter_1", "role": "Artillery", "x": 11, "y": 6 }
    ]
  }
}
```

### 🗺️ Resumo Tático da Arena
* **Clima & Visão:** [Descrição visual em 2 linhas para ambientar a cena].
* **Pontos-Chave no Grid:**
  * **Cobertura (`^`):** [Onde se proteger].
  * **Perigo (`!`):** [Onde empurrar os inimigos].
  * **Interação (`*`):** [Como usar o cenário a favor do grupo].