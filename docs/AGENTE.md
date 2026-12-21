# Agente de atendimento (WhatsApp + CRM)

Atendimento 24 h no WhatsApp da loja, com Kanban de conversas, agendamento de diagnóstico e follow-up. Specs em `specs/001` a `005`.

## Como funciona

1. A Meta chama `POST /api/whatsapp/webhook` (assinatura HMAC-SHA256 conferida; sem segredo, recusa tudo). Cada mensagem vira uma linha de
   `mensagem` (idempotente por `wamid`) numa `conversa` + `card` do funil.
2. `AgenteService` espera o cliente parar de escrever (debounce), pega uma execução por conversa (trava) e:
   - entende a mensagem (`Llm.extrair`: intenção e campos),
   - o `Roteiro` (máquina de estados em Java) decide o próximo passo e chama as ferramentas reais,
   - o modelo só reescreve o tom dos balões (`Llm.redigir`); se mudar algum número ou link, vale o texto padrão.
3. Nada é inventado: horário vem de `AgendaService`, preço de `PrecoService`, estoque de `EstoqueService`, endereço e mídias do cadastro.
4. Cada execução grava um `agente_run` (entrada, o que entendeu, ações, balões, tokens, custo, tempo, erro): é o replay.
5. `FollowupRunner` (a cada 30 s) cuida de lembretes, reengajamento, falta e pós-venda.

Roteiro: abordagem → eco + loja → triagem → urgência + pergunta do diagnóstico gratuito (preço só depois do "sim") → nome → 2 horários reais →
agenda (agendamento + rascunho de OS + card em "Agendado" + campos + resumo) → prova social → endereço, mapa e fachada → equipe.
Passa para a equipe (IA pausa, tag "IA Pausada"): cliente irritado, jurídico, desconto, pagamento, aparelho já na loja, sem vaga, ininteligível,
produto sem estoque confirmado, e duas falhas seguidas da própria agente.

## Modos (Agente de IA no painel)

| Modo | Comportamento |
|---|---|
| Desligada (padrão) | Não responde nada |
| Sombra | Escreve rascunhos; a equipe aprova com um clique. Ações internas (agendar, mover card) acontecem; só as mensagens ficam retidas |
| Piloto | Responde sozinha só fora do horário (ou sempre, se desmarcado); em horário comercial deixa rascunho |
| Automático | Responde sempre; a equipe pode assumir a qualquer momento |

Follow-ups só rodam com a agente ligada e fora do modo sombra.

## Variáveis de ambiente

| Variável | Para quê | Sem ela |
|---|---|---|
| `WHATSAPP_APP_SECRET` | Conferir a assinatura do webhook | Webhook recusa tudo (503) |
| `WHATSAPP_VERIFY_TOKEN` | Cadastro do webhook na Meta | Verificação falha (403) |
| `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID` | Enviar pela Cloud API | Envio simulado (só registrado) |
| `WHATSAPP_API_BASE` | Versão da Graph API | `https://graph.facebook.com/v21.0` |
| `ANTHROPIC_API_KEY` | IA (Claude) | Modelo simulado (palavras-chave e textos padrão) |
| `AGENTE_MODELO` | Modelo do Claude | `claude-haiku-5-5` |
| `AGENTE_PROVEDOR` | `claude` ou `gemini` | `claude` |
| `GEMINI_API_KEY`, `AGENTE_GEMINI_MODELO` | IA (Gemini), só com `AGENTE_PROVEDOR=gemini`. Plano pago em produção: a camada gratuita pode usar o conteúdo para treino | Modelo simulado; modelo `gemini-3.5-flash-lite` |
| `AGENTE_DEBOUNCE_MS`, `AGENTE_ATRASO_BALAO_MS` | Espera antes de responder e pausa entre balões | 5000 e 900 |
| `AGENTE_TRANSCRICAO_API_KEY`, `AGENTE_TRANSCRICAO_URL`, `AGENTE_TRANSCRICAO_MODELO` | Transcrever áudio (API compatível com a da OpenAI) | Áudio vai para a equipe |
| `AGENTE_LINK_AVALIACAO` | Link do Google para o pós-venda | Pós-venda falha com aviso |
| `FOLLOWUP_CRON`, `FOLLOWUP_POS_VENDA_DIAS` | Frequência do executor e dias até o pós-venda | 30 s e 3 dias |

## Antes de ligar de verdade (depende do Lucas e da Meta)

1. Cadastrar as 2 lojas, horários e vagas, tabela de preços, base técnica, fotos (fachada, avaliações) e estoque (abas Cadastros).
2. Conta WhatsApp Business (Cloud API) + token + webhook apontando para `/api/whatsapp/webhook`.
3. Criar e aprovar na Meta os 5 modelos (aba Agente de IA) e gravar o nome de cada um.
4. Escolher o nome da agente e decidir se ela avisa que é assistente virtual.
5. Colocar `ANTHROPIC_API_KEY` e rodar uma semana em **modo sombra**; depois piloto; depois automático.

## O que NÃO foi verificado

- `LlmClaude` (Messages API) e a transcrição/visão de mídia **nunca rodaram contra a API real** (sem chave). Só o modelo simulado foi testado.
- `MetaEnviador` e a baixada de mídia da Meta também não foram exercitados de verdade.
- Os testes usam H2 em modo PostgreSQL; as migrations V1 a V10 e a trava de vaga (`PESSIMISTIC_WRITE`) não foram rodadas num Postgres real.
- Concorrência real (duas requisições simultâneas pela mesma vaga ou mesmo `wamid`) só foi testada em sequência; a corrida do `wamid` é tratada com `DataIntegrityViolation`.
- Modo piloto não tem teste de integração (depende da hora); só a lógica do roteiro é coberta.
- O SDK Java da Anthropic não pôde ser baixado (erro de certificado no Maven Central); a chamada usa o `HttpClient` do JDK.

## Limitações conhecidas

- Fase 4 (compras, caixa, cobranças Pix, relatórios, margem, DRE) não foi feita.
- Reserva de produto: a agente mostra o item com estoque e passa para a equipe fechar; não baixa o estoque.
- Reengajamento sem mídia/humor (precisa de arte do Lucas).
- A OS "completa" (fase 3) além do rascunho e do ciclo de status não foi feita; a "origem do lead" fica guardada na conversa mas não aparece no card.
- Quadro: uma consulta por card (aceitável no porte da loja); ver `specs/002-conversa-kanban/plan.md`.
- Mover card é por lista (sem arrastar); atualização por consulta a cada 15 s (sem tempo real).
- Testes e2e antigos (`painel.spec.ts`, `publico.spec.ts`) ainda têm falhas por redesigns anteriores; os de Atendimentos e Agente passam.

## Testes

```
cd api  && mvn test              # 137 testes (inclui bateria do roteiro e integração do agente e dos follow-ups)
cd site && npx playwright test e2e/atendimentos.spec.ts e2e/agente.spec.ts
```
