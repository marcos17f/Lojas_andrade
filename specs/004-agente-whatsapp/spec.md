# Feature Specification: Agente de atendimento no WhatsApp

**Feature Branch**: `feat/v1` (continua na branch atual)

**Created**: 2026-12-21

**Status**: Draft

**Input**: User description: "Etapas E4 a E10 do agente: conectar o WhatsApp oficial (Meta), uma agente de IA que conduz o roteiro de assistência até o agendamento usando só dados reais da loja, passa para a equipe quando necessário, entende áudio e foto, registra cada atendimento para revisão e entra no ar em modo sombra antes do automático."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Mensagens do WhatsApp chegam e saem com segurança (Priority: P1)

Cada mensagem enviada pelo cliente ao número da loja chega ao sistema, validada como vinda da Meta, e entra na conversa
sem duplicar. As respostas (da equipe ou da agente) saem pelo mesmo número, só dentro da janela de 24 h.

**Why this priority**: sem canal não há atendimento.

**Independent Test**: enviar ao webhook um pedido assinado, repetido e adulterado; só o primeiro assinado vira mensagem.

**Acceptance Scenarios**:

1. **Given** um pedido da Meta com assinatura válida, **When** chega, **Then** a mensagem entra na conversa certa.
2. **Given** o mesmo pedido reenviado, **When** chega, **Then** nada se duplica.
3. **Given** assinatura inválida ou ausente, **When** chega, **Then** é recusado e nada é gravado.
4. **Given** a janela de 24 h fechada, **When** a equipe tenta responder com texto livre, **Then** é recusado com a explicação.

---

### User Story 2 - A agente conduz o roteiro até o agendamento (Priority: P1)

A agente entende o problema, confirma, pergunta a loja mais próxima, faz a triagem, oferece o diagnóstico gratuito, pede o
nome, oferece dois horários reais, agenda, manda prova social e o endereço com mapa e fachada, e passa para a equipe.

**Why this priority**: é o resultado do produto: cliente agendado sem a equipe ter feito nada.

**Independent Test**: simular uma conversa completa e verificar agendamento, rascunho de OS, card em "Agendado" e evento.

**Acceptance Scenarios**:

1. **Given** um cliente com tela quebrada que aceita o diagnóstico e escolhe um horário, **When** a conversa termina, **Then** existem agendamento, rascunho de OS, card em "Agendado" e evento na linha do tempo.
2. **Given** um horário que o cliente pede e não está na lista, **When** ele escolhe, **Then** só é aceito se houver vaga real.
3. **Given** que o cliente pergunta preço antes de aceitar o diagnóstico, **When** a agente responde, **Then** não informa valor e volta ao diagnóstico.
4. **Given** dois mensagens seguidas do cliente, **When** a agente responde, **Then** responde uma vez, considerando as duas.

---

### User Story 3 - Segurança do atendimento e passagem para a equipe (Priority: P1)

A agente nunca inventa preço, horário, estoque ou garantia; recusa assunto fora da loja; passa para uma pessoa quando o
cliente está irritado, pede desconto, fala de pagamento, pergunta de aparelho que já está na loja ou envia algo ininteligível.

**Why this priority**: protege a loja e o cliente.

**Independent Test**: conversas de teste em cada situação terminam com IA pausada, tag e evento.

**Acceptance Scenarios**:

1. **Given** um cliente irritado, **When** escreve, **Then** a IA pausa, o card ganha "IA Pausada" e a equipe é avisada na conversa.
2. **Given** dois erros seguidos da IA, **When** acontece o segundo, **Then** a IA pausa e avisa a equipe.
3. **Given** um assunto fora da loja, **When** o cliente escreve, **Then** a agente recusa com gentileza e volta ao atendimento.
4. **Given** uma pessoa da equipe respondendo no meio do fluxo, **When** ela envia, **Then** a IA para de responder.

---

### User Story 4 - Áudio, foto e mensagem citada (Priority: P2)

A agente transcreve o áudio do cliente e responde ao conteúdo, descreve a foto do aparelho e considera a mensagem que o
cliente citou ao responder.

**Why this priority**: clientes mandam áudio e foto o tempo todo.

**Independent Test**: enviar um áudio e uma imagem ao webhook; a conversa registra a transcrição e a descrição e a agente responde ao conteúdo.

**Acceptance Scenarios**:

1. **Given** um áudio, **When** chega, **Then** o texto transcrito entra no contexto e a agente responde a ele.
2. **Given** um áudio ininteligível, **When** chega, **Then** passa para a equipe.
3. **Given** uma mensagem citada, **When** chega, **Then** o conteúdo citado entra no contexto.

---

### User Story 5 - Revisão de cada atendimento e entrada em modo sombra (Priority: P2)

O dono vê cada resposta da agente com o que foi enviado ao modelo, o que decidiu, o custo e o tempo, vê indicadores
(1ª resposta, % que viram agendamento, custo por conversa, passagens para a equipe) e liga o modo: sombra (a equipe aprova
cada resposta com um clique), piloto ou automático.

**Why this priority**: permite colocar no ar com confiança.

**Independent Test**: no modo sombra, a resposta fica como rascunho até alguém aprovar; aprovada, sai.

**Acceptance Scenarios**:

1. **Given** o modo sombra, **When** a agente responde, **Then** a resposta fica como rascunho e só sai quando aprovada.
2. **Given** um atendimento concluído, **When** abro o replay, **Then** vejo as chamadas, decisões, custo e tempo.
3. **Given** conversas no período, **When** abro os indicadores, **Then** vejo tempo da 1ª resposta, % de agendamento, custo por conversa e taxa de passagem para a equipe.

---

### Edge Cases

- Mensagem de um tipo que o sistema não entende: guardada como texto simples "[tipo não suportado]".
- API da Meta fora do ar ao enviar: erro claro, a mensagem não é marcada como enviada.
- Sem chave do modelo de IA: a agente usa o modo simulado (mensagens padrão), nunca trava a conversa.
- Cliente escreve fora do horário de funcionamento: a agente informa a abertura e oferece o próximo dia.
- Cliente responde fora de ordem (dá o nome antes da hora): o dado é guardado e a pergunta é pulada.
- Cliente muda de ideia sobre a unidade: a unidade é trocada e os horários são recalculados.
- IA pausada: mensagens novas continuam entrando, sem resposta automática.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: O webhook MUST validar a assinatura da Meta e recusar o que não bater; sem segredo configurado, MUST recusar tudo.
- **FR-002**: O webhook MUST registrar cada mensagem uma só vez por identificador e ignorar as notificações de status.
- **FR-003**: O sistema MUST enviar texto pelo número oficial dentro da janela de 24 h e recusar texto livre fora dela.
- **FR-004**: A agente MUST seguir o roteiro de 12 passos guardado no banco; o modelo de IA nunca decide a ordem.
- **FR-005**: Horário MUST vir sempre das vagas reais; preço, da tabela; endereço e mídias, do cadastro.
- **FR-006**: A agente MUST juntar mensagens seguidas (espera de 3 a 8 s) e rodar uma única vez por conversa por vez.
- **FR-007**: A agente MUST responder em 2 a 3 balões curtos, uma pergunta por vez, sempre terminando com pergunta.
- **FR-008**: Passar para a equipe MUST pausar a IA, aplicar "IA Pausada" e registrar o motivo; dois erros seguidos MUST pausar.
- **FR-009**: Ao agendar, a agente MUST criar agendamento, rascunho de OS, mover o card para "Agendado", preencher campos e resumo.
- **FR-010**: O sistema MUST transcrever áudios, descrever imagens e considerar a mensagem citada.
- **FR-011**: Cada resposta da agente MUST gerar um registro de execução com entrada, decisões, ferramentas, tokens, custo, tempo e erro.
- **FR-012**: O dono MUST poder escolher o modo (sombra, piloto, automático) e configurar nome da agente, se avisa que é assistente virtual e orçamento direto.
- **FR-013**: No modo sombra, a resposta MUST ficar como rascunho até aprovação.
- **FR-014**: O sistema MUST mostrar tempo da 1ª resposta, % de agendamento, custo por conversa e taxa de passagem para a equipe.
- **FR-015**: Segredos (token Meta, chave de IA) MUST vir só de variáveis de ambiente.

### Key Entities

- **Configuração da agente**: modo, nome, aviso de assistente virtual, orçamento direto, horário de funcionamento do atendimento.
- **Execução da agente**: um registro por resposta, com tudo que foi enviado, decidido e gasto.
- **Estado do roteiro**: passo atual e dados coletados (aparelho, modelo, defeito, unidade, nome, horários oferecidos).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Uma conversa típica termina em agendamento sem nenhum dado inventado (verificado por bateria de ~30 conversas de teste).
- **SC-002**: Reenviar a mesma mensagem da Meta 10 vezes gera 1 registro e 1 resposta.
- **SC-003**: Duas mensagens seguidas geram uma resposta só.
- **SC-004**: 100% das passagens para a equipe deixam a IA pausada e visível.
- **SC-005**: Nenhum horário fora das vagas livres é aceito em nenhum teste.

## Assumptions

- Sem conta Meta e sem chave de IA, tudo roda em modo simulado (envio só registrado, texto da agente padrão); ligar depende de variáveis de ambiente.
- Modelo de IA padrão: Claude (rápido), atrás de uma interface trocável.
- Transcrição de áudio por serviço compatível com a API de transcrição da OpenAI (configurável); sem ele, o áudio vai para a equipe.
- Uma loja só; as duas unidades são cadastradas pelo dono.
- O nome padrão da agente é "Assistente da Lojas Andrade", até o Lucas escolher o nome.
- Orçamento direto desligado por padrão: preço só depois do aceite do diagnóstico.
- Pós-agendamento (lembretes, follow-up, no-show) é da Fase 2, fora desta spec.
