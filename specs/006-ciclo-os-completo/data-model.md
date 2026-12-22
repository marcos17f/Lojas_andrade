# Data Model: Ciclo completo da ordem de serviço

Migration única: `V14__ciclo_os.sql`.

## Serviço (`servico`) — novo

| Campo | Tipo | Regra |
|---|---|---|
| id | bigint | |
| nome | varchar(120) | obrigatório, único |
| preco | numeric(10,2) | ≥ 0 |
| prazo_dias | int | ≥ 0, padrão 1 |
| garantia_dias | int | ≥ 0, padrão 90 |
| ativo | boolean | padrão true |

## Ordem de serviço (`ordem_servico`) — colunas novas

| Campo | Tipo | Regra |
|---|---|---|
| status | varchar(24) | amplia de 12 para 24 (situações novas) |
| unidade_id | bigint → unidade | de onde sai o estoque; nulo = primeira unidade ativa |
| codigo_publico | varchar(32) único | gerado na abertura (128 bits, base64url); OS antigas ganham na migration |
| situacao_desde | timestamp | atualizado a cada mudança de situação (tarefas e esquecido) |
| opcao_aprovada_id | bigint | preenchido na aprovação |
| decidida_em | timestamp | aprovação ou recusa |
| forma_pagamento | varchar(20) | DINHEIRO, PIX, CARTAO, LINK; obrigatório para entregar |
| codigo_recibo | varchar(32) único | gerado na entrega |

### Transições de situação

| De | Para |
|---|---|
| RECEBIDO | ORCAMENTO |
| ORCAMENTO | AGUARDANDO_APROVACAO (enviar), APROVADO (aprovação no balcão) |
| AGUARDANDO_APROVACAO | APROVADO / RECUSADO (cliente pelo link ou balcão), ORCAMENTO (editar orçamento) |
| RECUSADO | ORCAMENTO |
| APROVADO | EM_CONSERTO, PRONTO |
| EM_CONSERTO | PRONTO |
| PRONTO | ENTREGUE |

Compatibilidade: OS antigas em APROVADO/PRONTO/ENTREGUE seguem válidas.

## Opção de orçamento (`opcao_orcamento`) — nova

| Campo | Tipo | Regra |
|---|---|---|
| id | bigint | |
| ordem_id | bigint → ordem_servico | |
| nome | varchar(80) | obrigatório (ex.: "Tela original") |
| prazo_dias | int | ≥ 0 |
| garantia_dias | int | ≥ 0 |
| posicao | int | ordem de exibição |

Total = soma dos itens. Só editável em RECEBIDO, ORCAMENTO ou RECUSADO.

## Item da opção (`item_opcao`) — novo

| Campo | Tipo | Regra |
|---|---|---|
| id | bigint | |
| opcao_id | bigint → opcao_orcamento | |
| tipo | varchar(8) | PECA ou SERVICO |
| produto_id | bigint → produto | obrigatório se PECA |
| servico_id | bigint → servico | obrigatório se SERVICO |
| descricao | varchar(200) | copiada do produto/serviço |
| quantidade | int | ≥ 1 |
| valor_unitario | numeric(10,2) | ≥ 0, copiado do cadastro e editável |

Na aprovação, os itens da opção escolhida são copiados para `item_ordem` (com `produto_id` e `quantidade`), e o fluxo de
entrega existente (garantia, total, financeiro) continua o mesmo.

## Item da OS (`item_ordem`) — colunas novas

| Campo | Tipo | Regra |
|---|---|---|
| produto_id | bigint → produto | nulo para serviço e itens antigos |
| quantidade | int | padrão 1 |

## Foto da OS (`foto_ordem`) — nova

| Campo | Tipo | Regra |
|---|---|---|
| id | bigint | |
| ordem_id | bigint → ordem_servico | |
| tipo | varchar(8) | ENTRADA ou SAIDA; máx. 10 por tipo |
| conteudo | bytea | ≤ 5 MB; JPEG, PNG ou WEBP (conferido pelos bytes iniciais) |
| content_type | varchar(40) | |
| criada_em | timestamp | |

## Evento da OS (`evento_ordem`) — novo

| Campo | Tipo | Regra |
|---|---|---|
| id | bigint | |
| ordem_id | bigint | |
| tipo | varchar(30) | SITUACAO, ENVIO, APROVACAO, RECUSA, AVISO, ESTOQUE_INSUFICIENTE, PAGAMENTO, NOTA |
| texto | varchar(300) | o que aparece na linha do tempo (o link público mostra só SITUACAO, APROVACAO e RECUSA) |
| criado_em | timestamp | |

## Pagamento e nota

- `ordem_servico.forma_pagamento` registra o recebimento no balcão.
- **Link de pagamento** (`link_pagamento`): ordem_id, provedor (`SIMULADO`…), url, valor, situação (PENDENTE, PAGO, CANCELADO), criado_em.
- **Nota de serviço** (`nota_servico`): ordem_id, provedor, numero (nulo se simulada), situação (SIMULADA, EMITIDA, ERRO), criada_em.

## Venda (`venda`) — coluna nova

| Campo | Tipo | Regra |
|---|---|---|
| codigo_recibo | varchar(32) único | gerado ao vender |

## Loja (`loja`) — coluna nova

| Campo | Tipo | Regra |
|---|---|---|
| condicoes_os | varchar(2000) | texto das condições, editável pelo dono; padrão com retirada em até 90 dias e o que a garantia não cobre |

## Fila de follow-up — tipos novos

`ORCAMENTO_ENVIADO`, `OS_PRONTA`, `ESQUECIDO_3D`, `ESQUECIDO_7D`, `ESQUECIDO_30D` (ligados por `ordem_id`; entregar cancela os de esquecido).
