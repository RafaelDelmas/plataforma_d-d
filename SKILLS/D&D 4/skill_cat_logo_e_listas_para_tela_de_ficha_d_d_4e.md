---
name: dnd-4e-character-sheet-catalog
description: Catálogo puro de listas, campos de ficha, raças, classes (Core + Essentials), perícias, poderes, talentos, deuses, alinhamentos, idiomas e pacotes de itens iniciais do D&D 4ª Edição para alimentar uma tela interativa de criação de ficha.
---

# CATÁLOGO DE DADOS: Tela "Crie sua Ficha" — D&D 4e (Core + Essentials)

## 1. Estrutura Completa de Campos da Ficha (Schema de UI)

### Bloco A: Identidade e Cabeçalho
* **Nome do Personagem** (Texto)
* **Jogador** (Texto)
* **Nível** (Número — Padrão: `1`)
* **XP Atual / Próximo Nível** (Número — Padrão: `0 / 1.000`)
* **Raça** (Seleção Única)
* **Classe** (Seleção Única)
* **Arquitetura / Trilha** (`Core AEDU` ou `Essentials`)
* **Papel Tático** (`Defensor`, `Agressor`, `Controlador`, `Líder`)
* **Fonte de Poder** (`Marcial`, `Arcana`, `Divina`, `Primal`, `Psiônica`)
* **Tamanho** (`Médio` ou `Pequeno`)
* **Idade / Gênero / Altura / Peso** (Texto livre)
* **Alinhamento** (Seleção Única)
* **Divindade / Patrono** (Seleção Única ou `Nenhuma`)
* **Companhia / Grupo de Aventureiros** (Texto livre)

### Bloco B: Atributos Principais (6 Campos)
* **Força (FOR)** — Valor Total | Modificador
* **Constituição (CON)** — Valor Total | Modificador
* **Destreza (DES)** — Valor Total | Modificador
* **Inteligência (INT)** — Valor Total | Modificador
* **Sabedoria (SAB)** — Valor Total | Modificador
* **Carisma (CAR)** — Valor Total | Modificador

### Bloco C: Combate, Vida e Defesas
* **Pontos de Vida (PV) Máximos** | **PV Atuais** | **PV Temporários**
* **Valor de Sangrando (*Bloodied*)**
* **Valor do Pulso de Cura (*Healing Surge*)**
* **Pulsos de Cura por Dia (Máximos / Atuais)**
* **Classe de Armadura (CA)**
* **Fortitude (FORT)**
* **Reflexos (REF)**
* **Vontade (VON)**
* **Iniciativa**
* **Deslocamento (em quadrados)**
* **Pontos de Ação (*Action Points*)** (Padrão: `1`)
* **Testes contra a Morte (Falhas)** (`0 / 3`)
* **Resistências / Imunidades / Vulnerabilidades** (Lista de texto)

### Bloco D: Sentidos, Idiomas e Proficiências
* **Percepção Passiva**
* **Intuição Passiva**
* **Visão** (`Normal`, `Penumbra`, `No Escuro`)
* **Idiomas Conhecidos** (Lista de seleção múltipla)
* **Proficiências com Armaduras** (Lista)
* **Proficiências com Armas e Implementos** (Lista)

### Bloco E: Habilidades, Poderes e Equipamento
* **Lista de Perícias** (17 perícias fixas com checkbox `Treinada`, `Mod. Atributo`, `Penalidade Armadura` e `Bônus Total`)
* **Traços Raciais** (Lista)
* **Características de Classe** (Lista)
* **Talentos (*Feats*)** (Lista)
* **Poderes (*Powers*)** — Categorizados por:
  * *Sem Limite (At-Will)*
  * *Por Encontro (Encounter)*
  * *Diários (Daily)*
  * *Utilitários / Posturas / Truques (Utility / Stances)*
* **Rituais Conhecidos** (Lista, se aplicável)
* **Equipamento Equipado** (Arma Principal, Arma Secundária/Escudo, Armadura, Implemento, Espaços Mágicos: Cabeça, Pescoço, Mãos, Braços, Cintura, Pés, Anéis)
* **Mochila / Itens Gerais** (Lista + Peso total)
* **Carteira de Moedas** (`PC`, `PP`, `PO`, `PL`, `DA`)

---

## 2. Lista de Raças Jogáveis (Core + Essentials)

### Raças Principais (Livro do Jogador 1 & Essentials)
* **Anão (*Dwarf*):** Tamanho Médio | Deslocamento 5 | Visão na Penumbra | +2 CON, +2 FOR ou SAB | Idiomas: Comum, Anão.
* **Draconato (*Dragonborn*):** Tamanho Médio | Deslocamento 6 | Visão Normal | +2 CAR, +2 FOR ou CON | Idiomas: Comum, Dracônico.
* **Eladrin:** Tamanho Médio | Deslocamento 6 | Visão na Penumbra | +2 INT, +2 DES ou CAR | Idiomas: Comum, Élfico.
* **Elfo (*Elf*):** Tamanho Médio | Deslocamento 7 | Visão na Penumbra | +2 DES, +2 INT ou SAB | Idiomas: Comum, Élfico.
* **Halfling:** Tamanho Pequeno | Deslocamento 6 | Visão Normal | +2 DES, +2 CAR ou CON | Idiomas: Comum + 1 à escolha.
* **Humano (*Human*):** Tamanho Médio | Deslocamento 6 | Visão Normal | +2 em qualquer atributo | Idiomas: Comum + 1 à escolha.
* **Meio-Elfo (*Half-Elf*):** Tamanho Médio | Deslocamento 6 | Visão na Penumbra | +2 CON, +2 CAR ou SAB | Idiomas: Comum, Élfico + 1 à escolha.
* **Tiefling:** Tamanho Médio | Deslocamento 6 | Visão na Penumbra | +2 CAR, +2 INT ou CON | Idiomas: Comum + 1 à escolha.

### Raças Expandidas Populares (PHB 2, PHB 3 & Forgotten Kingdoms)
* **Deva:** Tamanho Médio | Deslocamento 6 | Visão Normal | +2 SAB, +2 INT ou CAR | Idiomas: Comum, Supernal + 1 à escolha.
* **Drow:** Tamanho Médio | Deslocamento 6 | Visão no Escuro | +2 DES, +2 CAR ou SAB | Idiomas: Comum, Élfico.
* **Genasi:** Tamanho Médio | Deslocamento 6 | Visão Normal | +2 INT, +2 FOR ou CON | Idiomas: Comum, Primordial.
* **Gnomo (*Gnome*):** Tamanho Pequeno | Deslocamento 5 | Visão na Penumbra | +2 INT, +2 CAR ou DES | Idiomas: Comum, Élfico.
* **Golias (*Goliath*):** Tamanho Médio | Deslocamento 6 | Visão Normal | +2 FOR, +2 CON ou SAB | Idiomas: Comum, Anão ou Gigante.
* **Meio-Orc (*Half-Orc*):** Tamanho Médio | Deslocamento 6 | Visão na Penumbra | +2 DES, +2 FOR ou CON | Idiomas: Comum, Gigante.
* **Minotauro (*Minotaur*):** Tamanho Médio | Deslocamento 6 | Visão Normal | +2 FOR, +2 CON ou SAB | Idiomas: Comum + 1 à escolha.
* **Shifter (Razorclaw / Longtooth):** Tamanho Médio | Deslocamento 6 | Visão na Penumbra | +2 DES ou FOR, +2 SAB | Idiomas: Comum + 1 à escolha.

---

## 3. Lista Completa de Classes (Core + Essentials)

### Defensores (*Defenders*)
1. **Fighter** *(Core — Marcial)*
2. **Knight** *(Essentials — Marcial)*
3. **Paladin** *(Core / Essentials — Divino)*
4. **Cavalier** *(Essentials — Divino)*
5. **Warden** *(Core — Primal)*
6. **Swordmage** *(Forgotten Realms — Arcano)*
7. **Battlemind** *(Core PHB3 — Psiônico)*

### Agressores (*Strikers*)
8. **Rogue** *(Core — Marcial)*
9. **Thief** *(Essentials — Marcial)*
10. **Ranger** *(Core — Marcial)*
11. **Hunter** *(Essentials — Marcial/Primal — Controlador/Agressor)*
12. **Scout** *(Essentials — Marcial/Primal)*
13. **Slayer** *(Essentials — Marcial)*
14. **Warlock** *(Core — Arcano)*
15. **Hexblade** *(Essentials — Arcano)*
16. **Binder** *(Essentials — Arcano)*
17. **Barbarian** *(Core — Primal)*
18. **Sorcerer** *(Core — Arcano)*
19. **Avenger** *(Core — Divino)*
20. **Blackguard** *(Essentials — Divino)*
21. **Monk** *(Core PHB3 — Psiônico)*
22. **Assassin / Executioner** *(Dragon / Essentials — Sombrio/Marcial)*

### Controladores (*Controllers*)
23. **Wizard** *(Core — Arcano)*
24. **Mage** *(Essentials — Arcano)*
25. **Bladesinger** *(Essentials — Arcano)*
26. **Druid** *(Core — Primal)*
27. **Invoker** *(Core — Divino)*
28. **Psion** *(Core PHB3 — Psiônico)*
29. **Seeker** *(Core PHB3 — Primal)*

### Líderes (*Leaders*)
30. **Cleric** *(Core — Divino)*
31. **Warpriest** *(Essentials — Divino)*
32. **Warlord** *(Core — Marcial)*
33. **Bard** *(Core — Arcano)*
34. **Shaman** *(Core — Primal)*
35. **Sentinel** *(Essentials — Primal)*
36. **Runepriest** *(Core PHB3 — Divino)*
37. **Ardent** *(Core PHB3 — Psiônico)*

---

## 4. Lista de Perícias e Habilidades Possíveis na Ficha

### As 17 Perícias Oficiais do D&D 4e (e seu Atributo-Base)
1. **Acrobacia** (*Acrobatics*) — **DES** *(Sofre penalidade de armadura)*
2. **Arcanismo** (*Arcana*) — **INT**
3. **Atletismo** (*Athletics*) — **FOR** *(Sofre penalidade de armadura)*
4. **Blefe** (*Bluff*) — **CAR**
5. **Cura** (*Heal*) — **SAB**
6. **Diplomacia** (*Diplomacy*) — **CAR**
7. **Exploração** (*Dungeoneering*) — **SAB**
8. **Furtividade** (*Stealth*) — **DES** *(Sofre penalidade de armadura)*
9. **História** (*History*) — **INT**
10. **Intimidação** (*Intimidate*) — **CAR**
11. **Intuição** (*Insight*) — **SAB**
12. **Ladinagem** (*Thievery*) — **DES** *(Sofre penalidade de armadura)*
13. **Manha** (*Streetwise*) — **CAR**
14. **Natureza** (*Nature*) — **SAB**
15. **Percepção** (*Perception*) — **SAB**
16. **Religião** (*Religion*) — **INT**
17. **Tolerância** (*Endurance*) — **CON** *(Sofre penalidade de armadura)*

### Lista de Exemplos de Poderes por Classe (Nível 1 — Para Popular Menus)
* **Fighter / Knight:** *Cleave*, *Reaping Strike*, *Tide of Iron*, *Sure Strike*, *Passing Attack*, *Steel Serpent Strike*, *Comeback Strike*, *Battle Guardian*, *Defend the Line*, *Poised Assault*, *Power Strike*.
* **Slayer:** *Battle Wrath*, *Berserker's Charge*, *Mobile Blade*, *Poised Assault*, *Power Strike*.
* **Rogue / Thief:** *Deft Strike*, *Piercing Strike*, *Riposte Strike*, *Sly Flourish*, *Positioning Strike*, *Torturous Strike*, *Blinding Barrage*, *Acrobatic Trick*, *Feinting Trick*, *Tactical Trick*, *Backstab*.
* **Wizard / Mage:** *Magic Missile*, *Ray of Frost*, *Scorching Burst*, *Thunderwave*, *Illusory Ambush*, *Burning Hands*, *Force Orb*, *Icy Terrain*, *Flaming Sphere*, *Sleep*, *Freezing Cloud*, *Ghost Sound*, *Light*, *Mage Hand*, *Prestidigitation*.
* **Cleric / Warpriest:** *Lance of Faith*, *Priest's Shield*, *Righteous Brand*, *Sacred Flame*, *Healing Word*, *Cause Fear*, *Divine Glow*, *Beacon of Hope*, *Guardian of Faith*, *Blessing of Wrath*, *Brand of the Sun*.
* **Ranger / Hunter / Scout:** *Careful Attack*, *Hit and Run*, *Nimble Strike*, *Twin Strike*, *Dire Wolverine Strike*, *Evasive Strike*, *Fox's Cunning*, *Hunter's Bear Trap*, *Split the Tree*, *Aspect of the Charging Ram*, *Rapid Shot*.
* **Warlord:** *Commander's Strike*, *Furious Smash*, *Viper's Strike*, *Wolf Pack Tactics*, *Inspiring Word*, *Guarding Attack*, *Hammer and Anvil*, *Bastion of Defense*, *Lead the Attack*.
* **Paladin / Cavalier:** *Bolstering Strike*, *Enfeebling Strike*, *Holy Strike*, *Valiant Strike*, *Divine Challenge*, *Lay on Hands*, *Piercing Smite*, *Radiant Smite*, *On Pain of Death*, *Paladin's Judgment*, *Spirit of Vice*, *Valiant Strike*.
* **Warlock / Hexblade:** *Eldritch Blast*, *Eyebite*, *Hellish Rebuke*, *Dire Radiance*, *Warlock's Curse*, *Diabolic Grasp*, *Dreadful Word*, *Vampiric Embrace*, *Armor of Agathys*, *Curse of the Dark Dream*, *Soul Eater*, *Eldritch Bolt*.

### Lista de Talentos Populares de Nível 1 (Para Menu Inicial)
* *Action Surge* (Surto de Ação)
* *Alertness* (Prontidão)
* *Armor Proficiency: Leather / Hide / Chainmail / Scale / Plate* (Proficiência com Armadura)
* *Backstabber* (Apunhalador)
* *Combat Reflexes* (Reflexos de Combate)
* *Defensive Mobility* (Mobilidade Defensiva)
* *Durable* (Durável)
* *Fast Runner* (Corredor Veloz)
* *Heavy Blade Expertise / Light Blade Expertise / Axe Expertise / Hammer Expertise / Bow Expertise / Staff Expertise / Wand Expertise / Holy Symbol Expertise* (Especialização em Arma/Implemento)
* *Improved Defenses* (Defesas Aprimoradas)
* *Improved Initiative* (Iniciativa Aprimorada)
* *Linguist* (Linguista)
* *Nimble Blade* (Lâmina Ágil)
* *Power Attack* (Ataque Poderoso)
* *Ritual Caster* (Conjurar Rituais)
* *Skill Focus* (Foco em Perícia)
* *Skill Training* (Treinamento em Perícia)
* *Toughness* (Vitalidade)
* *Two-Weapon Fighting / Two-Weapon Defense* (Combate/Defesa com Duas Armas)
* *Weapon Proficiency* (Proficiência com Arma Superior, ex: Espada Bastarda)

---

## 5. Lista de Deuses (Panteão Padrão D&D 4e — Dawn War)

### Deuses Bons e Leais e Bons
1. **Avandra** — *Alinhamento:* Bom | *Domínios:* Mudança, Sorte, Comércio, Viagem.
2. **Bahamut** — *Alinhamento:* Leal e Bom | *Domínios:* Justiça, Proteção, Nobreza, Honra (Dragão de Platina).
3. **Corellon** — *Alinhamento:* Imparcial | *Domínios:* Primavera, Beleza, Artes, Magia Arcana, Elfos/Eladrin.
4. **Erathis** — *Alinhamento:* Imparcial | *Domínios:* Civilização, Invenção, Leis, Progresso.
5. **Ioun** — *Alinhamento:* Imparcial | *Domínios:* Conhecimento, Profecia, Habilidade, Estudo.
6. **Kord** — *Alinhamento:* Imparcial | *Domínios:* Tempestades, Força, Batalha, Atletismo.
7. **Melora** — *Alinhamento:* Imparcial | *Domínios:* Natureza, Mares, Terras Selvagens.
8. **Moradin** — *Alinhamento:* Leal e Bom | *Domínios:* Criação, Forja, Família, Proteção, Anões.
9. **Pelor** — *Alinhamento:* Bom | *Domínios:* Sol, Verão, Agricultura, Tempo, Luz.
10. **Rainha de Rapina (*The Raven Queen*)** — *Alinhamento:* Imparcial | *Domínios:* Morte, Inverno, Destino.
11. **Sehanine** — *Alinhamento:* Imparcial | *Domínios:* Lua, Outono, Ilusão, Amor, Sombras.

### Deuses Maus e Caóticos e Maus (Para Vilões ou Cultistas)
12. **Asmodeus** — *Alinhamento:* Mau | *Domínios:* Tirania, Dominação, Indulgência, Nove Infernos.
13. **Bane** — *Alinhamento:* Mau | *Domínios:* Guerra, Conquista, Disciplina Militar.
14. **Gruumsh** — *Alinhamento:* Caótico e Mau | *Domínios:* Destruição, Massacre, Orcs.
15. **Lolth** — *Alinhamento:* Caótico e Mau | *Domínios:* Aranhas, Sombras, Traição, Drow.
16. **Tharizdun** — *Alinhamento:* Caótico e Mau | *Domínios:* Loucura, Aniquilação, O Abismo.
17. **Tiamat** — *Alinhamento:* Mau | *Domínios:* Ganância, Riqueza, Inveja, Dragões Cromáticos.
18. **Torog** — *Alinhamento:* Mau | *Domínios:* O Subterrâneo, Prisão, Tortura.
19. **Vecna** — *Alinhamento:* Mau | *Domínios:* Segredos, Mortos-Vivos, Necromancia.
20. **Zehir** — *Alinhamento:* Mau | *Domínios:* Escuridão, Veneno, Assassinos, Serpentes.

---

## 6. Alinhamentos e Idiomas Oficiais

### Os 5 Alinhamentos do D&D 4e
1. **Leal e Bom** (*Lawful Good*)
2. **Bom** (*Good*)
3. **Imparcial** (*Unaligned*)
4. **Mau** (*Evil*)
5. **Caótico e Mau** (*Chaotic Evil*)

### Lista de Idiomas
* **Comuns/Mortais:** Comum, Anão, Élfico, Gigante, Goblin, Dracônico.
* **Exóticos/Planares:** Abissal, Primordial, Supernal, Subterrâneo (*Deep Speech*).

---

## 7. Pacotes de Itens Iniciais Sugeridos (Orçamento: 100 PO)

### 1. Pacote Defensor Pesado (Fighter / Knight / Paladin / Cavalier)
* **Armadura:** Cota de Malha (`40 PO`, +6 CA) ou Brunea (`45 PO`, +7 CA)
* **Escudo:** Escudo Pesado (`10 PO`, +2 CA/Ref)
* **Arma Principal:** Espada Longa (`15 PO`, +3 prof., 1d8) ou Machado de Guerra (`15 PO`, +2 prof., 1d12)
* **Arma Secundária:** 2 Azagaias (`10 PO`, +2 prof., 1d6, arremesso)
* **Equipamento:** Kit de Aventureiro Padrão (`15 PO`)
* **Ouro Restante:** `5 PO` a `10 PO`

### 2. Pacote Agressor Ágil (Rogue / Thief / Ranger / Scout / Hunter)
* **Armadura:** Armadura de Couro (`25 PO`, +2 CA)
* **Armas:**
  * *Opção Corpo a Corpo:* 2 Espadas Curtas (`20 PO`, +3 prof., 1d6) + 2 Adagas (`2 PO`, +3 prof., 1d4)
  * *Opção Distância:* Arco Longo (`30 PO`, +2 prof., 1d10) + Aljava com 30 Flechas (`1 PO`) + Espada Curta (`10 PO`)
* **Ferramentas:** Ferramentas de Ladrão (`20 PO` — para Ladinos)
* **Equipamento:** Kit de Aventureiro Padrão (`15 PO`)
* **Ouro Restante:** `18 PO` a `24 PO`

### 3. Pacote Agressor Brutal / Duas Mãos (Slayer / Barbarian / Avenger / Warden)
* **Armadura:** Gibão de Peles (`30 PO`, +3 CA) ou Cota de Malha (`40 PO`, +6 CA)
* **Arma Principal:** Espada Larga (`30 PO`, +3 prof., 1d10) ou Machado Grande (`30 PO`, +2 prof., 1d12)
* **Arma Secundária:** 2 Machadinhas de Arremesso (`10 PO`, +2 prof., 1d6)
* **Equipamento:** Kit de Aventureiro Padrão (`15 PO`)
* **Ouro Restante:** `5 PO` a `15 PO`

### 4. Pacote Conjurador Arcano (Wizard / Mage / Warlock / Sorcerer / Psion)
* **Armadura:** Roupas de Viajante / Túnica (`0 PO`, +0 CA) ou Armadura de Couro (`25 PO`, para Warlock/Sorcerer)
* **Implemento:** Cajado (`5 PO`), Varinha (`7 PO`) ou Orbe (`15 PO`)
* **Arma de Reserva:** Adaga (`1 PO`, +3 prof., 1d4)
* **Item Especial:** Grimório (`Grátis` para Wizard/Mage)
* **Equipamento:** Kit de Aventureiro Padrão (`15 PO`)
* **Ouro Restante:** `54 PO` a `79 PO` *(suficiente para comprar 1 Poção de Cura por `50 PO` ou Componentes de Ritual!)*

### 5. Pacote Líder / Suporte Divino ou Marcial (Cleric / Warpriest / Warlord / Bard / Shaman)
* **Armadura:** Cota de Malha (`40 PO`, +6 CA)
* **Escudo (se proficiente):** Escudo Leve (`5 PO`, +1 CA/Ref)
* **Arma / Implemento:** Maça (`5 PO`, +2 prof., 1d8) ou Espada Longa (`15 PO`) + Símbolo Sagrado (`10 PO`) / Totem (`5 PO`) / Instrumento Musical (`5 PO`)
* **Equipamento:** Kit de Aventureiro Padrão (`15 PO`)
* **Ouro Restante:** `15 PO` a `25 PO`

### Itens Avulsos do Kit de Aventureiro Padrão (15 PO)
* Mochila (*Backpack*)
* Saco de Dormir (*Bedroll*)
* Pederneira e Isqueiro (*Flint and Steel*)
* Algibeira para Cinto (*Belt Pouch*)
* 2 Tochas (*Torches*)
* 10 Dias de Ração de Viagem (*Trail Rations*)
* 15 metros de Corda de Cânhamo (*Hempen Rope*)
* Cantil (*Waterskin*)