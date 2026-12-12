# Ideias para a Plataforma Jogos

Lista de funcionalidades simples que aproveitam o que já existe (fichas, aventuras, mapas, bestiário, sessões ao vivo e tempo real). Nada aqui exige mudança de arquitetura; a maioria reusa tabelas, JSONs e Socket.IO já presentes.

---

## Para o jogador

### Ficha
- **Retrato do personagem**: upload de imagem exibido na ficha e nos cartões da mesa (reusa o fluxo de sprites/imagens).
- **Diário do personagem**: campo de texto por sessão, separado das anotações, para o jogador registrar o que aconteceu (só leitura para o mestre).
- **Favoritar poderes**: marcar magias/habilidades usadas com frequência para aparecerem primeiro.
- ✅ **Inventário do personagem** *(implementado)*: armas, armaduras, escudos, poções, moedas e itens quaisquer na ficha, com quantidade, dano, defesa, valor e equipado; durante a sessão o jogador e o mestre adicionam/removem itens direto na ficha, com atualização ao vivo.
- ✅ **Exportar ficha em PDF/imprimir** *(implementado)*: botão **Imprimir / PDF** na ficha que abre a impressão com CSS limpo (sem navbar, atalhos ou formulários), pronto para salvar em PDF.
- ✅ **Resumo compacto da ficha** *(implementado)*: cartão **Modo combate** com CA, PV, iniciativa, deslocamento, defesas e as seis perícias de maior valor.

### Mesa
- **Rolagem rápida com histórico pessoal**: ampliar o dado flutuante com “rolagens favoritas” (ex.: 1d20+5 de ataque) salvas no navegador.
- **Apelido na mesa**: nome curto exibido no board, na iniciativa e no chat.
- **Reações rápidas no chat**: botões de emoji (👍, 😱, 🔥) sem digitar.
- **Marcar condição expirada**: o próprio jogador pode sinalizar (não remover) a condição que já passou, avisando o mestre.
- **Aviso de PV baixo**: destaque visual automático quando a vida cai abaixo de 25%.
- **Sinalizar “pronto”**: botão para o jogador indicar que terminou o turno ou está pronto para a próxima cena.

### Conteúdo
- **Favoritos no bestiário**: marcar criaturas para consulta rápida.
- **Galeria dos meus mapas**: pré-visualização em miniatura na listagem, gerada a partir do JSON existente.
- **Compartilhar mapa com link**: link somente leitura para abrir o mapa sem editar (rota com token curto).

---

## Para o mestre

### Aventuras
- **Checklist da sessão**: lista de preparação (NPCs, encontros, mapas) com caixas de concluído, salva na aventura.
- **Anotações privadas do mestre por aventura**: bloco de texto separado do conteúdo visível aos jogadores.
- ✅ **Modelos de aventura** *(implementado)*: botão **Duplicar aventura** cria uma cópia com textos, entidades, NPCs vinculados e mapas (com pastas e referências remapeadas), pronta para editar como ponto de partida.
- **Linha do tempo da aventura**: lista simples de eventos com data/nome, ordenada.
- **Pasta “Lixo”**: manter itens excluídos por 30 dias antes de apagar de vez.

### NPCs e aliados
- **Importar criatura do bestiário como NPC**: gerar ficha básica a partir de uma criatura (nome, CA, PV, ataques preenchidos).
- ✅ **Tipo “vilão”** *(implementado)*: terceiro valor além de `npc`/`aliado`, com selo vermelho próprio na biblioteca e no editor.
- **Retrato do NPC**: imagem exibida na biblioteca e na aventura.
- ✅ **Relações entre NPCs** *(implementado)*: no detalhe da ficha, adicione “aliado de” ou “inimigo de” outra ficha da biblioteca e remova a relação; ela aparece nas duas pontas.

### Mapas e combate
- **Tokens rápidos no mapa de combate**: adicionar todos os NPCs de uma aventura de uma vez.
- **Legenda do mapa**: paleta com nome das cores de chão usadas.
- **Duplicar mapa da aventura** para a biblioteca pessoal (e vice-versa).
- **Marcador de iniciativa no mapa**: destacar o token de quem está no turno atual.

### Mesa
- **Encontro salvo**: guardar uma formação de tokens (inimigos + posições) para reaproveitar em outro combate.
- ✅ **Catálogo de itens e loot** *(implementado)*: cada aventura nasce com itens padrão (armas, armaduras, escudos, poções, equipamento, tesouros e moedas) e o mestre cria/edita os próprios itens; no editor de mapas, cada baú/criatura recebe uma lista de loot ligada ao catálogo.
- ✅ **Tabela de tesouro/loot rápida** *(implementado parcial)*: o loot dos mapas usa o catálogo da aventura, com quantidade por item e itens manuais; falta um sorteio automático por faixa de nível.
- **XP em lote**: conceder o mesmo XP a todos os participantes de uma vez.
- ✅ **Cronômetro de sessão** *(implementado)*: contador com início/fim, pausar, retomar, encerrar e zerar; encerrar a sessão para o cronômetro e a duração total aparece no resumo final (sem contar as pausas).
- **Resumo pós-sessão**: tela com rolagens, XP concedido, condições e notas, pronta para copiar.
- **Notas do mestre durante a sessão**: campo rápido e privado no detalhe da sessão.

### Administração
- **Painel de uso**: contagem de contas, fichas, aventuras, mapas e NPCs por usuário.
- **Arquivar conta**: desativar login sem apagar dados.
- **Backup manual**: botão que exporta as fichas de um usuário em JSON.

---

## Temas transversais (baratos de fazer)

- **Busca global**: uma caixa que procura em aventuras, NPCs, mapas e bestiário ao mesmo tempo.
- **Atalhos de teclado** no editor de mapa (salvar, desfazer, zoom).
- **Modo escuro/claro** na área do jogador (hoje `/dnd` é só escuro).
- **Notificações do navegador** para convites e início de sessão (Web Notifications, sem backend novo).
- **PWA leve**: instalar a área `/dnd` no celular com ícone e cache básico.
- **Tema por campanha**: cor de destaque escolhida por aventura.

---

## Prioridade sugerida

1. Retrato do personagem/NPC e resumo compacto da ficha.
2. Checklist e anotações privadas da aventura.
3. Importar criatura do bestiário como NPC e tipo “vilão”.
4. Encontro salvo e adicionar NPCs ao mapa de combate.
5. Resumo pós-sessão e XP em lote.
