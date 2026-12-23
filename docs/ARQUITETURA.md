# Arquitetura

## 1. Visão geral

```
                    ┌──────────────────────── Navegador ────────────────────────┐
                    │  Site público (/)  ·  Painel (/painel)  ·  Links do cliente│
                    │  /consulta  /os/{código}  /proposta/{código}  /recibo/{código}
                    └───────────────┬───────────────────────────────────────────┘
                                    │ fetch /api/** (cookie HttpOnly la_sessao)
                    ┌───────────────▼───────────────┐
                    │ Next.js 15 (site/)             │  rota app/api/[...path]: proxy para a API
                    │ camada de dados trocável:      │  (o mesmo domínio evita CORS e cookie de terceiros)
                    │ lib/dados.ts → real.ts | demo.ts│
                    └───────────────┬───────────────┘
                                    │ HTTP
┌──────────────┐  webhook  ┌────────▼──────────────────────────────┐   ┌────────────────────┐
│ WhatsApp     ├──────────►│ Spring Boot 3.5 (api/)                 ├──►│ PostgreSQL 16       │
│ Evolution/Meta│◄─────────┤ REST · Security · JPA · @Scheduled     │   │ schema via Flyway   │
└──────────────┘  envio    │ Agente (Roteiro + LLM) · Follow-ups    │   │ (V1–V23)            │
                           └────────┬──────────────────────────────┘   └────────────────────┘
                                    │ HTTPS (opcional)
                         Claude / Gemini · transcrição de áudio · provedor de pagamento/NFS-e
```

- **Monólito modular.** Uma API só, organizada em pacotes por domínio. Para uma loja com até dezenas de usuários, isso é mais simples de operar, testar e implantar do que microserviços.
- **O front não guarda regra de negócio.** Toda regra (garantia, estoque, permissões, LGPD) é aplicada na API. O painel só mostra e envia.
- **Modo demonstração.** `site/src/lib/dados.ts` escolhe a implementação pela variável `NEXT_PUBLIC_API_URL`: `real.ts` chama a API e `demo.ts` usa dados em memória. As duas seguem a mesma interface `Dados`, então toda tela funciona nos dois modos.

## 2. Pilha

| Camada | Tecnologia | Por quê |
|---|---|---|
| API | Java 21, Spring Boot 3.5 (Web, Data JPA, Validation, Security, Actuator) | Tipagem forte, ecossistema maduro e testes de integração com MockMvc |
| Banco | PostgreSQL 16; H2 nos testes | Relacional, transações e travas (`PESSIMISTIC_WRITE` no estoque) |
| Migração | Flyway (`api/src/main/resources/db/migration`) | O schema é versionado; o Hibernate não altera tabela (`ddl-auto: none`) |
| Front | Next.js 15 (App Router), React 19, Tailwind 4, lucide-react, dnd-kit (Kanban), GSAP (hero) | SSR do site público e SPA do painel no mesmo projeto |
| E2E | Playwright | Desktop (1440 px) e celular (390 px) |
| IA | Claude (padrão) ou Gemini; modelo simulado sem chave | Ver [AGENTE.md](AGENTE.md) |
| WhatsApp | Evolution API (QR code) ou Meta Cloud API | Escolhido pela variável; sem nenhuma, o envio é simulado |

## 3. Módulos da API

Pacote base: `br.com.marcoslab.lojasandrade`. Cada pacote tem a entidade, o repositório, o controller e o serviço. Nos módulos pequenos, entidade e repositório ficam aninhados no controller.

| Pacote | Responsabilidade |
|---|---|
| `config` | Segurança (`SegurancaConfig`), sessão opaca com cookie, limite de login por IP, limite de tamanho do corpo, tokens seguros |
| `loja` | Dados da empresa, unidades (lojas), `/api/saude` |
| `cliente` | Clientes e fornecedores (cadastro completo), aparelhos, contratos |
| `produto` | Produtos, categorias (definem a garantia), estoque por unidade (`EstoqueService`), catálogo público |
| `servico` | Serviços de mão de obra (preço, prazo, garantia) |
| `venda` | Venda no balcão (`VendaController`), propostas comerciais com link público |
| `ordem` | Ordem de serviço: ciclo completo, opções de orçamento, fotos, link público, entrega, recibo, notas, indicadores |
| `garantia` | Cálculo e status de garantia, consulta pública |
| `lembrete` | Lembretes de garantia a vencer |
| `financeiro` | Lançamentos, contas a pagar e a receber, resumo (faturamento, lucro bruto) |
| `pagamento` | Interfaces de link de pagamento e NFS-e, com implementações simuladas |
| `crm` | Conversas, mensagens, funis, colunas, cards, tags, eventos em tempo real (SSE) |
| `whatsapp` | Webhooks (Meta e Evolution), envio (`EnviadorWhatsApp`: Meta, Evolution ou simulado), conexão por QR |
| `agente` | Agente de IA: `AgenteService`, `Roteiro` (máquina de estados), `Llm*`, `FerramentasLoja`, histórico das execuções |
| `followup` | Fila de mensagens programadas (`FollowupJob`) e executor (`FollowupRunner`) |
| `campanha` | Disparos em massa com agendamento, ritmo, limite diário e descadastro (SAIR) |
| `agenda` | Vagas, regras de horário, bloqueios e agendamentos de diagnóstico |
| `preco` | Tabela de preços por serviço e modelo, usada no orçamento direto da agente |
| `conteudo` | Base técnica (artigos) e mídias (fachada, mapa, prova social) |
| `equipe` | Usuários e papéis, troca de senha, chat interno |
| `tarefa`, `meta`, `ui` | Tarefas, metas do mês, preferências do menu e estado da interface |

## 4. Modelo de dados

São 23 migrações (`V1` a `V23`). As tabelas principais, por área:

| Área | Tabelas |
|---|---|
| Cadastro | `loja`, `unidade`, `cliente` (campo `tipo`: CLIENTE, FORNECEDOR ou AMBOS), `aparelho`, `categoria`, `produto`, `estoque_unidade`, `servico`, `usuario`, `sessao` |
| Venda e garantia | `venda`, `item_venda` (guarda `custo_unit` do momento da venda), `garantia`, `lembrete_enviado`, `proposta`, `proposta_item`, `contrato` |
| Assistência | `ordem_servico`, `item_ordem`, `opcao_orcamento`, `item_opcao`, `foto_ordem`, `evento_ordem` (linha do tempo), `link_pagamento`, `nota_servico` |
| Financeiro | `lancamento` (origem VENDA, ORDEM ou MANUAL; pago e vencimento), `meta` |
| CRM e agente | `conversa`, `mensagem`, `funil`, `coluna`, `card`, `card_tag`, `tag`, `campo_card`, `config_agente`, `agente_run`, `followup_job`, `modelo_whatsapp`, `campanha` |
| Agenda e conteúdo | `regra_vaga`, `bloqueio_data`, `agendamento`, `preco_servico`, `artigo_tecnico`, `midia` |
| Interno | `tarefa`, `mensagem_equipe`, `menu_config`, `ui_estado` |

Invariantes que o banco garante:
- O estoque nunca fica negativo (`CHECK quantidade >= 0`). A baixa trava a linha antes de abater.
- Preços nunca são negativos. O prazo de garantia é maior ou igual a zero.
- Códigos públicos (OS, proposta, recibo) são `UNIQUE` e aleatórios.

**Produto sem linha em `estoque_unidade`** quer dizer "a loja não controla a quantidade". A agente oferece esse produto sem afirmar que tem, e a venda não baixa estoque. Ver a decisão 6.8.

## 5. Fluxos principais

### 5.1 Mensagem do WhatsApp até a resposta da agente

1. A Evolution chama `POST /api/whatsapp/evolution?token=…` (ou a Meta chama `/api/whatsapp/webhook`, com assinatura HMAC conferida).
2. `WebhookService` grava a `mensagem`. A gravação é idempotente pelo id externo, então a mesma mensagem não entra duas vezes. Em seguida, cria ou atualiza a `conversa` e o `card` do funil e publica `MensagemRecebida`.
3. `AgenteService` espera o cliente parar de escrever (debounce de 5 s) e trava uma execução por conversa.
4. `Llm.extrair` entende a mensagem: intenção e campos. O `Roteiro` decide o próximo passo e consulta `FerramentasLoja` (agenda, estoque, garantias, base técnica). `Llm.redigir` só ajusta o tom. Se o texto mudar um número ou um link, vale o texto padrão.
5. Os balões saem pelo `EnviadorWhatsApp` com uma pausa entre eles. Cada execução grava um `agente_run` com o que entendeu, as ações, os tokens, o custo e o tempo.
6. O painel recebe o evento por SSE (`/api/stream`) e atualiza o chat e o Kanban sem recarregar.

### 5.2 Ordem de serviço

```
RECEBIDO → ORCAMENTO → AGUARDANDO_APROVACAO → APROVADO → EM_CONSERTO → PRONTO → ENTREGUE
                                  └────────→ RECUSADO
```

1. Ao abrir a OS, o atendente registra o aparelho, o defeito e as fotos de entrada.
2. O técnico monta as **opções de orçamento** (ex.: tela original × compatível). Cada opção tem peças do estoque, serviços, prazo e garantia.
3. **Enviar para aprovação** gera um link `/os/{código}` sem senha e manda pelo WhatsApp. No link, o cliente escolhe uma opção e aprova ou recusa.
4. **Entregar** registra a forma de pagamento e cumpre quatro passos: baixa as peças da opção aprovada do estoque, lança a entrada no financeiro, gera a garantia e emite o recibo `/recibo/{código}`. Se faltar peça, a entrega é concluída mesmo assim e avisa a falta, porque uma falha aqui não pode desfazer a entrega.
5. Se a OS fica pronta e ninguém busca o aparelho, saem avisos de **aparelho esquecido** aos 3, 7 e 30 dias. Entregar a OS cancela os avisos pendentes.

### 5.3 Venda no balcão

`POST /api/vendas` grava a venda, baixa o estoque (com trava), guarda o custo de cada item, gera a garantia pela categoria e lança a entrada no financeiro, tudo numa única transação. Se o produto tem garantia, a venda exige cliente.

### 5.4 Disparos (campanhas)

O destinatário precisa ter **consentimento**; sem ele, não recebe. A fila só envia de segunda a sábado, das 8h às 18h, com 90 a 180 s entre uma mensagem e outra e no máximo 200 por dia. Toda mensagem leva o rodapé "Responda SAIR para não receber mais". Quando o cliente responde SAIR ou PARAR, perde o consentimento na hora e os envios pendentes para ele são cancelados.

## 6. Decisões de arquitetura

1. **Uma instalação por cliente, em vez de multiempresa.** Por enquanto, cada loja recebe a própria API e o próprio banco. Isso isola os dados por construção e evita filtrar por `empresa_id` em cada consulta. A multiempresa só entra depois de validar a venda com a Lojas Andrade.
2. **Sessão opaca em vez de JWT.** O cookie `la_sessao` é HttpOnly, SameSite e dura 7 dias. O banco guarda só o hash SHA-256 do token. Trocar a senha ou sair revoga a sessão na hora; com JWT isso exigiria uma lista de bloqueio.
3. **O roteiro é código, e a IA só redige.** Quem decide o próximo passo é uma máquina de estados em Java, testável e previsível. O LLM extrai intenção e campos e ajusta o tom, mas nunca decide preço, horário ou estoque. Isso evita respostas inventadas e mantém o custo baixo.
4. **A IA nunca pausa.** A pedido da loja, a agente segue respondendo mesmo quando passa um caso para a equipe; a equipe entra junto na conversa. Ela só fica de fora quando alguém da equipe assume a conversa no painel.
5. **A garantia pertence à categoria.** Mudar o prazo da categoria vale só para o que for vendido depois. O ajuste numa venda específica não muda o padrão.
6. **Provedores atrás de interface.** Link de pagamento, NFS-e e WhatsApp são interfaces com uma implementação simulada. Sem credenciais, nada real acontece, e trocar de provedor é escrever um `@Component` novo.
7. **O front faz proxy da API.** `app/api/[...path]` encaminha as chamadas para a API e rejeita `..` no caminho. Assim o cookie é do mesmo domínio e o CORS fica restrito.
8. **Estoque "a confirmar".** O estoque do sistema de caixa antigo não é confiável: tem negativos e lançamentos de teste. Os produtos importados sem quantidade confiável ficam sem linha de estoque. A agente oferece esses produtos com preço e diz que a loja confirma a disponibilidade; não promete o que talvez não tenha nem nega o que tem.
9. **Orçamento de conserto pelo chat vem desligado.** A estratégia da loja é oferecer o diagnóstico gratuito. O orçamento direto (`orcamento_direto`) só deve ser ligado com a tabela de preços preenchida **por modelo**.

## 7. Segurança

| Controle | Onde |
|---|---|
| Autenticação | Sessão opaca, cookie HttpOnly. A senha do dono vem de `PAINEL_SENHA` (`{bcrypt}` em produção); a API não sobe sem ela. Os funcionários usam BCrypt no banco |
| Autorização | Papéis `DONO`, `ATENDENTE` e `TECNICO` em `SegurancaConfig` (por rota e método). O menu esconde o que o papel não acessa, mas quem bloqueia de verdade é a API |
| Força bruta | `LimiteDeLogin`: depois de 10 senhas erradas do mesmo IP em 15 min, esse IP fica bloqueado (429) por 15 min, mesmo se acertar a senha. A consulta pública de garantia aceita 20 tentativas por IP a cada 15 min |
| Entrada | Bean Validation em todos os DTOs. `LimiteDeCorpo` aceita até 1 MB por requisição (6 MB para fotos da OS) |
| Webhooks | Meta: HMAC-SHA256 com `WHATSAPP_APP_SECRET`; sem o segredo, recusa tudo. Evolution: token na URL, comparado em tempo constante |
| Links públicos | Código aleatório de 128 bits (`SecureRandom`). Mostram só o necessário: nada de telefone completo nem de dados de outros clientes |
| Erros | Sem stack trace nem mensagem interna na resposta (`include-stacktrace: never`). O padrão é `ProblemDetail` |
| Dados sensíveis | O custo do produto não sai no catálogo público (`ProdutoDto.vitrine()`). O conteúdo das conversas não vai para o log |
| Segredos | Ficam em variáveis de ambiente ou em arquivos `*.local` (no `.gitignore`), nunca no repositório |

## 8. LGPD

- **Consentimento explícito para marketing.** O cliente cadastrado ou importado entra com `consentimento = false` e não recebe disparo nem follow-up comercial até aceitar.
- **Descadastro em uma palavra.** Quando o cliente responde SAIR ou PARAR, perde o consentimento na hora.
- **Mínimo necessário.** Na importação do sistema antigo, CPF, e-mail e inscrição estadual foram descartados de propósito.
- **Planilhas e backups com dados pessoais nunca vão para o Git.**
- Termos e privacidade em `/termos` e `/privacidade`.

## 9. Escalabilidade e limites conhecidos

- O limite de tentativas da consulta pública fica **em memória**. Com mais de uma instância da API, precisa ir para o banco ou para o Redis.
- O SSE (`StreamService`) mantém as conexões em memória. Com várias instâncias, cada uma só avisa os próprios clientes. Para escalar, entra um pub/sub (Redis ou Postgres `LISTEN/NOTIFY`).
- A busca de produtos da agente roda em memória sobre todos os produtos ativos. Funciona bem até alguns milhares de itens; acima disso, compensa índice `pg_trgm` ou busca de texto completo.
- O `FollowupRunner` roda a cada 30 s numa instância só. Com várias instâncias, precisaria de trava distribuída (ex.: ShedLock).
