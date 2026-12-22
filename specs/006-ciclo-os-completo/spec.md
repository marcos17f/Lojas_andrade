# Feature Specification: Ciclo completo da ordem de serviço (do orçamento à retirada)

**Feature Branch**: `feat/v1` (continua na branch atual)

**Created**: 2026-12-22

**Status**: Implementado (API + painel + links públicos); pagamento e nota em modo simulado

**Input**: User description: "Fazer tudo igual ao tutorial de CRM para assistência técnica (ordem de serviço com fotos, orçamento com opções aprovado pelo cliente no celular, acompanhamento por link, situações e painel das OS, recebimento no balcão, aparelho esquecido, recibo, mensagem para o cliente voltar, link de pagamento, nota fiscal, estoque, financeiro, tarefas e dashboard), adaptado ao segmento da Lojas Andrade, sem copiar nome, marca nem visual do produto do vídeo."

## Contexto

Já existem: funil Kanban, chat do WhatsApp com a agente de IA, contatos, estoque com produtos, caixa (venda no balcão),
OS com as situações recebido → orçamento → aprovado → pronto → entregue, financeiro, garantia, lembretes e pós-venda.
Esta feature fecha o ciclo da OS: hoje o orçamento é um valor solto, o cliente não vê nada, não há fotos nem recibo,
e as peças usadas no conserto não saem do estoque.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - OS com fotos, orçamento em opções, garantia e condições (Priority: P1)

O técnico abre a OS do aparelho, anexa fotos de como ele chegou e monta o orçamento com uma ou mais opções
(ex.: "Tela original" e "Tela compatível"). Cada opção tem itens (peças do estoque e serviços de mão de obra cadastrados),
total, prazo de entrega e garantia. A OS mostra as condições da loja (prazo de retirada, o que a garantia não cobre).

**Why this priority**: é o centro do vídeo e base de todas as outras histórias.

**Independent Test**: abrir uma OS, anexar 2 fotos, criar 2 opções com peça + serviço e conferir totais, prazos e garantias na tela.

**Acceptance Scenarios**:

1. **Given** uma OS recebida, **When** o técnico anexa fotos de entrada, **Then** elas ficam na OS com data e tipo "entrada".
2. **Given** um serviço "Troca de tela" de R$ 80 e a peça "Tela iPhone 13 compatível" de R$ 220, **When** monta a opção com os dois, **Then** o total da opção é R$ 300.
3. **Given** uma OS com duas opções, **When** a OS é salva, **Then** a situação passa a "Orçamento" e as opções aparecem lado a lado com total, prazo e garantia.

---

### User Story 2 - Cliente aprova pelo celular e acompanha o conserto (Priority: P1)

A loja envia o orçamento: o cliente recebe pelo WhatsApp um link só dele, abre no celular sem senha, vê as opções,
escolhe uma e aprova, ou recusa. Depois, o mesmo link mostra a situação do conserto como um rastreio
(recebido, em orçamento, aprovado, em conserto, pronto para retirar, entregue).

**Why this priority**: é o diferencial do vídeo e tira a aprovação do "liga pra loja".

**Independent Test**: enviar o orçamento, abrir o link num celular, aprovar a opção 2 e ver a OS no painel como "Aprovado" com a opção escolhida.

**Acceptance Scenarios**:

1. **Given** uma OS em orçamento, **When** a loja clica em "Enviar para aprovação", **Then** a agente manda pelo WhatsApp a mensagem com o link e a OS registra o envio.
2. **Given** o link aberto, **When** o cliente escolhe uma opção e aprova, **Then** a OS vai para "Aprovado" com a opção, o valor e a hora da aprovação, e a equipe vê o aviso no painel.
3. **Given** o link aberto, **When** o cliente recusa, **Then** a OS vai para "Recusado" e pode receber novo orçamento.
4. **Given** uma OS aprovada, **When** o cliente abre o link de novo, **Then** vê a linha do tempo, sem os botões de aprovar.
5. **Given** um link adulterado ou de outra OS, **When** é aberto, **Then** nada da OS aparece.

---

### User Story 3 - Situações e painel das OS (Priority: P1)

A equipe vê todas as OS num painel por situação (recebido, orçamento, aguardando aprovação, aprovado, recusado,
em conserto, pronto, entregue), com busca e contagem por coluna, e muda a situação com um clique.

**Why this priority**: sem visão geral, a OS aprovada se perde na bancada.

**Independent Test**: criar OS em situações diferentes e conferir a contagem e a mudança de situação no painel.

**Acceptance Scenarios**:

1. **Given** OS em várias situações, **When** a equipe abre o painel, **Then** cada OS aparece na coluna da sua situação com cliente, aparelho, valor e dias na situação.
2. **Given** uma OS aprovada, **When** o técnico marca "Pronto", **Then** o cliente recebe pelo WhatsApp que o aparelho está pronto, com o horário da loja.

---

### User Story 4 - Finalizar, receber no balcão e recibo (Priority: P1)

Na retirada, a equipe anexa as fotos de saída, finaliza a OS e recebe o valor por dinheiro, Pix, cartão na maquininha ou link.
As peças da opção aprovada saem do estoque, a entrada vai para o financeiro, a garantia começa a contar e sai o recibo,
para imprimir ou mandar pelo WhatsApp. A venda de balcão também gera recibo.

**Why this priority**: fecha o dinheiro e o estoque, que hoje ficam soltos.

**Independent Test**: finalizar uma OS aprovada com Pix e conferir estoque, lançamento no financeiro, garantia e recibo.

**Acceptance Scenarios**:

1. **Given** uma OS aprovada com a peça X (estoque 5), **When** é entregue, **Then** o estoque de X fica 4, o financeiro tem uma entrada com a forma de pagamento e a garantia começa na data da entrega.
2. **Given** uma OS entregue, **When** a equipe abre o recibo, **Then** ele tem loja, cliente, aparelho, itens, total, forma de pagamento, garantia e número da OS, pronto para imprimir.
3. **Given** um recibo, **When** a equipe clica em "Enviar no WhatsApp", **Then** o cliente recebe o link do recibo.
4. **Given** uma venda no caixa, **When** é concluída, **Then** também gera recibo.

---

### User Story 5 - Aparelho esquecido e mensagem para voltar (Priority: P2)

Se a OS fica "Pronto" e o cliente não busca, a agente avisa automaticamente depois de 3, 7 e 30 dias. A loja vê no painel
a lista de aparelhos esquecidos. Depois da entrega, a mensagem programada (pós-venda) chama o cliente de volta.

**Why this priority**: recupera dinheiro parado e cumpre as condições de retirada.

**Independent Test**: deixar uma OS pronta com a data voltando 3 dias e conferir o aviso enviado e a lista de esquecidos.

**Acceptance Scenarios**:

1. **Given** uma OS pronta há 3 dias, **When** o agendador roda, **Then** o cliente recebe o aviso de retirada uma vez só.
2. **Given** a OS foi entregue, **When** chega o dia do aviso de 7 dias, **Then** nada é enviado.
3. **Given** uma OS entregue, **When** passam os dias do pós-venda, **Then** sai a mensagem programada para o cliente voltar.

---

### User Story 6 - Link de pagamento e nota de serviço por provedor (Priority: P3)

A loja pode gerar um link de pagamento para o cliente e emitir a nota de serviço pela própria OS. Enquanto a loja não
contratar e configurar um provedor, os dois funcionam em modo simulado: aparecem como "simulado" e nada é cobrado nem emitido de verdade.

**Why this priority**: depende de contrato com terceiros; o fluxo fica pronto para ligar.

**Independent Test**: sem provedor configurado, gerar link e nota e conferir que ambos aparecem como simulados, sem chamada externa.

**Acceptance Scenarios**:

1. **Given** nenhum provedor configurado, **When** a equipe gera o link de pagamento, **Then** aparece um link de demonstração marcado "simulado" e a OS não é dada como paga.
2. **Given** nenhum provedor de nota configurado, **When** a equipe emite a nota, **Then** fica registrada como "simulada", sem número fiscal.

---

### User Story 7 - Tarefas e dashboard da assistência (Priority: P3)

O dashboard mostra: OS por situação, orçamentos enviados × aprovados (taxa de aprovação), faturamento do mês (OS + vendas),
ticket médio e aparelhos esquecidos. As tarefas do dia (OS paradas há mais de 2 dias na mesma situação, aprovações pendentes)
aparecem numa lista.

**Independent Test**: com OS e vendas de exemplo, conferir os números do dashboard contra a contagem manual.

**Acceptance Scenarios**:

1. **Given** 10 orçamentos enviados e 6 aprovados no mês, **When** abre o dashboard, **Then** a taxa de aprovação é 60%.

---

### Edge Cases

- Cliente aprova enquanto a loja edita o orçamento: a aprovação vale para as opções que ele viu; editar depois de enviado gera novo envio.
- Peça da opção aprovada sem estoque na entrega: a entrega acontece, o estoque não fica negativo e a equipe recebe o aviso.
- Link aberto duas vezes ao mesmo tempo com aprovações diferentes: só a primeira vale.
- OS sem WhatsApp do cliente: o envio fica indisponível e a loja copia o link.
- Foto muito grande ou de formato inválido: é recusada com mensagem clara.
- Janela de 24 h do WhatsApp fechada no aviso de esquecido: segue a regra dos modelos aprovados já existente.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: O dono MUST poder cadastrar serviços de mão de obra com nome, preço, prazo padrão e garantia padrão.
- **FR-002**: A OS MUST aceitar fotos de entrada e de saída (até 10 por tipo), com tipo e data.
- **FR-003**: A OS MUST ter uma ou mais opções de orçamento; cada opção tem itens (peça do estoque ou serviço, quantidade, valor), total, prazo em dias e garantia em dias.
- **FR-004**: A OS MUST mostrar as condições da loja (texto editável pelo dono em Configurações).
- **FR-005**: Cada OS MUST ter um link público com código impossível de adivinhar, sem login, que mostra só dados daquela OS (sem telefone completo nem dados de outros clientes).
- **FR-006**: Pelo link, o cliente MUST poder escolher uma opção e aprovar, ou recusar; a decisão fica registrada com data e hora e não pode ser mudada pelo link depois.
- **FR-007**: "Enviar para aprovação" MUST mandar o link pelo WhatsApp pela agente e registrar o envio na conversa.
- **FR-008**: As situações da OS MUST ser: recebido, orçamento, aguardando aprovação, aprovado, recusado, em conserto, pronto, entregue; cada mudança fica na linha do tempo da OS.
- **FR-009**: O painel das OS MUST agrupar por situação, com busca por cliente, aparelho ou número e contagem por coluna.
- **FR-010**: Marcar "Pronto" MUST avisar o cliente pelo WhatsApp.
- **FR-011**: Entregar MUST: pedir forma de pagamento (dinheiro, Pix, cartão, link), baixar as peças da opção aprovada do estoque, lançar a entrada no financeiro e iniciar a garantia.
- **FR-012**: OS entregue e venda concluída MUST ter recibo imprimível e um link de recibo que pode ser enviado pelo WhatsApp.
- **FR-013**: O sistema MUST avisar automaticamente o cliente de aparelho pronto e não retirado aos 3, 7 e 30 dias, uma vez cada, e listar os esquecidos.
- **FR-014**: A mensagem programada de pós-venda MUST ser disparada a partir da OS entregue.
- **FR-015**: Link de pagamento e nota de serviço MUST passar por um provedor configurável; sem provedor, funcionam em modo simulado, sem cobrança nem emissão real.
- **FR-016**: O dashboard MUST mostrar OS por situação, taxa de aprovação de orçamentos, faturamento do mês, ticket médio e esquecidos; a lista de tarefas mostra OS paradas há mais de 2 dias e aprovações pendentes.
- **FR-017**: Só DONO e TECNICO editam orçamento; ATENDENTE envia, recebe e entrega; o link público nunca permite editar nada além da decisão do cliente.

### Key Entities

- **Serviço**: mão de obra com preço, prazo e garantia padrão.
- **Foto da OS**: imagem ligada à OS, tipo entrada ou saída, data.
- **Opção de orçamento**: pertence à OS; nome, itens, total, prazo, garantia; no máximo uma aprovada.
- **Item da opção**: peça do estoque ou serviço, quantidade e valor.
- **Evento da OS**: mudança de situação, envio, aprovação ou recusa, aviso automático, com data.
- **Pagamento**: forma, valor, data, provedor (ou simulado) e situação.
- **Recibo**: documento da OS entregue ou da venda, com link público próprio.
- **Nota de serviço**: emitida pela OS, real ou simulada.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: O cliente aprova um orçamento pelo celular em menos de 1 minuto, sem criar conta nem digitar senha.
- **SC-002**: Montar uma OS com 2 opções de orçamento leva menos de 3 minutos para quem já tem peças e serviços cadastrados.
- **SC-003**: 100% das OS entregues baixam do estoque as peças da opção aprovada e geram lançamento no financeiro.
- **SC-004**: Nenhum link público mostra dados de outra OS ou permite alterar orçamento.
- **SC-005**: Aparelho pronto e não retirado recebe exatamente 3 avisos (3, 7 e 30 dias) e nenhum depois da entrega.
- **SC-006**: Os números do dashboard batem com a contagem manual das OS e vendas do mês.

## Assumptions

- Prazos do aparelho esquecido: 3, 7 e 30 dias (padrão do setor); o texto das condições é editável pelo dono.
- Provedores de pagamento e de nota ficam em modo simulado até a loja contratar; a escolha do provedor é feita depois.
- A agente envia o link e os avisos; a aprovação no link é do próprio cliente (a IA não aprova por ele).
- Fotos ficam guardadas pela própria API, com tamanho máximo de 5 MB cada.
- "Em conserto" é a situação depois de aprovado e antes de pronto; OS antigas mantêm a situação atual.
- Nada do nome, da marca ou do visual do produto do vídeo é reproduzido; o visual segue o painel atual da loja.
- Conformidade com a constituição: o princípio III/VII (pausar a IA) foi substituído por decisão do dono em 2026-12-22 (a IA nunca pausa); a constituição é emendada junto.
