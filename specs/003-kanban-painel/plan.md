# Implementation Plan: Kanban de atendimentos no painel

**Branch**: `feat/v1` | **Date**: 2026-12-21 | **Spec**: [spec.md](spec.md)

## Summary

Nova aba "Atendimentos" no painel (Next 15 + Tailwind 4), usando a API da E2. Segue o padrão do site:
interface `Dados` com implementação real (`real.ts`) e de demonstração (`demo.ts`).

## Technical Context

Next 15, React 19, Tailwind 4. Sem biblioteca nova. Verificação: `tsc --noEmit`, `next build` e teste Playwright no modo demonstração.

## Constitution Check

| Princípio | Conformidade |
|---|---|
| I PT-BR | Toda a interface em português |
| V Segurança | Aba só para DONO e ATENDENTE; API já exige o perfil; nada de conteúdo de conversa em log |
| VI Testes | Teste e2e do fluxo no modo demonstração |
| VII Humano primeiro | "Aceitar e responder" pausa a IA e aparece na tela |

## Decisões

- **Sem arrastar e soltar**: mover por lista (funciona no celular); shortcut: DnD quando houver demanda.
- **Atualização por polling de 15 s** (`setInterval` na aba aberta); SSE chega com a E4.
- **Painel lateral da conversa** sobre o quadro (tela cheia no celular).
- **Busca** feita no navegador sobre o quadro carregado.
- **Demonstração**: seed fictício em `demo.ts` com funil, tags e 5 conversas.

## Estrutura

```text
site/src/lib/tipos.ts        tipos do quadro, card, linha do tempo
site/src/lib/dados.ts        métodos novos na interface Dados
site/src/lib/real.ts         chamadas à API da E2
site/src/lib/demo.ts         implementação em memória
site/src/components/painel/Atendimentos.tsx   quadro + painel da conversa
site/src/app/painel/page.tsx                  aba "Atendimentos" (DONO, ATENDENTE)
site/e2e/atendimentos.spec.ts                 fluxo no modo demonstração
```
