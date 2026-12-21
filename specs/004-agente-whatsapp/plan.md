# Implementation Plan: Agente de atendimento no WhatsApp

**Branch**: `feat/v1` | **Date**: 2026-12-21 | **Spec**: [spec.md](spec.md)

## Summary

Pacotes `whatsapp` (webhook, envio) e `agente` (roteiro, modelo de IA, ferramentas, execuções, modo sombra) na API; telas
de configuração, replay e indicadores no painel.

## Constitution Check

| Princípio | Conformidade |
|---|---|
| II Tools decidem | Roteiro é máquina de estados em Java; o modelo só extrai dados e redige texto; horário/preço/estoque só por ferramentas |
| III Idempotência | `wamid` único; lock por conversa; debounce |
| IV Flyway | V8 (config e execuções), V9 (rascunho de mensagem), V10 (estoque) |
| V Segurança | Assinatura HMAC do webhook; segredos em env; sem conteúdo de conversa em log |
| VI Testes | Teste do webhook, do roteiro por passo e bateria de ~30 conversas |
| VII Sombra | Modo configurável; sombra por padrão |

## Decisões

- **Modelo de IA em duas chamadas por turno**: (1) *extrair*: do texto do cliente saem intenção e campos (JSON); (2) o roteiro
  decide o próximo passo e executa as ferramentas; (3) *redigir*: o modelo escreve os balões com os fatos reais. Interface
  `Llm` com `LlmClaude` (HTTP Messages API, chave em env) e `LlmSimulado` (palavras-chave + frases padrão) para testes e uso sem chave.
- **Debounce** por conversa com `ScheduledExecutorService` (padrão 5 s, 0 nos testes = execução imediata); **lock** por
  conversa com `ReentrantLock` em mapa; reentrada é descartada se já há execução rodando e roda depois (flag "pendente").
- **Estado do roteiro** em `conversa.estado_ia` (JSON).
- **Envio**: interface `EnviadorWhatsApp` com `MetaEnviador` (RestClient, token em env) e `EnviadorSimulado` (padrão sem token).
- **Áudio/imagem**: interface `ProcessadorDeMidia` (baixa da Meta, transcreve por API compatível com OpenAI, descreve imagem via
  Claude); sem credenciais devolve "ininteligível" e passa para a equipe.
- **Modo sombra**: `mensagem.status` (`RASCUNHO`, `ENVIADA`, `DESCARTADA`); aprovar envia.
- **Execução** (`agente_run`): um registro por turno com prompts, JSON extraído, ferramentas, resposta, tokens, custo estimado, latência e erro.
- Refatoração leve: corpo do agendamento e da consulta de preço movidos para serviços (`AgendamentoService`, `PrecoService`)
  chamados pelos controllers e pelas ferramentas.

## Estrutura

```text
api/.../whatsapp/  WebhookController, WebhookService, EnviadorWhatsApp, MetaEnviador, EnviadorSimulado
api/.../agente/    Roteiro, EstadoRoteiro, Ferramentas, Llm, LlmClaude, LlmSimulado, AgenteService, ConfigAgente,
                   AgenteRun, AgenteController (config, replay, métricas, aprovar rascunho), ProcessadorDeMidia
site/              abas Atendimento (config + replay + indicadores) e aprovação de rascunhos
```

## Fases e tarefas

- [x] E4 Webhook assinado + envio + janela de 24 h + testes
- [ ] E5 Orquestrador: debounce, lock, roteiro, Llm, execuções
- [ ] E6 Ferramentas (vagas, agendar, orçar, KB, mídia, local, handoff, não qualificado, temperatura, card)
- [ ] E7 Guardrails e handoff (dois erros, irritado, desconto, pagamento, fora de assunto, fora do horário)
- [ ] E8 Áudio, imagem e mensagem citada
- [ ] E9 Replay e indicadores (API + painel)
- [ ] E10 Modo sombra, configuração e bateria de ~30 conversas
