# Agente de atendimento (WhatsApp + CRM)

Atendimento 24 h no WhatsApp da loja. A agente conversa com o cliente, entende o defeito do aparelho, agenda o diagnóstico gratuito, oferece produtos do catálogo e faz os follow-ups. Specs em `specs/001` a `005`.

## 1. Princípios

1. **O roteiro é código, e a IA só redige.** Uma máquina de estados em Java (`Roteiro`) decide o próximo passo. O modelo de linguagem só entende a mensagem e ajusta o tom da resposta.
2. **Nada é inventado.** Os dados vêm sempre da loja:
   - horário, de `AgendaService`;
   - produto e preço, de `EstoqueService`;
   - garantia, de `GarantiaService`;
   - explicação técnica, da base técnica;
   - endereço e fotos, do cadastro.

   Se a redação do modelo mudar um número ou um link, vale o texto padrão.
3. **A IA nunca pausa.** Quando um caso precisa de gente, a agente **avisa a equipe** e continua atendendo. Ela só para de responder numa conversa se alguém da equipe **assumir** essa conversa no painel. Para ela voltar, use "Retomar IA".
4. **Preço de conserto só depois da avaliação.** Por padrão, ela oferece o diagnóstico gratuito em vez de passar valor. O orçamento direto pela tabela (`orcamento_direto`) só deve ser ligado com a tabela de preços preenchida **por modelo**.

## 2. Como funciona

1. **Entrada:**
   - A Evolution chama `POST /api/whatsapp/evolution?token=…`; o token é conferido em tempo constante.
   - A Meta chama `POST /api/whatsapp/webhook`, com assinatura HMAC-SHA256 conferida. Sem o segredo, o webhook recusa tudo.
2. **Registro:** `WebhookService` grava a `mensagem`, de forma idempotente pelo id externo, na `conversa` e no `card` do funil, e publica `MensagemRecebida`.
3. **Debounce e trava:** `AgenteService` espera o cliente parar de escrever (5 s) e pega uma execução por conversa, para não haver duas respostas ao mesmo tempo.
4. **Entender:** `Llm.extrair` devolve a intenção (defeito, produto, agendamento, garantia, preço…) e os campos (aparelho, modelo, defeito, nome).
5. **Decidir:** o `Roteiro` escolhe o passo e chama as ferramentas reais em `FerramentasLoja`.
6. **Redigir:** `Llm.redigir` ajusta o tom dos balões. Eles saem pelo `EnviadorWhatsApp` (Evolution, Meta ou simulado), com uma pausa entre eles.
7. **Registrar:** cada execução grava um `agente_run` com a entrada, o que entendeu, as ações, os balões, os tokens, o custo, o tempo e o erro. É o "replay" na tela Automações.
8. **Painel:** o evento chega por SSE e o chat e o Kanban se atualizam sozinhos.

## 3. Roteiro do atendimento técnico

```
abordagem → eco do problema + escolha da loja → triagem → urgência + oferta do diagnóstico gratuito
→ nome → 2 horários reais → agenda (agendamento + rascunho de OS + card em "Agendado")
→ prova social → endereço, mapa e fachada
```

O preço só aparece depois que o cliente aceita o diagnóstico, e só se o orçamento direto estiver ligado e houver linha na tabela para aquele serviço e modelo.

## 4. Venda de produtos

1. **Busca.** Cada palavra é comparada com os nomes dos produtos, ignorando acentos.
   - **Modelo:** se o cliente cita um modelo ("iPhone 15 Pro Max", "A16"), o produto precisa ter **o modelo inteiro** no nome. A capinha do iPhone 14 não aparece para quem pediu a do 14 Pro Max.
   - **Genérico:** se nenhum produto tem o modelo no nome, vale o produto genérico do cadastro ("PELÍCULA 3D VIDRO"), mas nunca o de outro modelo.
   - **Sinônimos:**
     - carregador = fonte
     - caixinha = caixa de som
     - capa = capinha
     - micro USB = V8
     - lightning = iPhone
     - relógio = smartwatch
   - **"Sem fio"** vira bluetooth e tira os produtos "com fio".
2. **Estoque:**

   | Situação do produto | O que a agente faz |
   |---|---|
   | Estoque maior que 0 | "Temos sim!", com preço |
   | Sem estoque controlado (sem linha) | "Temos no nosso catálogo", com preço, e avisa que a loja confirma a disponibilidade |
   | Estoque 0 cadastrado | Não oferece. Diz que não tem confirmado e oferece outra opção |
   | Preço zerado | Mostra o produto sem valor: "a equipe te confirma" |

3. **Reserva.** Se o cliente quer o produto, a agente avisa a equipe para separar e retirar na loja. Ela não baixa estoque: quem baixa é a venda no balcão.

## 5. Quando a agente avisa a equipe

A conversa fica marcada como "aguardando equipe" e o motivo aparece no histórico. A agente segue respondendo.

- Cliente irritado, assunto jurídico ou reclamação formal
- Pedido de desconto ou assunto de pagamento
- Pergunta de garantia, ou garantia localizada para a equipe acompanhar
- Aparelho que já está na loja
- Pedido de remarcar ou cancelar sem horário livre, ou sem vagas para agendar
- Loja sem unidade ativa
- A própria agente não consegue avançar na conversa (duas falhas seguidas)
- Áudio sem transcrição configurada

## 6. Modos (tela Automações)

| Modo | Comportamento |
|---|---|
| Desligada | Não responde nada |
| Sombra | Escreve rascunhos e a equipe aprova com um clique. As ações internas (agendar, mover card) acontecem; só as mensagens ficam retidas |
| Piloto | Responde sozinha fora do horário comercial (ou sempre, se desmarcado). No horário comercial, deixa rascunho |
| Automático | Responde sempre; a equipe entra junto quando quiser |

Outras opções: nome da agente, avisar que é assistente virtual e orçamento direto.

## 7. Follow-ups (mensagens programadas)

O `FollowupRunner` roda a cada 30 s sobre a fila `followup_job`. Ele só envia com a agente ligada e fora do modo sombra (menos os disparos e avisos de OS, que têm regras próprias). Tudo aparece na tela **Central**, onde dá para cancelar.

| Tipo | Quando |
|---|---|
| `REENGAJAMENTO_1` a `_5` | O cliente parou de responder no meio do atendimento |
| `LEMBRETE_VESPERA`, `_MANHA`, `_1H`, `_10MIN` | Antes do diagnóstico agendado |
| `NO_SHOW_15MIN`, `NO_SHOW_1DIA` | O cliente faltou ao agendamento |
| `POS_VENDA` | 3 dias depois da entrega (pede avaliação no Google) |
| `ORCAMENTO_ENVIADO`, `OS_PRONTA` | Avisos do ciclo da OS, com o link do cliente |
| `ESQUECIDO_3D`, `_7D`, `_30D` | Aparelho pronto e não retirado |
| `DISPARO` | Mensagens das campanhas (respeitam horário, ritmo e limite diário) |

Regra de LGPD: mensagem comercial (reengajamento, pós-venda, disparo) só vai para quem tem consentimento. Quando o cliente responde SAIR ou PARAR, perde o consentimento e os envios pendentes são cancelados.

## 8. Custos

Cada execução grava os tokens e o custo estimado em `agente_run`, e a tela Automações soma por período. Com o modelo padrão (Haiku), uma conversa de atendimento custa poucos centavos. Sem chave de IA, a agente funciona com o **modelo simulado** (palavras-chave e textos padrão), sem custo.

## 9. Variáveis

Ver [OPERACAO.md](OPERACAO.md#3-variáveis-de-ambiente): WhatsApp (`EVOLUTION_*` / `WHATSAPP_*`), IA (`AGENTE_PROVEDOR`, `ANTHROPIC_API_KEY`, `GEMINI_API_KEY`), transcrição, link de avaliação e follow-ups.

## 10. Antes de ligar no modo automático

1. Cadastre lojas, horários e vagas, base técnica, mídias (fachada, mapa, avaliações) e produtos, em Configurações e Produtos.
2. Conecte o WhatsApp por QR code em Integrações e cadastre o webhook da Evolution.
3. Defina o nome da agente e se ela avisa que é assistente virtual.
4. Coloque a chave da IA e rode alguns dias em **sombra**, depois em **piloto**, depois em **automático**.
5. Acompanhe a tela Automações (histórico e custo) e a Central (fila de mensagens) na primeira semana.

## 11. Limites conhecidos

- A transcrição de áudio e a leitura de imagem dependem de chave própria e não foram exercitadas em produção.
- O modo piloto depende da hora: só a lógica do roteiro tem teste, sem teste de integração por horário.
- A busca de produtos roda em memória: ótima até alguns milhares de itens (ver [ARQUITETURA.md](ARQUITETURA.md#9-escalabilidade-e-limites-conhecidos)).
- Os sinônimos cobrem os casos comuns da loja. Novos termos entram em `EstoqueService.SINONIMOS`.
