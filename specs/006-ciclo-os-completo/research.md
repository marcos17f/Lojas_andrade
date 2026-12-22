# Research: Ciclo completo da ordem de serviço

## Fotos da OS

- **Decision**: guardar no Postgres (`bytea`), até 5 MB por foto e 10 por tipo, servidas por `GET /api/ordens/{id}/fotos/{fotoId}` (painel) e pelo link público.
- **Rationale**: o disco do Render é efêmero; volume de uma loja é pequeno; backup do banco já cobre as fotos; sem dependência nova.
- **Alternatives considered**: disco local (some no deploy); S3/R2 (conta e credenciais novas, desnecessário agora).

## Link público do cliente

- **Decision**: código aleatório de 128 bits (base64url, 22 caracteres) gravado na OS; rotas `/api/publico/os/{codigo}` (GET e POST decisão) e página `/os/{codigo}` no site.
- **Rationale**: impossível de adivinhar, sem senha (pedido do vídeo); o número da OS nunca é a chave.
- **Alternatives considered**: número da OS + últimos 4 do telefone (já usado na consulta de garantia; atrito para aprovar).

## Aprovação concorrente

- **Decision**: a decisão grava com `UPDATE ... WHERE situacao = 'AGUARDANDO_APROVACAO'` (versão otimista); a segunda decisão recebe 409.
- **Rationale**: só a primeira vale (edge case da spec) sem lock pesado.

## Situações

- **Decision**: `RECEBIDO, ORCAMENTO, AGUARDANDO_APROVACAO, APROVADO, RECUSADO, EM_CONSERTO, PRONTO, ENTREGUE`, com transições explícitas (tabela no data-model) no lugar do "só avança para o próximo".
- **Rationale**: recusado volta para orçamento; aprovado pelo link pula o clique manual.
- **Migração**: OS antigas mantêm o valor (todos os valores antigos continuam válidos).

## Mensagens ao cliente (orçamento, pronto, esquecido)

- **Decision**: novos tipos na fila `FollowupJob` (`ORCAMENTO_ENVIADO`, `OS_PRONTA`, `ESQUECIDO_3D`, `ESQUECIDO_7D`, `ESQUECIDO_30D`), usando `FollowupRunner.enviar` (texto na janela, modelo fora dela; com Evolution o modelo sai como texto).
- **Rationale**: reaproveita a regra de janela, a idempotência e o cancelamento (entrega cancela os avisos de esquecido).

## Entrega: estoque e financeiro

- **Decision**: ao entregar, os itens de peça da opção aprovada chamam `EstoqueService` na unidade da OS (sem deixar negativo; se faltar, evento de aviso na OS); `FinanceiroService.registrarEntrada` recebe a forma de pagamento.
- **Rationale**: mesmo caminho da venda de balcão, que já baixa estoque com lock.

## Pagamento online e nota de serviço

- **Decision**: interfaces `ProvedorPagamento` e `ProvedorNota`; implementação `Simulado` ativa quando não há credencial (mesmo padrão do `EnviadorSimulado`/`LlmSimulado`).
- **Rationale**: o fluxo fica pronto; nada é cobrado nem emitido sem contrato (spec US6).
- **Alternatives considered**: integrar já um provedor (Mercado Pago/Asaas/NFE.io) — exige conta da loja e certificado; fica para quando contratar.

## Recibo

- **Decision**: código público próprio (mesmo esquema do link da OS); página `/recibo/{codigo}` com CSS de impressão; venda ganha código de recibo também.
- **Rationale**: imprimir pelo navegador e mandar o link pelo WhatsApp, sem gerar PDF no servidor.

## Dashboard

- **Decision**: endpoint `GET /api/painel/assistencia?mes=AAAA-MM` com os indicadores calculados no banco; tarefas = OS com `situacaoDesde` há mais de 2 dias (exceto entregue/recusado) + aguardando aprovação.
