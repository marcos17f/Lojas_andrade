# API REST

Base: `/api`. O corpo das requisições e das respostas é JSON (UTF-8), com datas em ISO-8601 no fuso `America/Sao_Paulo`.

## Convenções

- **Autenticação:** `POST /api/auth/login` com `{ "usuario", "senha" }` devolve o cookie `la_sessao` (HttpOnly, SameSite=Lax, 7 dias). As outras rotas exigem esse cookie, menos as públicas.
- **Papéis:** `DONO` (acesso total), `ATENDENTE` (atendimento e comercial) e `TECNICO` (assistência). Nas tabelas abaixo, a coluna **Papel** mostra quem acessa. "Logado" quer dizer qualquer papel.
- **Erros:** seguem o padrão `ProblemDetail` (RFC 9457).

  | Código | Quando |
  |---|---|
  | 400 | Validação. `errors` traz a mensagem por campo |
  | 401 | Sem sessão |
  | 403 | Papel sem permissão |
  | 404 | Não encontrado |
  | 409 | Conflito de regra (ex.: estoque insuficiente) |
  | 413 | Corpo grande demais |
  | 429 | Limite de tentativas |

- **Tamanho:** até 1 MB por requisição; o upload de foto da OS aceita até 6 MB.
- **Tempo real:** `GET /api/stream` (Server-Sent Events) avisa o painel quando chega mensagem ou o funil muda.

## Públicas (sem login)

| Método | Rota | Para quê |
|---|---|---|
| GET | `/api/saude` | Health check (usado pelo Render) |
| GET | `/api/publico/loja` | Nome, contato e endereço para o site |
| GET | `/api/publico/categorias` | Categorias do catálogo |
| GET | `/api/publico/catalogo` | Produtos publicados, **sem o custo** |
| POST | `/api/publico/garantia` | Consulta de garantia com código e 4 últimos dígitos do telefone (20 tentativas por IP a cada 15 min) |
| GET | `/api/publico/os/{codigo}` | Link do cliente: opções do orçamento, situação e linha do tempo da OS |
| POST | `/api/publico/os/{codigo}/decisao` | Cliente aprova uma opção ou recusa |
| GET | `/api/publico/os/{codigo}/fotos/{fotoId}` | Foto da OS liberada para o cliente |
| GET | `/api/publico/recibo/{codigo}` | Recibo da OS ou da venda |
| GET | `/api/publico/proposta/{codigo}` | Proposta comercial; marca como visualizada |
| POST | `/api/publico/proposta/{codigo}/decisao` | Cliente aceita ou recusa a proposta |
| POST | `/api/auth/login`, `/api/auth/logout` | Entrar e sair |
| GET/POST | `/api/whatsapp/webhook` | Webhook da Meta (verificação e mensagens; assinatura HMAC) |
| POST | `/api/whatsapp/evolution?token=` | Webhook da Evolution (`MESSAGES_UPSERT`) |

## Conta e equipe

| Método | Rota | Papel | Para quê |
|---|---|---|---|
| GET | `/api/me` | Logado | Quem está logado e qual o papel |
| POST | `/api/me/senha` | Logado (funcionário) | Trocar a própria senha. A senha do dono vem da instalação |
| GET/POST | `/api/usuarios` | DONO | Listar e criar funcionários |
| PUT | `/api/usuarios/{id}` | DONO | Editar, mudar o papel, desativar |
| GET | `/api/chat-equipe?depois=&com=` | Logado | Mensagens novas do canal geral ou da conversa direta |
| POST | `/api/chat-equipe` | Logado | Enviar mensagem interna |
| GET | `/api/chat-equipe/pessoas` | Logado | Pessoas para a conversa direta |

## Empresa, lojas e configurações

| Método | Rota | Papel | Para quê |
|---|---|---|---|
| GET / PUT | `/api/loja` | Logado / DONO | Dados da empresa |
| GET / POST / PUT | `/api/unidades`, `/api/unidades/{id}` | Logado / DONO | Lojas físicas |
| GET / POST / DELETE | `/api/unidades/{id}/regras`, `.../regras/{regraId}` | Logado / DONO | Horários e vagas de diagnóstico |
| GET / POST / DELETE | `/api/unidades/{id}/bloqueios`, `.../bloqueios/{id}` | Logado / DONO | Feriados e dias fechados |
| GET / POST / PUT | `/api/categorias`, `/api/categorias/{id}` | Logado / DONO | Categorias e prazo de garantia |
| GET / POST / PUT | `/api/precos`, `/api/precos/{id}` | Logado / DONO | Tabela de preços por serviço e modelo |
| GET | `/api/precos/consulta?servico&modelo&unidadeId` | Logado | Orçamento pela tabela |
| GET / POST / PUT | `/api/artigos`, `/api/artigos/{id}` | Logado / DONO | Base técnica da agente |
| GET / POST / DELETE | `/api/midias`, `/api/midias/{id}` | Logado / DONO | Fachada, mapa e prova social |
| GET / PUT | `/api/ui/menu` | Logado / DONO | Itens do menu ativos e em que ordem |
| GET / PUT | `/api/ui/estado` | Logado | Preferências da interface |

## Clientes, produtos e estoque

| Método | Rota | Papel | Para quê |
|---|---|---|---|
| GET | `/api/clientes?q=` | Logado | Busca por nome, telefone (ignora máscara e o 55) ou documento |
| POST / PUT | `/api/clientes`, `/api/clientes/{id}` | Logado | Criar e editar cliente ou fornecedor |
| GET / POST | `/api/clientes/{id}/aparelhos` | Logado | Aparelhos do cliente |
| GET / POST / PUT | `/api/produtos`, `/api/produtos/{id}` | DONO, ATENDENTE | Produtos (com custo) |
| GET / PUT | `/api/estoque` | DONO, ATENDENTE | Saldo por loja; definir quantidade |
| GET / POST / PUT | `/api/servicos`, `/api/servicos/{id}` | Logado / DONO | Serviços de mão de obra |

## Vendas, propostas e contratos (DONO, ATENDENTE)

| Método | Rota | Para quê |
|---|---|---|
| GET | `/api/vendas?de&ate` | Vendas do período, com itens |
| POST | `/api/vendas` | Venda no balcão. Baixa o estoque, gera a garantia e lança no financeiro. Devolve 409 se faltar estoque |
| GET / POST / PUT / DELETE | `/api/propostas`, `/api/propostas/{id}` | Propostas comerciais |
| POST | `/api/propostas/{id}/converter` | Transformar em venda |
| POST | `/api/propostas/{id}/recusar` | Marcar como recusada |
| GET / POST / PUT | `/api/contratos`, `/api/contratos/{id}` | Contratos com vigência |
| POST | `/api/contratos/{id}/cancelar` | Cancelar contrato |

## Ordens de serviço

| Método | Rota | Papel | Para quê |
|---|---|---|---|
| GET / POST | `/api/ordens` | Logado | Listar e abrir OS |
| GET | `/api/ordens/{id}` | Logado | OS completa (opções, fotos, eventos) |
| PUT | `/api/ordens/{id}/dados` | Logado | Técnico, número de série, observações, data prevista |
| PUT | `/api/ordens/{id}/status` | Logado | Avançar a situação |
| POST | `/api/ordens/{id}/itens` | Logado | Itens avulsos da OS |
| PUT | `/api/ordens/{id}/opcoes` | DONO, TECNICO | Opções de orçamento (peças, serviços, prazo, garantia) |
| POST | `/api/ordens/{id}/enviar-aprovacao` | Logado | Gerar o link e mandar pelo WhatsApp |
| POST | `/api/ordens/{id}/decisao` | Logado | Registrar a decisão no balcão |
| POST | `/api/ordens/{id}/entregar` | Logado | Pagamento, baixa de peças, financeiro, garantia e recibo |
| POST | `/api/ordens/{id}/fotos` (multipart) | Logado | Foto de entrada ou saída (até 5 MB) |
| GET / DELETE | `/api/ordens/{id}/fotos/{fotoId}` | Logado / DONO, TECNICO | Ver ou apagar foto |
| GET | `/api/ordens/esquecidas` | Logado | Prontas e não retiradas |
| POST | `/api/ordens/{id}/avisar-retirada` | Logado | Aviso manual de retirada |
| POST | `/api/ordens/{id}/link-pagamento` | DONO, ATENDENTE | Link de pagamento (simulado sem provedor) |
| POST | `/api/ordens/{id}/nota` | DONO | Emitir NFS-e (simulada sem provedor) |
| GET | `/api/notas?mes=AAAA-MM` | DONO | Notas do mês |
| GET | `/api/painel/assistencia` | DONO | Indicadores da assistência |
| GET | `/api/garantias` | Logado | Garantias |
| GET / POST | `/api/lembretes`, `/api/lembretes/enviados` | Logado | Garantias a vencer; marcar como avisado |

## Financeiro e metas (DONO)

| Método | Rota | Para quê |
|---|---|---|
| GET | `/api/financeiro/lancamentos?de&ate` | Lançamentos do período |
| POST / PUT | `/api/financeiro/lancamentos`, `.../{id}` | Lançamento manual (entrada, saída, a pagar ou a receber) |
| POST | `/api/financeiro/lancamentos/{id}/pagar` | Dar baixa |
| DELETE | `/api/financeiro/lancamentos/{id}` | Apagar. Só os manuais; vendas e OS não se apagam por aqui |
| GET | `/api/financeiro/resumo?de&ate` | Entradas, saídas, a receber, a pagar, atrasadas, custo e lucro bruto |
| GET / PUT / DELETE | `/api/metas`, `/api/metas/{id}` | Metas do mês por indicador |

## CRM, conversas e WhatsApp

| Método | Rota | Papel | Para quê |
|---|---|---|---|
| GET | `/api/funis`, `/api/funis/padrao/quadro`, `/api/funis/{id}/quadro` | DONO, ATENDENTE | Funis e quadro Kanban |
| POST | `/api/funis`, `/api/funis/modelo-assistencia` | DONO, ATENDENTE | Criar funil (em branco ou pelo modelo) |
| POST / PUT / DELETE | `/api/colunas`, `/api/colunas/{id}`, `.../mover` | DONO, ATENDENTE | Colunas |
| POST / PUT / DELETE | `/api/cards`, `/api/cards/{id}`, `.../mover`, `.../responsavel`, `.../campos` | DONO, ATENDENTE | Cards |
| GET / POST / DELETE | `/api/tags`, `/api/cards/{id}/tags/{tagId}` | DONO, ATENDENTE | Etiquetas |
| GET | `/api/conversas/{id}`, `.../timeline` | DONO, ATENDENTE | Conversa e linha do tempo |
| POST | `/api/conversas/{id}/mensagens` | DONO, ATENDENTE | Responder pelo painel |
| PUT | `/api/conversas/{id}/lida`, `.../aceitar`, `.../retomar-ia` | DONO, ATENDENTE | Marcar como lida, assumir, devolver para a IA |
| GET / POST | `/api/conversas/{id}/rascunhos`, `.../aprovar`, `.../descartar` | DONO, ATENDENTE | Rascunhos do modo sombra |
| GET | `/api/stream` | DONO, ATENDENTE | Eventos em tempo real (SSE) |
| GET | `/api/whatsapp/status`, `/api/whatsapp/qr` | DONO | Conexão da Evolution e QR code |
| POST | `/api/whatsapp/desconectar` | DONO | Desconectar o número |

## Agente, automações e disparos

| Método | Rota | Papel | Para quê |
|---|---|---|---|
| GET / PUT | `/api/agente/config` | DONO | Modo, nome, aviso de assistente virtual, orçamento direto |
| GET | `/api/agente/runs`, `/api/agente/metricas` | DONO | Histórico de execuções e métricas (tokens, custo, tempo) |
| GET / PUT | `/api/agente/modelos`, `/api/agente/modelos/{chave}` | DONO | Modelos de mensagem do WhatsApp |
| GET | `/api/agente/followups`, `/api/agente/fila?dias=` | DONO | Mensagens programadas (Central) |
| POST | `/api/agente/fila/{id}/cancelar` | DONO | Cancelar um envio da fila |
| GET / POST | `/api/campanhas` | DONO, ATENDENTE | Disparos |
| GET | `/api/campanhas/publico` | DONO, ATENDENTE | Clientes com consentimento e WhatsApp (quem pode receber disparo) |
| GET | `/api/campanhas/{id}/destinatarios` | DONO, ATENDENTE | Situação de cada envio |
| POST | `/api/campanhas/{id}/cancelar` | DONO, ATENDENTE | Cancelar os envios pendentes |
| GET | `/api/vagas`, `/api/agendamentos` | DONO, ATENDENTE | Vagas livres e agendamentos |
| POST / PUT | `/api/agendamentos`, `.../{id}/cancelar`, `.../{id}/remarcar` | DONO, ATENDENTE | Agendar, cancelar, remarcar |

## Tarefas

| Método | Rota | Papel | Para quê |
|---|---|---|---|
| GET / POST / PUT / DELETE | `/api/tarefas`, `/api/tarefas/{id}` | Logado | Tarefas da equipe |
| POST | `/api/tarefas/{id}/concluir` | Logado | Concluir |

> A fonte da verdade das permissões é `api/src/main/java/br/com/marcoslab/lojasandrade/config/SegurancaConfig.java`. Se esta tabela e o código divergirem, vale o código.
