# Feature Specification: Base de agenda, preços e conteúdo da loja

**Feature Branch**: `feat/v1` (continua na branch atual)

**Created**: 2026-12-21

**Status**: Draft

**Input**: User description: "Etapa E1 do agente de atendimento: cadastrar o que o agente de IA vai consultar para nunca inventar nada — unidades da loja, horários de atendimento e vagas, tabela de preços de serviços, base de conhecimento técnica, mídias (prova social, fachada, mapa) e o rascunho de ordem de serviço criado ao agendar."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Cadastrar unidades e horários com vagas (Priority: P1)

O dono (Lucas) cadastra cada unidade da loja com endereço, referência, estacionamento e link do mapa,
e define em quais dias e horários cada unidade atende e quantas vagas de diagnóstico existem por
horário. O sistema calcula as vagas livres de cada dia.

**Why this priority**: sem vagas reais o agente não pode oferecer horário; é a base do agendamento.

**Independent Test**: cadastrar uma unidade com regra de vagas, criar agendamentos e consultar as
próximas vagas livres; entrega uma lista de horários confiável.

**Acceptance Scenarios**:

1. **Given** uma unidade que atende seg–sex 9h–18h com 1 vaga por hora, **When** consulto as vagas de
   amanhã, **Then** recebo os horários livres de amanhã dentro do funcionamento.
2. **Given** um horário já ocupado por agendamento, **When** consulto as vagas, **Then** ele não aparece.
3. **Given** que peço "2 próximas vagas", **When** consulto, **Then** recebo os 2 horários livres mais
   próximos a partir de agora, nunca no passado.

---

### User Story 2 - Agendar diagnóstico e gerar rascunho de OS (Priority: P1)

Ao agendar um cliente (nome, telefone, aparelho, defeito, unidade, horário), o sistema reserva a vaga
e cria automaticamente um rascunho de ordem de serviço com número, para a equipe completar na loja.

**Why this priority**: é o resultado do atendimento: cliente agendado e OS pronta.

**Independent Test**: agendar um horário livre e verificar agendamento + OS rascunho; tentar o mesmo
horário de novo e ser recusado.

**Acceptance Scenarios**:

1. **Given** um horário livre, **When** agendo um cliente, **Then** o agendamento é criado e existe uma OS
   com status rascunho e número único.
2. **Given** um horário já ocupado, **When** tento agendar, **Then** o sistema recusa e indica as próximas vagas.
3. **Given** um cliente já cadastrado pelo telefone, **When** agendo, **Then** o cadastro existente é
   reaproveitado em vez de duplicado.

---

### User Story 3 - Tabela de preços de serviços (Priority: P2)

O dono cadastra preços por serviço, modelo de aparelho e unidade, como valor fixo ou faixa, com
observação. O sistema responde o orçamento apenas a partir dessa tabela.

**Why this priority**: o agente precisa orçar sem inventar valor.

**Independent Test**: cadastrar "troca de tela / modelo X" e consultar; consultar modelo sem linha e
receber "sem preço cadastrado".

**Acceptance Scenarios**:

1. **Given** uma linha cadastrada, **When** consulto serviço e modelo, **Then** recebo valor ou faixa e a observação.
2. **Given** nenhuma linha para o modelo, **When** consulto, **Then** recebo "sem preço" (nunca um valor estimado).

---

### User Story 4 - Base técnica e mídias da loja (Priority: P2)

O dono cadastra artigos técnicos por tipo de aparelho e defeito (causas comuns, o que costuma resolver,
prazos típicos) e mídias de finalidade prova social, fachada e mapa, por unidade.

**Why this priority**: dá ao agente conhecimento de manutenção e confiança ao cliente, mas só depois do agendamento.

**Independent Test**: cadastrar um artigo e buscar por palavra do defeito; cadastrar fachada e listá-la por unidade.

**Acceptance Scenarios**:

1. **Given** um artigo sobre "tela com líquido", **When** busco por "líquido", **Then** o artigo é retornado.
2. **Given** mídias de uma unidade, **When** listo por finalidade, **Then** recebo só as daquela finalidade e unidade.

---

### Edge Cases

- Horário pedido fora do funcionamento ou da lista de vagas: recusado.
- Duas pessoas tentando a mesma vaga ao mesmo tempo: só uma consegue.
- Unidade sem regra de vagas: nenhuma vaga é oferecida.
- Feriado ou dia bloqueado pelo dono: sem vagas naquele dia.
- Telefone em formatos diferentes (com/sem +55, espaços): tratado como o mesmo cliente.
- Preço com faixa: mínimo nunca maior que o máximo.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: O sistema MUST permitir cadastrar, editar e desativar unidades com nome, endereço, referência,
  estacionamento e link do mapa.
- **FR-002**: O sistema MUST permitir definir, por unidade, dias da semana, janela de horário, duração do
  atendimento e número de vagas por horário.
- **FR-003**: O sistema MUST permitir bloquear dias (feriado, folga) por unidade.
- **FR-004**: O sistema MUST calcular as vagas livres considerando funcionamento, bloqueios e agendamentos
  existentes, nunca retornando horários passados.
- **FR-005**: O sistema MUST criar agendamento com cliente, aparelho, defeito, unidade e horário, e recusar
  horário sem vaga, mesmo sob pedidos simultâneos.
- **FR-006**: Ao agendar, o sistema MUST criar um rascunho de OS com número único e vinculá-lo ao
  agendamento, reaproveitando cliente e aparelho já cadastrados.
- **FR-007**: O sistema MUST permitir cancelar e remarcar agendamentos, liberando a vaga antiga.
- **FR-008**: O sistema MUST permitir cadastrar preços por serviço, modelo e unidade (valor fixo ou faixa
  mínimo–máximo) com observação, e MUST responder consulta apenas com linhas cadastradas.
- **FR-009**: O sistema MUST permitir cadastrar artigos técnicos e buscá-los por texto.
- **FR-010**: O sistema MUST permitir cadastrar mídias (prova social, fachada, mapa) por unidade e listá-las
  por finalidade.
- **FR-011**: A escrita nessas configurações MUST ser restrita ao perfil DONO; a consulta de vagas e o
  agendamento MUST estar disponíveis para ATENDENTE e para o futuro agente.
- **FR-012**: A OS rascunho MUST guardar data de entrega e prazo de garantia em dias, nulos até a entrega.

### Key Entities *(include if feature involves data)*

- **Unidade**: ponto de atendimento da loja (endereço, referência, estacionamento, mapa, ativa).
- **Regra de vaga**: dia da semana, janela, duração e vagas por horário de uma unidade; mais bloqueios de data.
- **Agendamento**: cliente, aparelho, defeito, unidade, horário, estado (agendado, cancelado, concluído), OS ligada.
- **Ordem de serviço**: já existe; ganha número, estado rascunho, origem do atendimento, prazo de garantia.
- **Linha de preço**: serviço, modelo, unidade, valor ou faixa, observação.
- **Artigo técnico**: tipo de aparelho, defeito, texto.
- **Mídia**: finalidade, unidade, arquivo ou link, legenda.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Nenhum agendamento é criado em horário sem vaga, nem em teste com pedidos simultâneos.
- **SC-002**: Agendar um cliente cria o agendamento e a OS rascunho em uma única ação, sem reinformar dados.
- **SC-003**: O dono cadastra uma unidade com horários em menos de 5 minutos.
- **SC-004**: 100% das consultas de preço sem linha cadastrada retornam "sem preço", nunca um valor estimado.
- **SC-005**: As próximas vagas de uma unidade são devolvidas em menos de 1 segundo.

## Assumptions

- A loja pode ter mais de uma unidade; o número real será cadastrado pelo Lucas (premissa: ao menos 1).
- A duração padrão do diagnóstico é 30 minutos e 1 vaga por horário, ajustáveis por regra.
- Fuso América/São_Paulo para todos os horários.
- A OS existente continua funcionando; os novos campos são opcionais para as OS já criadas.
- Envio de lembretes, WhatsApp, Kanban e agente ficam fora desta etapa (E2 em diante).
- Estoque por unidade é fase 1b, fora desta etapa.
