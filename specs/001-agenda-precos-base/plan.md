# Implementation Plan: Base de agenda, preços e conteúdo da loja

**Branch**: `feat/v1` | **Date**: 2026-12-21 | **Spec**: [spec.md](spec.md)

## Summary

Cadastros que o agente consultará (unidades, vagas, preços, KB, mídias) e o agendamento que cria
rascunho de OS. Só API nesta etapa; tela no painel fica para a E3.

## Technical Context

**Language/Version**: Java 21, Spring Boot 3.5, JPA, Flyway
**Storage**: Postgres (produção), H2 modo PostgreSQL (testes, `MockMvc` + `@SpringBootTest`)
**Testing**: JUnit 5, `MockMvc` com `httpBasic("loja", "senha-teste")`, padrão de `OrdemApiTest`
**Constraints**: loja única; migration Flyway nova (V6); mesmo estilo do código atual
(controller com repositórios aninhados, records como DTO, `Erros.*` para falhas).

## Constitution Check

| Princípio | Conformidade |
|---|---|
| I PT-BR | Mensagens de erro e docs em PT-BR |
| II Tools decidem | Vagas, preço e agendamento são lógica determinística; "sem preço" nunca estimado |
| IV Flyway | `V6__agenda_precos_conteudo.sql`, V1–V5 intocadas |
| V Segurança | Escrita de config só DONO em `SegurancaConfig`; sem dados pessoais em log |
| VI Testes | Um teste de API por história no mesmo commit |

## Decisões

- **OS rascunho**: coluna `rascunho BOOLEAN` + `origem` em `ordem_servico`, sem novo valor no enum
  `Status` (evita mexer no painel e nas transições). Número da OS exposto como `OS-` + id com 5 dígitos.
- **Vagas**: calculadas na hora (sem tabela de slots): regras por dia da semana geram horários de
  `inicio` até `fim` em passos de `duracao_min`; descontam bloqueios e contagem de agendamentos ativos.
- **Concorrência**: ao agendar, a linha da `unidade` é travada (`PESSIMISTIC_WRITE`) dentro da
  transação, depois recontam-se as vagas.
- **Cliente/aparelho**: cliente reaproveitado por telefone normalizado (`normalizarTelefone`);
  aparelho por (cliente, modelo, sem diferenciar caixa).
- **Preço**: consulta casa serviço e modelo sem diferenciar caixa; linha da unidade vence a geral.
- **Busca de KB**: `like` em título, defeito e texto (sem dependência nova).

## Estrutura

```text
api/src/main/java/br/com/marcoslab/lojasandrade/
├── agenda/    Unidade, RegraVaga, BloqueioData, Agendamento, UnidadeController, AgendaService, AgendamentoController
├── preco/     PrecoServico, PrecoController
└── conteudo/  ArtigoTecnico, Midia, ConteudoController
api/src/main/resources/db/migration/V6__agenda_precos_conteudo.sql
api/src/test/java/.../AgendaApiTest.java, PrecoApiTest.java, ConteudoApiTest.java
```

## API

| Método e caminho | Perfil |
|---|---|
| GET `/api/unidades`, POST, PUT `/{id}` | leitura autenticado; escrita DONO |
| POST/DELETE `/api/unidades/{id}/regras`, `/bloqueios` | DONO |
| GET `/api/vagas?unidadeId&quantidade` | autenticado |
| POST `/api/agendamentos`, PUT `/{id}/cancelar`, `/{id}/remarcar` | autenticado |
| GET `/api/precos/consulta`, GET/POST/PUT `/api/precos` | consulta autenticado; escrita DONO |
| GET `/api/artigos?q`, POST/PUT | escrita DONO |
| GET `/api/midias?finalidade&unidadeId`, POST/DELETE | escrita DONO |
