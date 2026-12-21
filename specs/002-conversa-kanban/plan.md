# Implementation Plan: Conversas e funil Kanban

**Branch**: `feat/v1` | **Date**: 2026-12-21 | **Spec**: [spec.md](spec.md)

## Summary

Pacote `crm` na API: conversa, mensagem (inclui eventos), funil/coluna/card, tags e campos, com serviço que
registra mensagens de forma idempotente. Só API; tela é a E3, webhook é a E4.

## Technical Context

Mesma stack da E1 (Spring Boot 3.5, JPA, Flyway, testes `MockMvc` + chamada direta ao serviço para simular o webhook).

## Constitution Check

| Princípio | Conformidade |
|---|---|
| III Idempotência | `wamid` único; repetido devolve a mensagem existente |
| IV Flyway | `V7__crm_conversas_funil.sql`, anteriores intocadas |
| V Segurança | `/api/conversas`, `/api/cards`, `/api/funis`, `/api/colunas`, `/api/tags` só DONO e ATENDENTE; sem conteúdo de conversa em log |
| VI Testes | `CrmApiTest` no mesmo commit |

## Decisões

- **Uma tabela `conversa` por número** (contato e conversa juntos) com o cliente da loja ligado quando o telefone coincide.
- **Eventos como mensagens** (`tipo = EVENTO`, `autor = SISTEMA`): linha do tempo ordenada sem juntar tabelas. Desvio do
  plano inicial (tabela `event`), justificado por simplicidade.
- **Tags**: tabela `tag` + `card_tag`; **campos**: `campo_card` com chave única por card (regrava o valor).
- **Funil e tags padrão** vêm da própria migration (configuração, não dado da loja).
- **Quadro** monta cards por coluna com consultas simples (N+1 aceitável no porte da loja);
  shortcut: subir para consulta agregada se o quadro passar de ~1000 cards.
- **Número do ticket** = id do card.
- Aceitar/retomar atendimento usa o usuário autenticado no texto do evento.

## Estrutura

```text
api/src/main/java/br/com/marcoslab/lojasandrade/crm/
├── Conversa, Mensagem, Funil, Coluna, Card, Tag, CardTag, CampoCard  (entidades)
├── CrmRepos            (repositórios)
├── CrmService          (registrar mensagem, mover, tags, pausar IA)
├── QuadroController    (funis, colunas, cards, tags, campos)
└── ConversaController  (linha do tempo, responder, aceitar, retomar)
api/src/main/resources/db/migration/V7__crm_conversas_funil.sql
api/src/test/java/.../CrmApiTest.java
```

## API

| Método e caminho | O que faz |
|---|---|
| GET `/api/funis/padrao/quadro` | colunas com cards, total e quantidade |
| POST `/api/colunas` | nova coluna no funil padrão |
| POST `/api/cards` | card manual (nome, telefone) em "Novo lead" |
| PUT `/api/cards/{id}/mover` | muda de coluna e registra evento |
| PUT `/api/cards/{id}` | valor e resumo |
| POST/DELETE `/api/cards/{id}/tags/{tagId}` | aplica ou remove tag |
| PUT `/api/cards/{id}/campos` | grava campos chave-valor |
| GET `/api/tags` | lista de tags |
| GET `/api/conversas/{id}/timeline` | mensagens e eventos em ordem |
| POST `/api/conversas/{id}/mensagens` | resposta da equipe (pausa a IA) |
| PUT `/api/conversas/{id}/aceitar`, `/retomar-ia` | handoff |
