# Feature Specification: Kanban de atendimentos no painel

**Feature Branch**: `feat/v1` (continua na branch atual)

**Created**: 2026-12-21

**Status**: Draft

**Input**: User description: "Etapa E3: tela do painel para a equipe ver o funil de atendimentos em colunas, abrir a conversa de cada cliente com a linha do tempo, responder, aceitar o atendimento (pausando a IA) e organizar cards (mover, valor, resumo, tags e campos). Deve funcionar também no modo demonstração."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Ver o funil e achar o cliente (Priority: P1)

A atendente abre "Atendimentos" e vê as colunas do funil com os cards (nome, telefone, valor, tags, última atualização),
o total em reais e a quantidade de cada coluna. Pode buscar por nome ou telefone.

**Why this priority**: é a visão diária de trabalho.

**Independent Test**: abrir a tela e ver colunas com totais; buscar um nome e ver só os cards que combinam.

**Acceptance Scenarios**:

1. **Given** cards em várias colunas, **When** abro a tela, **Then** vejo cada coluna com total e quantidade.
2. **Given** a busca "joão", **When** digito, **Then** só aparecem os cards cujo nome ou telefone combinam.
3. **Given** a tela aberta, **When** chega uma mensagem nova, **Then** o quadro atualiza sozinho em até 15 segundos.

---

### User Story 2 - Conversa e atendimento humano (Priority: P1)

Ao tocar num card abre a conversa: mensagens do cliente, da IA e da equipe, e eventos de sistema, em ordem. A equipe
responde, aceita o atendimento (a IA pausa e o card ganha "IA Pausada") ou devolve para a IA.

**Why this priority**: garante que a IA nunca atropele uma pessoa.

**Independent Test**: abrir uma conversa, clicar "Aceitar e responder" e ver a IA pausada; enviar uma resposta e vê-la na linha do tempo.

**Acceptance Scenarios**:

1. **Given** uma conversa com a IA ativa, **When** clico em "Aceitar e responder", **Then** aparece "IA pausada" e o evento na linha do tempo.
2. **Given** uma conversa aberta, **When** envio uma resposta, **Then** ela aparece como da equipe.
3. **Given** a janela de 24 h fechada, **When** abro a conversa, **Then** vejo o aviso de que só modelos aprovados podem ser enviados.

---

### User Story 3 - Organizar o card (Priority: P2)

No card a equipe move de coluna, define valor e resumo, aplica ou remove tags e preenche campos (Tipo de equipamento, Data de agendamento).
Também cria card manual e coluna nova.

**Why this priority**: mantém o funil fiel ao que acontece na loja.

**Independent Test**: mover um card para "Agendado", ver o total das colunas mudar e o evento aparecer.

**Acceptance Scenarios**:

1. **Given** um card, **When** escolho outra coluna, **Then** ele muda de coluna e os totais se ajustam.
2. **Given** um card, **When** salvo valor e resumo, **Then** o valor entra no total da coluna.
3. **Given** o botão "Novo card", **When** informo nome e telefone, **Then** o card entra em "Novo lead".

---

### Edge Cases

- API fora do ar ou sessão expirada: mensagem clara, sem tela em branco.
- Valor negativo: recusado.
- Conversa sem mensagens (card manual): mostra só o evento "Lead criado".
- Celular: colunas rolam na horizontal e a conversa abre em tela cheia.
- Técnico não vê a aba.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: A aba "Atendimentos" MUST mostrar as colunas na ordem, com total em reais e quantidade.
- **FR-002**: Cada card MUST mostrar nome, telefone, valor, tags, indicação de IA pausada e há quanto tempo foi atualizado.
- **FR-003**: A tela MUST permitir busca por nome ou telefone.
- **FR-004**: O quadro MUST atualizar sozinho a cada 15 segundos enquanto a aba estiver aberta.
- **FR-005**: A conversa MUST mostrar mensagens e eventos em ordem, distinguindo cliente, IA, equipe e sistema.
- **FR-006**: A tela MUST permitir responder, aceitar o atendimento e devolver para a IA.
- **FR-007**: A tela MUST avisar quando a janela de 24 h estiver fechada.
- **FR-008**: A tela MUST permitir mover o card, editar valor e resumo, aplicar e remover tags e gravar campos.
- **FR-009**: A tela MUST permitir criar card manual e coluna.
- **FR-010**: A aba MUST aparecer só para DONO e ATENDENTE e funcionar também no modo demonstração.

### Key Entities

- **Quadro, coluna e card**: o funil e seus cartões (como na E2).
- **Linha do tempo**: mensagens e eventos da conversa.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A atendente acha um cliente pelo nome em menos de 5 segundos.
- **SC-002**: Aceitar um atendimento leva 1 toque e a IA aparece pausada.
- **SC-003**: Mover um card leva no máximo 2 toques.
- **SC-004**: Mudanças feitas por outra pessoa aparecem em até 15 segundos.

## Assumptions

- Mover card por lista de colunas (sem arrastar); arrastar com o dedo fica para depois.
- Atualização por consulta periódica; tempo real (SSE) entra junto com o WhatsApp (E4).
- Responder grava a mensagem; o envio real ao WhatsApp vem na E4 (a tela avisa isso).
- O modo demonstração usa clientes e conversas fictícios.
