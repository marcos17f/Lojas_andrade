# Implementation Plan: Ciclo completo da ordem de serviço

**Branch**: `feat/v1` | **Date**: 2026-12-22 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/006-ciclo-os-completo/spec.md`

## Summary

Fechar o ciclo da OS: serviços cadastrados, fotos, orçamento em opções, link público do cliente (aprovar/recusar e
acompanhar), novas situações e painel, entrega com forma de pagamento, baixa de estoque e financeiro, recibo, avisos de
aparelho esquecido, link de pagamento e nota de serviço por provedor (simulado), e indicadores no dashboard.
Tudo reaproveita o que já existe: `OrdemController`, `EstoqueService`, `FinanceiroService`, `GarantiaService`,
a fila de follow-up (`FollowupJob`/`FollowupRunner`) para mensagens com regra de janela, o `OrdemSync` para o Kanban
e o proxy `/api/[...path]` do site.

## Technical Context

**Language/Version**: Java 21 (API), TypeScript 5 / Next 15 (site)

**Primary Dependencies**: Spring Boot 3.5, Spring Data JPA, Flyway; Next 15, Tailwind 4. Nenhuma dependência nova.

**Storage**: PostgreSQL (fotos em `bytea`, até 5 MB cada; ver research.md)

**Testing**: JUnit 5 + MockMvc (H2 modo PostgreSQL); `tsc --noEmit` e `next build`; Playwright em modo demonstração

**Target Platform**: API em Linux (Render) e painel/links públicos no navegador, celular primeiro

**Project Type**: web (api + site)

**Performance Goals**: link público abre em menos de 2 s no 4G; painel das OS com até 2.000 OS sem paginação perceptível

**Constraints**: link público sem login e sem dados de outra OS; limite de corpo de 1 MB continua para tudo, exceto o envio de foto (6 MB)

**Scale/Scope**: 1 loja com 2 unidades, dezenas de OS por dia

## Constitution Check

| Princípio | Situação |
|---|---|
| I. PT-BR | ✅ textos, link público e recibo em PT-BR |
| II. LLM fala, tools decidem | ✅ a agente só envia o link e avisos; preço, prazo e garantia vêm da OS |
| III. Idempotência / um run por conversa | ✅ aprovação pelo link é idempotente (só a primeira decisão vale); avisos de esquecido são jobs únicos por OS e tipo |
| IV. Schema só por Flyway | ✅ migration nova `V14__ciclo_os.sql`; nada editado nas antigas |
| V. Segurança e privacidade | ✅ novos endpoints declarados em `SegurancaConfig`; link público com código aleatório de 128 bits; telefone mascarado; sem dados de cliente em log |
| VI. Testes junto com a regra | ✅ cada regra (totais, aprovação, entrega com baixa de estoque, esquecido, recibo) com teste no mesmo commit |
| VII. Rollout; IA nunca pausa (v2.0.0) | ✅ mensagens da OS saem pela fila de follow-up, respeitando agente ligada/modo |

Sem violações.

## Project Structure

### Documentation (this feature)

```text
specs/006-ciclo-os-completo/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/api.md
└── tasks.md            # /speckit-tasks
```

### Source Code

```text
api/src/main/java/br/com/marcoslab/lojasandrade/
├── ordem/            # OrdemServico (situações novas), opções, itens, fotos, eventos, link público, entrega, recibo
├── servico/          # Serviço (mão de obra) — cadastro
├── pagamento/        # ProvedorPagamento + simulado; ProvedorNota + simulado
├── followup/         # novos tipos: ORCAMENTO_ENVIADO, OS_PRONTA, ESQUECIDO_3/7/30
├── config/           # SegurancaConfig (rotas novas), LimiteDeCorpo (exceção da foto)
└── resources/db/migration/V14__ciclo_os.sql

site/src/
├── app/os/[codigo]/page.tsx       # link público: orçamento + aprovar/recusar + rastreio
├── app/recibo/[codigo]/page.tsx   # recibo público imprimível
├── components/painel/Ordens.tsx   # painel por situação + detalhe da OS (fotos, opções, entrega)
├── components/painel/Servicos.tsx # cadastro de serviços (em Cadastros)
├── components/painel/Inicio.tsx   # dashboard + tarefas
└── lib/{tipos,dados,real,demo}.ts
```

**Structure Decision**: mantém o padrão do repositório (pacote por domínio na API, componente por tela no painel,
camada `dados` com real e demonstração).

## Complexity Tracking

Nenhuma violação a justificar.
