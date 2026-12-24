# Funcionalidades

Este documento cobre o painel (`/painel`) seção por seção, na ordem do menu, e as páginas públicas no fim. Todas as telas seguem o mesmo padrão:
- **Cabeçalho:** ícone, título, descrição, "Como usar" e ações.
- **Indicadores clicáveis:** cada um filtra a lista.
- **Filtros, tabela paginada e editor em janela.**

O botão **Ajuda**, no canto, abre um assistente com o guia de cada tela (`site/src/lib/ajuda.ts`).

## Papéis

| Papel | Vê |
|---|---|
| **Dono** | Tudo |
| **Atendente** | CRM, WhatsApp, Leads, Clientes, Produtos, Estoque, Propostas, Contratos, Pedidos, OS, Produção, Tarefas, Disparos, Chat da equipe, Suporte |
| **Técnico** | OS, Produção, Clientes, Tarefas, Chat da equipe, Suporte |

O menu esconde o que o papel não acessa, e a API bloqueia do mesmo jeito (ver [API.md](API.md)). "Minha conta" vale para todos.

## Principal

### Dashboard
- **Indicadores:** OS por situação, taxa de aprovação de orçamentos, faturamento, ticket médio, aparelhos esquecidos, tarefas do dia e alertas do sistema.
- **Primeiros passos:** checklist de 8 itens que se marcam sozinhos conforme a loja configura o sistema (empresa, loja, produtos, equipe, WhatsApp...).

### CRM (funil Kanban)
- **Cards:** cada conversa do WhatsApp vira um card. Colunas, tags, responsável e campos personalizados são editáveis, e os cards se arrastam entre colunas.
- **Modelo "Assistência técnica":** cria as colunas do ciclo de atendimento com um clique.
- **Tempo real:** o painel atualiza por SSE quando chega mensagem ou a IA move um card.

## Comercial

### Leads
Contatos em negociação, com origem e próximo contato. Quando fecha negócio, o lead vira cliente.

### Clientes / Fornecedores
- **Cadastro completo:** tipo (cliente, fornecedor ou ambos), documento, contato, endereço, origem, próximo contato e observações.
- **Busca:** por nome, telefone (com ou sem máscara e com ou sem o 55) ou documento.
- **Consentimento LGPD:** marca se o cliente aceita mensagens. Sem consentimento, ele não recebe disparo nem mensagem comercial automática.

### Produtos/Serviços
- **Catálogo:** produtos e serviços no mesmo lugar, em abas. Cada produto tem categoria, preço, **custo** (com margem calculada), foto, e as opções ativo e publicado no site.
- **Garantia:** o prazo vem da categoria.

### Estoque
- **Saldo por loja.** "Lançar movimento" registra entrada, saída ou balanço.
- **Sem linha de estoque = "a confirmar":** o produto não tem a quantidade controlada. A venda não baixa estoque, e a agente oferece o produto sem afirmar que tem.
- **Nunca fica negativo:** a venda com estoque controlado é recusada se faltar produto.

### Propostas
- **Itens e validade:** a proposta reúne itens (produtos ou serviços) e tem uma validade.
- **Link para o cliente** (`/proposta/{código}`): o cliente abre, vê e aceita ou recusa pelo celular. O painel mostra quando foi visualizada e aceita.
- **Converter:** transforma a proposta numa venda; reaproveita a mesma regra da venda no balcão.

### Contratos
Contratos com cliente, valor, vigência e situação. Avisam quando estão para vencer.

### Pedidos de venda
- **Lista e indicadores:** vendas do período com itens, forma de pagamento e recibo, e os totais do período.
- **Novo pedido:** abre a venda rápida do balcão. Película e acessório saem sem cliente. Produto com garantia exige cliente.

### Ordens de serviço
- **Ciclo completo:** recebido → orçamento → aguardando aprovação → aprovado ou recusado → em conserto → pronto → entregue.
- **Página inteira da OS:**
  - Aparelho, defeito, técnico, número de série e data prevista.
  - Fotos de entrada e de saída.
  - Opções de orçamento, cada uma com peças do estoque e serviços, prazo e garantia.
  - Linha do tempo.
- **Aprovação pelo cliente:** gera o link `/os/{código}`, que a agente manda pelo WhatsApp. No link, o cliente escolhe a opção e acompanha o conserto como um rastreio.
- **Entrega:** registra a forma de pagamento (dinheiro, Pix, cartão ou link), baixa as peças, lança no financeiro, gera a garantia e emite o recibo para imprimir ou mandar pelo WhatsApp.
- **Aparelho esquecido:** avisos automáticos aos 3, 7 e 30 dias depois de pronto.

## Aquisição e Atendimento

### WhatsApp
- **Chat da loja:** lista de conversas, histórico e resposta pelo painel.
- **Assumir e devolver:** a equipe pode assumir uma conversa e depois devolvê-la para a IA.
- **Modo sombra:** aprova ou descarta os rascunhos da IA.

### Disparos e Programações
- **Público:** só clientes com consentimento e WhatsApp.
- **Agendamento e ritmo:** a fila envia de segunda a sábado, das 8h às 18h, com 90 a 180 s entre mensagens e no máximo 200 por dia.
- **Descadastro:** toda mensagem leva o rodapé "Responda SAIR". Quem responde SAIR ou PARAR sai da lista na hora.
- **Acompanhamento:** situação por destinatário (na fila, enviada, falhou, cancelada) e botão para cancelar o disparo.

## Operação

### Tarefas
- **Tarefas da equipe:** tipo, prioridade, responsável, prazo e cliente.
- **Visões:** lista e calendário do mês. Clicar no dia cria uma tarefa para ele.
- **Lembretes de garantia:** aba com as garantias que vencem em N dias e a mensagem pronta para o WhatsApp. Marcar como enviado evita repetir.

### Produção
Bancada da assistência: OS na fila, em conserto e prontas, por técnico e por prazo. Botões para iniciar e concluir.

### Automações
- **Configuração da agente:** modo (desligada, sombra, piloto ou automático), nome, aviso de que é assistente virtual e orçamento direto.
- **Modelos e histórico:** modelos de mensagem do WhatsApp e histórico das execuções, com custo. Detalhes em [AGENTE.md](AGENTE.md).

### Central
Todas as mensagens automáticas num lugar só: lembretes, reengajamento, falta, pós-venda, avisos de OS e disparos. Mostra o que está na fila, o que foi enviado, o que falhou e o que foi cancelado, e permite cancelar um envio.

## Gestão

### Financeiro
- **Lançamentos:** vendas e entregas de OS entram sozinhas; despesas e receitas avulsas entram à mão. Os automáticos não se apagam.
- **Contas a pagar e a receber:** com vencimento, baixa e atrasadas.
- **Fluxo de caixa** por período.
- **Lucro bruto:** venda menos o custo dos itens. Só conta as vendas feitas depois que o produto ganhou custo.

### Notas fiscais
Notas de serviço do mês e emissão a partir da OS. Fica em **modo simulado** até a loja contratar um provedor.

### Relatórios
Abas de vendas, assistência, financeiro (6 meses), funil do CRM (conversão por etapa), origem dos clientes e atendimento da IA.

### Metas
Metas do mês por indicador (faturamento, vendas, assistência, aprovação), com progresso e o ritmo necessário para bater.

### Equipe
Funcionários com login, papel e ativo ou inativo. Cada um troca a própria senha em Minha conta.

## Atendimento

- **Chat da equipe:** canal geral e conversa direta entre duas pessoas. O cliente não vê nada daqui.
- **Suporte:** perguntas frequentes e contato com o suporte do sistema.

## Sistema

- **Integrações:** conexão do WhatsApp por QR code (Evolution).
- **Configurações:** seções de empresa, garantias por categoria, OS, lojas e horários, tabela de preços, base técnica e mídias.

## Menu da conta (canto superior)

- **Minha conta:** troca de senha, notificações do sino (quais avisos aparecer) e idioma e moeda.
- **Avisos do sino:** tarefas vencendo, propostas aceitas, contratos vencendo, contas atrasadas e alertas do sistema.
- **Atalhos:** primeiros passos, empresa, suporte e sair.

## Páginas públicas

| Página | Para quê |
|---|---|
| `/` | Site da loja: hero animado, serviços, catálogo com "Pedir no WhatsApp" |
| `/consulta` | Consulta de garantia com código e 4 últimos dígitos do telefone |
| `/os/{código}` | Orçamento e rastreio do conserto (sem senha) |
| `/proposta/{código}` | Proposta comercial para aceitar ou recusar |
| `/recibo/{código}` | Recibo da OS ou da venda, para imprimir |
| `/termos`, `/privacidade` | Termos de uso e política de privacidade |
