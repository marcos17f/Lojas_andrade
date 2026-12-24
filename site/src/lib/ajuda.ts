/** Base de ajuda do painel: perguntas por tela (aba), com caminho no menu, passos e observações. Texto próprio do MarcosLab CRM. */
export type Resposta = { pergunta: string; resumo: string; caminho: string; passos: string[]; notas?: string[]; palavras: string[] };
export type GuiaTela = { titulo: string; descricao: string; passos: [string, string, string]; acao?: string };

export const NOME_TELA: Record<string, string> = {
  inicio: "Dashboard", atendimentos: "CRM", leads: "Leads", clientes: "Clientes e fornecedores", produtos: "Produtos/Serviços",
  estoque: "Estoque", relatorios: "Relatórios", suporte: "Suporte", producao: "Produção", central: "Central", metas: "Metas", propostas: "Propostas", contratos: "Contratos", notas: "Notas fiscais", chatEquipe: "Chat da equipe", cadastros: "Cadastros do atendimento", venda: "Pedidos de venda", ordens: "Ordens de serviço", chat: "WhatsApp", campanhas: "Disparos e Programações",
  lembretes: "Tarefas", agente: "Automações (agente de IA)", financeiro: "Financeiro", equipe: "Equipe", whatsapp: "Integrações", config: "Configurações",
};

export const GUIAS: Record<string, GuiaTela> = {
  inicio: { titulo: "Dashboard", descricao: "O resumo da loja: vendas, funil, financeiro, WhatsApp e o seu dia.", passos: ["Escolha a aba: Comercial, Financeiro, WhatsApp, Base e rotina ou Meu dia.", "Clique no rodapé de um cartão para abrir a tela daquele número.", "Use “Atualizar” para trazer os números mais recentes."] },
  atendimentos: { titulo: "CRM e funil", descricao: "Cada conversa do WhatsApp vira uma oportunidade que anda pelas etapas do funil.", passos: ["Arraste o cartão para a etapa certa ou use “Mover para”.", "Clique em “Conversa” para responder e ver o que a IA já falou.", "Use os cartões do topo para achar quem precisa de atenção."], acao: "Nova oportunidade" },
  leads: { titulo: "Leads", descricao: "Guarde e qualifique os contatos interessados antes de virarem clientes.", passos: ["Cadastre um lead ou deixe a IA trazer pelo WhatsApp.", "Defina o responsável, a prioridade e a próxima ação.", "Acompanhe os retornos atrasados pelos cartões do topo."], acao: "Criar meu primeiro lead" },
  clientes: { titulo: "Clientes e fornecedores", descricao: "Cadastro completo de quem compra e de quem fornece, com aparelhos e garantias.", passos: ["Clique em “Novo cliente” ou “Novo fornecedor”.", "Preencha as etapas que precisar; só o nome é obrigatório.", "Marque o próximo contato para não perder o retorno."], acao: "Novo cliente" },
  produtos: { titulo: "Produtos e serviços", descricao: "O catálogo da loja: produtos da venda e do site, e os serviços de mão de obra da OS.", passos: ["Clique em “Novo item” e escolha Produto ou Serviço.", "Preencha nome e preço (produto: categoria; serviço: prazo e garantia).", "Clique num item da lista para editar ou desativar."], acao: "Novo item" },
  propostas: { titulo: "Propostas", descricao: "Orçamento de venda para o cliente: itens do catálogo, validade e envio pelo WhatsApp. Aceita, vira pedido.", passos: ["Clique em “Nova proposta”, escolha o cliente e os produtos.", "Envie pelo WhatsApp com o botão da proposta.", "Quando o cliente aceitar, clique em “Aceita: gerar pedido” e escolha a forma de pagamento."], acao: "Nova proposta" },
  contratos: { titulo: "Contratos", descricao: "Contratos com clientes (manutenção, garantia estendida, locação): vigência, valor mensal e texto.", passos: ["Clique em “Novo contrato” e escolha o cliente.", "Preencha tipo, início, fim e valor mensal.", "Acompanhe os que vencem em 30 dias pelos cartões do topo."], acao: "Novo contrato" },
  notas: { titulo: "Notas fiscais", descricao: "Notas de serviço das ordens entregues no mês. Em modo simulado até a loja contratar um emissor.", passos: ["Escolha o mês.", "Veja as OS entregues sem nota.", "Clique em “Emitir nota” em cada uma."] },
  chatEquipe: { titulo: "Chat da equipe", descricao: "Conversa interna de quem usa o painel; o cliente não vê.", passos: ["Escreva a mensagem e aperte Enter.", "As mensagens novas aparecem sozinhas.", "Use para combinar peças, retiradas e recados."] },
  metas: { titulo: "Metas", descricao: "O alvo do mês por indicador (faturamento, vendas, assistência, aprovação) e quanto já foi feito.", passos: ["Escolha o mês.", "Clique em “Definir meta” no indicador e informe o alvo.", "Acompanhe a barra: azul no ritmo, amarela atrasada, verde meta batida."] },
  central: { titulo: "Central", descricao: "Todas as mensagens automáticas do WhatsApp: lembretes, retomadas, avisos da OS, pós-venda e disparos.", passos: ["Use os cartões para ver o que está na fila, enviado ou com falha.", "Filtre pelo tipo de automação ou pelo contato.", "Cancele um envio que ainda está na fila, se não fizer mais sentido."] },
  producao: { titulo: "Produção", descricao: "A bancada da assistência: OS aprovadas, em conserto e prontas, por técnico e prazo.", passos: ["Pegue a próxima OS da coluna “Na fila” e clique em “Iniciar”.", "Terminou? Clique em “Concluir”: a OS fica pronta e o cliente é avisado.", "Clique no cartão para abrir a OS inteira (fotos, peças, observações)."] },
  relatorios: { titulo: "Relatórios", descricao: "Como a loja está indo: vendas, assistência, financeiro e o atendimento da IA.", passos: ["Escolha a aba: Vendas, Assistência, Financeiro ou Atendimento IA.", "Mude o mês no topo para comparar.", "Em Financeiro, veja os últimos 6 meses lado a lado."] },
  estoque: { titulo: "Estoque", descricao: "O saldo de cada produto em cada loja. A IA só confirma que tem quando há saldo.", passos: ["Clique em “Lançar movimento” (ou num produto da lista).", "Escolha a loja e o tipo: entrada, saída/perda ou balanço.", "Informe a quantidade e salve; o saldo é atualizado na hora."], acao: "Lançar movimento" },
  cadastros: { titulo: "Cadastros do atendimento", descricao: "Lojas e horários, preços, serviços, base técnica e mídias que a IA consulta.", passos: ["Escolha a seção no topo da tela.", "Mantenha horários e preços certos: a IA responde com eles.", "O saldo dos produtos fica em Estoque."] },
  venda: { titulo: "Pedidos de venda", descricao: "As vendas do balcão: registre o pedido, acompanhe o período e envie o recibo.", passos: ["Clique em “Novo pedido” e toque nos produtos para pôr no carrinho.", "Escolha o cliente (obrigatório quando tem garantia) e a forma de pagamento.", "Conclua; na lista, clique no pedido para imprimir ou enviar o recibo."], acao: "Novo pedido" },
  ordens: { titulo: "Ordens de serviço", descricao: "Do orçamento à retirada: fotos, opções de orçamento, aprovação pelo celular e recibo.", passos: ["Abra a OS com cliente, aparelho e defeito.", "Monte o orçamento com opções e envie o link para o cliente aprovar.", "Marque “Pronto”, entregue com a forma de pagamento e gere o recibo."], acao: "Nova OS" },
  chat: { titulo: "WhatsApp", descricao: "Todas as conversas da loja; a IA responde e a equipe pode responder junto.", passos: ["Escolha a conversa na lista da esquerda.", "Leia o histórico e responda pelo campo de baixo.", "Use “Não lidas” para ver quem está esperando."] },
  campanhas: { titulo: "Disparos e Programações", descricao: "Mensagens de WhatsApp para vários clientes que aceitaram receber, agora ou agendadas.", passos: ["Clique em “Novo disparo” e marque os clientes da fila.", "Escreva a mensagem (use {nome}) e confira a prévia.", "Escolha Agora ou Agendar; acompanhe enviados e falhas na lista."], acao: "Novo disparo" },
  lembretes: { titulo: "Tarefas", descricao: "O que a equipe precisa fazer, com prazo, responsável e prioridade; e os avisos de garantia.", passos: ["Clique em “Nova tarefa”, diga o que fazer e o prazo.", "Escolha o responsável e, se quiser, o cliente.", "Marque a caixinha quando terminar; os cartões mostram o que é para hoje e o que atrasou."], acao: "Nova tarefa" },
  agente: { titulo: "Automações (agente de IA)", descricao: "A IA que atende o WhatsApp da loja: modo, nome e o histórico do que ela fez.", passos: ["Deixe a agente ativa e escolha o modo (automático responde sozinho).", "Veja, conversa por conversa, o que ela entendeu e respondeu.", "Mantenha horários, preços e estoque certos nos cadastros."] },
  financeiro: { titulo: "Financeiro", descricao: "Entradas, saídas e contas a pagar e a receber do mês; vendas e OS entregues entram sozinhas.", passos: ["Escolha o mês no topo.", "Clique em “Novo lançamento”; desmarque “já foi paga” para virar conta a pagar.", "Nas abas de contas, clique em “Pagar” ou “Receber” quando quitar."], acao: "Novo lançamento" },
  equipe: { titulo: "Equipe", descricao: "Quem usa o painel e o que cada um pode ver.", passos: ["Crie o usuário com nome, login e senha.", "Escolha o perfil: dono, balcão ou técnico.", "Desative quem saiu da loja."] },
  whatsapp: { titulo: "Integrações", descricao: "A conexão do WhatsApp da loja por QR code.", passos: ["Clique em “Gerar QR Code”.", "No celular da loja: Aparelhos conectados › Conectar um aparelho.", "Aponte a câmera para o QR; o selo fica verde quando conectar."] },
  config: { titulo: "Configurações", descricao: "Dados da empresa, garantias, condições da OS e o que a IA consulta (lojas e horários, preços, base técnica, mídias).", passos: ["Escolha a seção no menu da esquerda.", "Mantenha horários e preços certos: a IA responde com eles.", "Clique em “Salvar alterações” em cada seção."] },
};

export const RESPOSTAS: Record<string, Resposta[]> = {
  leads: [
    { pergunta: "Como cadastrar um lead?", resumo: "Em Leads, clique em “Novo lead”.", caminho: "Menu lateral › Comercial › Leads", passos: ["Clique em “Novo lead”.", "Preencha o nome do cliente, o WhatsApp e a etapa do funil.", "Complete o que tiver: prioridade, responsável, origem, valor e próxima ação.", "Clique em “Criar lead”."], notas: ["O lead também aparece no CRM, na etapa escolhida."], palavras: ["cadastrar", "novo", "criar", "lead"] },
    { pergunta: "Como marcar um retorno?", resumo: "Use o campo “Retorno” no cadastro do lead.", caminho: "Menu lateral › Comercial › Leads", passos: ["Abra o lead ou crie um novo.", "Em “Oportunidade”, preencha “Retorno” e “Próxima ação”.", "Quando a data passar, ele entra em “Retornos atrasados”."], palavras: ["retorno", "lembrar", "data", "atrasado"] },
    { pergunta: "Como exportar os leads?", resumo: "Clique em “Exportar” no topo da tela.", caminho: "Menu lateral › Comercial › Leads", passos: ["Aplique os filtros, se quiser.", "Clique em “Exportar”.", "Abra a planilha (CSV) no Excel ou Google Planilhas."], palavras: ["exportar", "planilha", "excel", "csv"] },
  ],
  atendimentos: [
    { pergunta: "Como mover uma oportunidade de etapa?", resumo: "Arraste o cartão ou use “Mover para”.", caminho: "Menu lateral › Principal › CRM", passos: ["Encontre o cartão no funil.", "Arraste para a coluna certa.", "Ou abra a conversa e troque a “Etapa”."], palavras: ["mover", "etapa", "arrastar", "coluna"] },
    { pergunta: "Como criar uma etapa nova?", resumo: "Use “Nova etapa” ou “Configurar funil”.", caminho: "Menu lateral › Principal › CRM", passos: ["Clique em “Nova etapa”.", "Dê um nome, uma cor e uma explicação.", "Salve; a coluna aparece no fim do funil."], palavras: ["etapa", "coluna", "funil", "configurar"] },
    { pergunta: "O que é “Aguardando a equipe”?", resumo: "A IA atendeu, mas pediu apoio de alguém da loja.", caminho: "Menu lateral › Principal › CRM", passos: ["Clique no cartão “Aguardando a equipe”.", "Abra a conversa e veja o motivo no histórico.", "Responda; a IA continua atendendo junto."], palavras: ["aguardando", "equipe", "humano", "ajuda"] },
  ],
  ordens: [
    { pergunta: "Como abrir uma ordem de serviço?", resumo: "Em Ordens de serviço, clique em “+ Nova OS”.", caminho: "Menu lateral › Comercial › Ordens de serviço", passos: ["Clique em “+ Nova OS”.", "Busque o cliente e escolha o aparelho (ou cadastre um novo).", "Descreva o defeito e clique em “Abrir ordem”.", "A OS abre na página inteira para fotos e orçamento."], palavras: ["abrir", "nova", "os", "ordem"] },
    { pergunta: "Como mandar o orçamento para o cliente aprovar?", resumo: "Monte as opções e clique em “Salvar e enviar para aprovação”.", caminho: "Ordens de serviço › abrir a OS › Orçamento com opções", passos: ["Monte uma ou mais opções com peças e serviços.", "Clique em “Salvar e enviar para aprovação”.", "O cliente recebe o link pelo WhatsApp, escolhe e aprova pelo celular."], notas: ["Se ele responder no balcão, use “Aprovou a opção…”."], palavras: ["orçamento", "aprovar", "enviar", "link", "cliente"] },
    { pergunta: "Como entregar e gerar o recibo?", resumo: "Marque “Pronto” e depois “Entregar e gerar recibo”.", caminho: "Ordens de serviço › abrir a OS", passos: ["Com a OS aprovada, mova para “Pronto” (o cliente é avisado).", "Na retirada, escolha a forma de pagamento.", "Clique em “Entregar e gerar recibo” e imprima ou envie pelo WhatsApp."], notas: ["As peças saem do estoque e a entrada vai para o Financeiro."], palavras: ["entregar", "recibo", "pagamento", "retirada", "pronto"] },
  ],
  clientes: [
    { pergunta: "Como cadastrar um cliente?", resumo: "Clique em “Novo cliente” e preencha as etapas.", caminho: "Menu lateral › Comercial › Clientes / Fornecedores", passos: ["Clique em “Novo cliente”.", "Preencha o nome (obrigatório) e o que mais tiver.", "Avance pelas etapas ou clique em “Salvar”."], palavras: ["cliente", "cadastrar", "novo"] },
    { pergunta: "Como ver os aniversariantes do mês?", resumo: "Use o botão “Aniversariantes do mês”.", caminho: "Menu lateral › Comercial › Clientes / Fornecedores", passos: ["Cadastre a data de nascimento do cliente.", "Clique em “Aniversariantes do mês” nos filtros.", "Mande uma mensagem pelo WhatsApp."], palavras: ["aniversário", "aniversariante", "nascimento"] },
  ],
  whatsapp: [
    { pergunta: "Como conectar o WhatsApp da loja?", resumo: "Gere o QR code e leia com o celular da loja.", caminho: "Menu lateral › Sistema › Integrações", passos: ["Clique em “Gerar QR Code”.", "No celular: Configurações › Aparelhos conectados › Conectar um aparelho.", "Aponte a câmera para o QR e aguarde o selo verde."], notas: ["Se o sino avisar “WhatsApp exige atenção”, repita estes passos."], palavras: ["whatsapp", "conectar", "qr", "desconectado"] },
  ],
  agente: [
    { pergunta: "Como deixar a IA respondendo sozinha?", resumo: "Ative a agente no modo Automático.", caminho: "Menu lateral › Operação › Automações", passos: ["Marque a agente como ativa.", "Escolha o modo “Automático”.", "Salve; ela passa a responder todas as conversas."], notas: ["Ela nunca pausa; a equipe pode responder junto."], palavras: ["ia", "agente", "automático", "responder", "sozinha"] },
  ],
  produtos: [
    { pergunta: "Como cadastrar um produto ou serviço?", resumo: "Clique em “Novo item” e escolha o tipo.", caminho: "Menu lateral › Comercial › Produtos/Serviços", passos: ["Clique em “Novo item”.", "Escolha Produto ou Serviço.", "Preencha nome e preço; no produto, a categoria; no serviço, prazo e garantia.", "Clique em “Cadastrar”."], notas: ["Serviços aparecem no orçamento da OS; produtos, na venda e no site."], palavras: ["cadastrar", "produto", "servico", "item", "novo"] },
    { pergunta: "Como tirar um produto do site?", resumo: "Edite o item e desmarque “Mostrar no site”.", caminho: "Menu lateral › Comercial › Produtos/Serviços", passos: ["Clique no produto na lista.", "Desmarque “Mostrar no site” (ou “Ativo” para parar de vender).", "Clique em “Salvar”."], palavras: ["site", "esconder", "tirar", "desativar", "inativo"] },
  ],
  estoque: [
    { pergunta: "Como dar entrada de mercadoria?", resumo: "Use “Lançar movimento” com o tipo Entrada.", caminho: "Menu lateral › Comercial › Estoque", passos: ["Clique em “Lançar movimento”.", "Busque o produto e escolha a loja.", "Deixe “Entrada”, informe a quantidade e salve."], palavras: ["entrada", "chegou", "mercadoria", "repor", "estoque"] },
    { pergunta: "Como acertar o estoque depois de contar?", resumo: "Use o tipo Balanço com o saldo contado.", caminho: "Menu lateral › Comercial › Estoque", passos: ["Clique no produto na lista.", "Escolha a loja e o tipo “Balanço”.", "Digite a quantidade contada e salve."], notas: ["Vendas e OS entregues já tiram do estoque sozinhas."], palavras: ["balanço", "contagem", "contar", "acertar", "corrigir"] },
  ],
  campanhas: [
    { pergunta: "Como mandar uma promoção para vários clientes?", resumo: "Crie um “Novo disparo” e marque os clientes.", caminho: "Menu lateral › Aquisição e Atendimento › Disparos e Programações", passos: ["Clique em “Novo disparo”.", "Dê um nome, marque os clientes (ou “Marcar todos da lista”).", "Escreva a mensagem com {nome} e confira a prévia.", "Escolha Agora ou Agendar e clique em “Criar disparo”."], notas: ["Sai uma mensagem a cada 90–180 s, até 200 por dia, de segunda a sábado das 8h às 18h, para proteger o número."], palavras: ["promoção", "disparo", "campanha", "massa", "vários", "enviar"] },
    { pergunta: "Por que um cliente não aparece no disparo?", resumo: "Só entra quem tem WhatsApp e aceitou receber mensagens.", caminho: "Menu lateral › Comercial › Clientes / Fornecedores", passos: ["Abra o cliente.", "Confira o WhatsApp e marque que ele aceita receber mensagens.", "Salve; ele passa a aparecer no público."], notas: ["Quem responde SAIR perde o aceite automaticamente."], palavras: ["aparece", "público", "consentimento", "aceitou", "sair"] },
  ],
  lembretes: [
    { pergunta: "Como criar uma tarefa para alguém da equipe?", resumo: "Clique em “Nova tarefa” e escolha o responsável.", caminho: "Menu lateral › Operação › Tarefas", passos: ["Clique em “Nova tarefa”.", "Escreva o que fazer, o tipo e o prazo.", "Escolha o responsável (e o cliente, se for o caso) e clique em “Criar tarefa”."], palavras: ["tarefa", "criar", "lembrar", "responsável", "equipe", "retorno"] },
    { pergunta: "Onde estão os avisos de garantia?", resumo: "Na aba “Lembretes de garantia”.", caminho: "Menu lateral › Operação › Tarefas › Lembretes de garantia", passos: ["Abra a aba “Lembretes de garantia”.", "Toque em “Abrir no WhatsApp” e envie a mensagem.", "Marque como enviado."], palavras: ["garantia", "vencer", "aviso", "lembrete"] },
  ],
  venda: [
    { pergunta: "Como fazer uma venda no balcão?", resumo: "Adicione os produtos, escolha o pagamento e conclua.", caminho: "Menu lateral › Comercial › Pedidos de venda", passos: ["Toque nos produtos para pôr no carrinho.", "Escolha o cliente e a forma de pagamento.", "Conclua e use “Recibo” para imprimir ou enviar."], palavras: ["venda", "vender", "balcão", "caixa", "pedido"] },
  ],
  financeiro: [
    { pergunta: "Como lançar uma despesa?", resumo: "Clique em “Novo lançamento” e escolha Despesa.", caminho: "Menu lateral › Gestão › Financeiro", passos: ["Clique em “Novo lançamento”.", "Escolha “Despesa (saída)”, descrição, valor, data e categoria.", "Clique em “Lançar”; o saldo do mês é atualizado."], palavras: ["despesa", "saída", "lançar", "gasto"] },
    { pergunta: "Como cadastrar uma conta a pagar?", resumo: "Lance a despesa com “Já foi paga” desmarcado.", caminho: "Menu lateral › Gestão › Financeiro › Contas a pagar", passos: ["Abra a aba “Contas a pagar” e clique em “Novo lançamento”.", "Preencha descrição, valor e o vencimento.", "Quando pagar, clique em “Pagar” na linha da conta."], notas: ["Conta vencida e não paga aparece como “Atrasado” e conta no cartão de atrasadas."], palavras: ["conta", "pagar", "boleto", "vencimento", "aberto", "receber"] },
  ],
};

/** Respostas que valem em qualquer tela. */
export const GERAIS: Resposta[] = [
  { pergunta: "Como mudar para o tema escuro?", resumo: "Clique na lua na barra do topo.", caminho: "Barra do topo › ícone da lua", passos: ["Clique na lua ao lado do sino.", "Para voltar, clique no sol."], palavras: ["tema", "escuro", "claro", "lua"] },
  { pergunta: "Como achar uma tela ou um cliente rápido?", resumo: "Use a busca global (Ctrl + K).", caminho: "Barra do topo › Buscar", passos: ["Aperte Ctrl + K ou clique na busca.", "Digite o nome da tela, do cliente ou o número da OS.", "Clique no resultado."], palavras: ["buscar", "achar", "procurar", "pesquisa", "ctrl"] },
];

/** Procura a resposta mais parecida com a dúvida escrita (palavras em comum), primeiro na tela atual. */
export function procurar(texto: string, aba: string): Resposta | null {
  const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
  const termos = norm(texto).split(/\W+/).filter((w) => w.length >= 3);
  if (!termos.length) return null;
  const todas = [...(RESPOSTAS[aba] ?? []), ...GERAIS, ...Object.entries(RESPOSTAS).filter(([k]) => k !== aba).flatMap(([, v]) => v)];
  let melhor: { r: Resposta; pontos: number } | null = null;
  for (const r of todas) {
    const alvo = norm([r.pergunta, r.resumo, ...r.palavras].join(" "));
    const pontos = termos.filter((t) => alvo.includes(t)).length;
    if (pontos > 0 && (!melhor || pontos > melhor.pontos)) melhor = { r, pontos };
  }
  return melhor?.r ?? null;
}
