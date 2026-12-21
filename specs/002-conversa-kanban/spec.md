# Feature Specification: Conversas e funil Kanban

**Feature Branch**: `feat/v1` (continua na branch atual)

**Created**: 2026-12-21

**Status**: Draft

**Input**: User description: "Etapa E2 do agente de atendimento: guardar as conversas de WhatsApp com os clientes e organizá-las em um funil Kanban (colunas, cards, tags, campos, valor, resumo e linha do tempo com eventos), com passagem para atendimento humano. O envio e recebimento reais pelo WhatsApp ficam para a E4."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Todo contato vira um card no funil (Priority: P1)

Quando um cliente escreve pela primeira vez, o sistema cria a conversa e um card na primeira coluna
("Novo lead"). Mensagens seguintes entram na mesma conversa. Se o WhatsApp reenviar a mesma mensagem,
ela não é duplicada.

**Why this priority**: sem conversa e card não há o que o agente atender nem o que a equipe acompanhar.

**Independent Test**: registrar duas mensagens do mesmo número e uma repetida; deve existir 1 conversa,
1 card e 2 mensagens.

**Acceptance Scenarios**:

1. **Given** um número novo, **When** chega a primeira mensagem, **Then** existe conversa, card em "Novo lead" e um
   evento "Lead criado" na linha do tempo.
2. **Given** um número já conhecido (com ou sem 55), **When** chega outra mensagem, **Then** ela entra na conversa
   existente e a janela de resposta de 24 h é renovada.
3. **Given** uma mensagem já registrada, **When** ela chega de novo com o mesmo identificador, **Then** nada é duplicado.

---

### User Story 2 - Quadro Kanban para a equipe (Priority: P1)

A equipe vê o funil em colunas, com os cards ordenados pela última mensagem, o total em reais e a
quantidade de cards de cada coluna. Pode mover cards, criar card manual, criar coluna e editar o
valor, o resumo, as tags e os campos de cada card.

**Why this priority**: é a visão de trabalho da loja.

**Independent Test**: carregar o quadro, mover um card de coluna e ver o total e o evento mudarem.

**Acceptance Scenarios**:

1. **Given** cards com valores, **When** abro o quadro, **Then** cada coluna mostra soma e quantidade.
2. **Given** um card, **When** movo para "Agendado", **Then** a linha do tempo ganha "Movido para a etapa Agendado".
3. **Given** que informo nome e telefone, **When** crio um card manual, **Then** ele entra em "Novo lead" com conversa vazia.
4. **Given** um card, **When** defino o campo "Tipo de equipamento", **Then** ele aparece no card e redefinir troca o valor.

---

### User Story 3 - Linha do tempo e atendimento humano (Priority: P1)

Na conversa aparecem mensagens (cliente, IA, equipe) e eventos de sistema em ordem. A equipe responde e, ao
fazê-lo ou ao tocar em "Aceitar e responder", a IA da conversa fica pausada e o card ganha a tag "IA Pausada".

**Why this priority**: garante que a IA nunca atropele uma pessoa.

**Independent Test**: aceitar uma conversa e verificar IA pausada, tag e evento; enviar resposta humana e ver a mensagem.

**Acceptance Scenarios**:

1. **Given** uma conversa com a IA ativa, **When** a equipe aceita o atendimento, **Then** a IA fica pausada, o card ganha "IA Pausada"
   e a linha do tempo registra quem assumiu.
2. **Given** uma conversa com a IA ativa, **When** a equipe envia uma mensagem, **Then** a mensagem é guardada como da equipe e a IA é pausada.
3. **Given** uma conversa pausada, **When** a equipe retoma a IA, **Then** a tag some e a IA volta a poder responder.

---

### Edge Cases

- Telefone com formatos diferentes: mesma conversa.
- Mover para coluna de outro funil: recusado.
- Tag inexistente ou repetida no card: sem duplicar.
- Mensagem sem texto (imagem, áudio): guardada com o tipo e o endereço da mídia.
- Mensagem citada: guarda o identificador da mensagem citada.
- Atendente e técnico: o técnico não acessa o funil de vendas.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: O sistema MUST criar conversa e card em "Novo lead" na primeira mensagem de um número, reaproveitando o cliente da loja quando o telefone coincidir.
- **FR-002**: O sistema MUST registrar cada mensagem uma só vez por identificador externo, mesmo que chegue repetida.
- **FR-003**: O sistema MUST guardar tipo (texto, imagem, áudio, vídeo, documento), autor (cliente, IA, equipe, sistema) e mensagem citada.
- **FR-004**: O sistema MUST renovar a janela de 24 h a cada mensagem do cliente e informar até quando ela vale.
- **FR-005**: O quadro MUST listar colunas na ordem, com cards pela última mensagem (mais recente primeiro), total e quantidade por coluna.
- **FR-006**: O sistema MUST mover cards entre colunas do mesmo funil e registrar o evento "Movido para a etapa X".
- **FR-007**: O sistema MUST permitir criar coluna e criar card manual.
- **FR-008**: Cada card MUST ter valor (vazio por padrão), resumo, tags e campos livres editáveis.
- **FR-009**: O sistema MUST trazer tags padrão (Oficial, Lead Quente, Lead Morno, Lead Frio, IA Pausada, Não qualificado, Não fechado) e o funil padrão com as colunas definidas.
- **FR-010**: A linha do tempo MUST juntar mensagens e eventos em ordem cronológica.
- **FR-011**: Aceitar o atendimento ou responder como equipe MUST pausar a IA, aplicar "IA Pausada" e registrar o evento; retomar remove a pausa.
- **FR-012**: Só DONO e ATENDENTE MUST acessar conversas e funil.

### Key Entities *(include if feature involves data)*

- **Conversa**: um cliente por WhatsApp; nome, telefone, cliente da loja, origem do anúncio, IA pausada, aguardando humano, janela de 24 h, estado do roteiro.
- **Mensagem**: item da linha do tempo; inclui eventos de sistema.
- **Funil e coluna**: pipeline e suas etapas ordenadas.
- **Card**: negócio em uma coluna, com número do ticket, valor, resumo, tags e campos.
- **Tag e campo**: rótulos coloridos e pares chave-valor por card.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Reenviar a mesma mensagem 10 vezes resulta em exatamente 1 registro.
- **SC-002**: Todo contato novo aparece no quadro em "Novo lead" sem ação manual.
- **SC-003**: Em 100% das passagens para humano, a IA fica pausada e visível pela tag.
- **SC-004**: O quadro com 500 cards carrega em menos de 2 segundos.
- **SC-005**: Toda mudança de etapa deixa um evento na linha do tempo.

## Assumptions

- Uma conversa por número de WhatsApp; um card por conversa.
- Um único funil padrão ("Atendimento"); a tela de vários funis fica para depois.
- Funil sem colunas por unidade nesta etapa (colunas por unidade entram quando as unidades estiverem cadastradas).
- Mensagens humanas só ficam gravadas; o envio real ao WhatsApp é da E4.
- Tela do painel é a E3; aqui só a API.
- Eventos de sistema ficam na mesma tabela das mensagens, com tipo próprio.
