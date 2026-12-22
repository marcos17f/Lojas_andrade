# Tasks: Ciclo completo da ordem de serviço

**Input**: `specs/006-ciclo-os-completo/` (plan.md, spec.md, data-model.md, contracts/api.md, research.md, quickstart.md)

**Tests**: obrigatórios pela constituição (princípio VI): cada regra nova tem teste no mesmo commit.

Caminhos: `API = api/src/main/java/br/com/marcoslab/lojasandrade`, `TEST = api/src/test/java/br/com/marcoslab/lojasandrade`, `SITE = site/src`.

## Phase 1: Setup

- [x] T001 Criar `api/src/main/resources/db/migration/V14__ciclo_os.sql` com: tabela `servico` (nome varchar(120) único, preco numeric(10,2) ≥ 0, prazo_dias int padrão 1, garantia_dias int padrão 90, ativo boolean padrão true); em `ordem_servico` ampliar `status` para varchar(24) e adicionar `unidade_id`, `codigo_publico varchar(32) unique` (preencher as OS existentes), `situacao_desde timestamp`, `opcao_aprovada_id`, `decidida_em`, `forma_pagamento varchar(20)`, `codigo_recibo varchar(32) unique`; tabelas `opcao_orcamento`, `item_opcao` (tipo varchar(8) PECA|SERVICO, quantidade ≥ 1), `foto_ordem` (tipo varchar(8) ENTRADA|SAIDA, conteudo bytea, content_type varchar(40)), `evento_ordem` (tipo varchar(30), texto varchar(300)), `link_pagamento`, `nota_servico`; `item_ordem` ganha `produto_id` e `quantidade int padrão 1`; `venda` ganha `codigo_recibo varchar(32) unique`; `loja` ganha `condicoes_os varchar(2000)` com texto padrão; `followup_job.tipo` comporta os tipos novos

## Phase 2: Foundational

- [x] T002 Gerador de código público (128 bits, base64url) em `API/ordem/CodigoPublico.java` com teste em `TEST/ordem/CodigoPublicoTest.java`
- [x] T003 Situações novas e tabela de transições em `API/ordem/OrdemServico.java` (`RECEBIDO, ORCAMENTO, AGUARDANDO_APROVACAO, APROVADO, RECUSADO, EM_CONSERTO, PRONTO, ENTREGUE`), campos novos do data-model, `situacao_desde` atualizado a cada mudança; `EventoOrdem` + repositório em `API/ordem/EventoOrdem.java`
- [x] T004 Registrar as rotas novas em `API/config/SegurancaConfig.java` (perfis do contracts/api.md; `/api/publico/os/**` e `/api/publico/recibo/**` públicas) e liberar 6 MB só para `POST /api/ordens/*/fotos` em `API/config/LimiteDeCorpo.java`

## Phase 3: User Story 1 — OS com fotos, opções, garantia e condições (P1) 🎯 MVP

**Independent Test**: abrir OS, anexar 2 fotos, criar 2 opções com peça + serviço e conferir totais, prazos e garantias.

- [x] T005 [P] [US1] Serviço (mão de obra): entidade, repositório e `ServicoController` (`GET/POST/PUT /api/servicos`) em `API/servico/`
- [x] T006 [US1] Opções e itens: `OpcaoOrcamento`, `ItemOpcao`, `PUT /api/ordens/{id}/opcoes` (só em RECEBIDO/ORCAMENTO/RECUSADO; leva a ORCAMENTO; descrição e valor copiados do produto/serviço), `GET /api/ordens/{id}` com detalhe em `API/ordem/`
- [x] T007 [US1] Fotos: `FotoOrdem` + `POST/GET/DELETE /api/ordens/{id}/fotos` (≤ 5 MB, JPEG/PNG/WEBP conferido pelos bytes, máx. 10 por tipo) em `API/ordem/`
- [x] T008 [US1] Condições da loja: `condicoesOs` em `Loja` e no `PUT /api/loja`
- [x] T009 [US1] Testes em `TEST/OrdemCicloTest.java`: totais da opção, edição bloqueada fora de hora (409), fotos (tipo, limite, formato), serviços só o dono cria
- [x] T010 [US1] Painel: `SITE/components/painel/Servicos.tsx` (em Cadastros) e detalhe da OS em `SITE/components/painel/Ordens.tsx` (fotos, opções lado a lado com itens de peça/serviço, condições); tipos e chamadas em `SITE/lib/{tipos,dados,real,demo}.ts`

## Phase 4: User Story 2 — Aprovação pelo celular e rastreio (P1)

**Independent Test**: enviar orçamento, aprovar a opção 2 pelo link e ver a OS "Aprovado" no painel.

- [x] T011 [US2] `POST /api/ordens/{id}/enviar-aprovacao` (OS → AGUARDANDO_APROVACAO, evento ENVIO, job `ORCAMENTO_ENVIADO`) e `POST /api/ordens/{id}/decisao` (balcão) em `API/ordem/`
- [x] T012 [US2] `PublicoOsController`: `GET /api/publico/os/{codigo}` (sem telefone, linha do tempo só SITUACAO/APROVACAO/RECUSA), `POST .../decisao` (só a primeira vale: update condicional, 409 depois), `GET .../fotos/{fotoId}`; aprovação copia os itens da opção para `item_ordem` (com produto e quantidade)
- [x] T013 [US2] Followup: tipo `ORCAMENTO_ENVIADO` com texto e link em `API/followup/FollowupRunner.java` (texto na janela, modelo fora)
- [x] T014 [US2] Testes em `TEST/OrdemLinkPublicoTest.java`: código adulterado 404, aprovar uma vez só, recusar, dados de outra OS nunca aparecem, mensagem com link enfileirada
- [x] T015 [US2] Página pública `SITE/app/os/[codigo]/page.tsx` (celular primeiro: opções, escolher, aprovar/recusar, rastreio) e botão "Enviar para aprovação" + "Copiar link" no detalhe da OS

## Phase 5: User Story 3 — Situações e painel das OS (P1)

**Independent Test**: OS em várias situações aparecem nas colunas certas; marcar Pronto avisa o cliente.

- [x] T016 [US3] `PUT /api/ordens/{id}/situacao` com a tabela de transições (409 fora dela); PRONTO agenda `OS_PRONTA`; `GET /api/ordens` devolve situação, `situacaoDesde`, cliente e aparelho; `OrdemSync` mapeia as situações novas no Kanban
- [x] T017 [US3] Followup `OS_PRONTA` (aviso com horário da loja) em `API/followup/FollowupRunner.java`
- [x] T018 [US3] Testes de transição e do aviso de pronto em `TEST/OrdemCicloTest.java`
- [x] T019 [US3] Painel das OS por situação (colunas com contagem, busca por cliente/aparelho/número, dias na situação, mudar situação) em `SITE/components/painel/Ordens.tsx`

## Phase 6: User Story 4 — Entregar, receber e recibo (P1)

**Independent Test**: entregar com Pix e conferir estoque −1, financeiro, garantia e recibo.

- [x] T020 [US4] `POST /api/ordens/{id}/entregar {formaPagamento}`: baixa as peças em `EstoqueService` na unidade da OS (sem negativo; falta vira evento ESTOQUE_INSUFICIENTE), garantia, `FinanceiroService.registrarEntrada` com a forma, `codigo_recibo`, cancela os avisos de esquecido
- [x] T021 [US4] Recibo: `codigo_recibo` na venda (gerado em `VendaController`) e `GET /api/publico/recibo/{codigo}` (OS ou venda; cliente só pelo primeiro nome)
- [x] T022 [US4] Testes em `TEST/OrdemEntregaTest.java`: estoque, financeiro com forma, garantia, recibo de OS e de venda, estoque insuficiente não fica negativo
- [x] T023 [US4] Entrega no painel (forma de pagamento + foto de saída) em `SITE/components/painel/Ordens.tsx`; página imprimível `SITE/app/recibo/[codigo]/page.tsx` (CSS de impressão) e "Enviar no WhatsApp"; link do recibo após a venda em `SITE/components/painel/VendaRapida.tsx`

## Phase 7: User Story 5 — Aparelho esquecido e mensagem para voltar (P2)

**Independent Test**: OS pronta há 3 dias recebe um aviso; entregue não recebe mais nenhum.

- [x] T024 [US5] Jobs `ESQUECIDO_3D/7D/30D` agendados ao marcar PRONTO, enviados pelo `FollowupRunner` e cancelados na entrega; `GET /api/ordens/esquecidas`
- [x] T025 [US5] Testes em `TEST/OrdemEsquecidaTest.java`; o pós-venda existente continua disparado pela OS entregue (conferir)
- [x] T026 [US5] Lista de esquecidos no painel das OS

## Phase 8: User Story 6 — Link de pagamento e nota por provedor (P3)

**Independent Test**: sem provedor, link e nota aparecem como "simulado".

- [x] T027 [P] [US6] `ProvedorPagamento` + `PagamentoSimulado` e `ProvedorNota` + `NotaSimulada` em `API/pagamento/` (ativos sem credencial); `POST /api/ordens/{id}/link-pagamento` e `POST /api/ordens/{id}/nota`
- [x] T028 [US6] Testes do modo simulado em `TEST/PagamentoNotaTest.java`
- [x] T029 [US6] Botões "Gerar link de pagamento" e "Emitir nota" (selo "simulado") no detalhe da OS

## Phase 9: User Story 7 — Tarefas e dashboard (P3)

**Independent Test**: indicadores batem com a contagem manual.

- [x] T030 [US7] `GET /api/painel/assistencia?mes=AAAA-MM` em `API/ordem/IndicadoresController.java`
- [x] T031 [US7] Teste em `TEST/IndicadoresTest.java` (taxa de aprovação 60% com 10 enviados e 6 aprovados)
- [x] T032 [US7] Dashboard e tarefas em `SITE/components/painel/Inicio.tsx`

## Phase 10: Polish

- [x] T033 Modo demonstração cobrindo as telas novas em `SITE/lib/demo.ts`
- [~] T034 `mvn test` verde, `tsc --noEmit` e `next build` sem erro; roteiro do `quickstart.md` no Chrome
- [x] T035 Atualizar `README.md` (ciclo da OS, link do cliente, provedores simulados)

## Dependencies

- Setup → Foundational → US1 → (US2, US3 em paralelo) → US4 → US5; US6 e US7 dependem só de US1/US4.
- Na API, US2/US3/US4 mexem em `ordem/`; fazer em sequência para evitar conflito no mesmo arquivo.

## Parallel Examples

- US1: T005 (serviços) em paralelo com T007 (fotos).
- US6: T027 independente do resto da API.

## Implementation Strategy

MVP = US1 + US2 + US3 + US4 (o ciclo do vídeo de ponta a ponta). Depois US5, US6 e US7. Commit por fase.
