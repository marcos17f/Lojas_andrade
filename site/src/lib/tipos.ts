export type Categoria = { id: number; nome: string; garantiaDias: number };
export type Cliente = {
  id: number;
  nome: string;
  whatsapp: string | null;
  consentimento: boolean;
  tipo?: "CLIENTE" | "FORNECEDOR" | "AMBOS";
  documento?: string | null;
  email?: string | null;
  nascimento?: string | null;
  cep?: string | null;
  endereco?: string | null;
  numero?: string | null;
  bairro?: string | null;
  cidade?: string | null;
  uf?: string | null;
  origem?: string | null;
  proximoContato?: string | null;
  liberado?: boolean;
  observacoes?: string | null;
  criadoEm?: string | null;
};
export type ClienteEntrada = Omit<Cliente, "id" | "criadoEm">;
export type Aparelho = { id: number; marca: string; modelo: string; imei?: string | null };
export type Produto = {
  id: number;
  nome: string;
  categoriaId: number;
  preco: number;
  fotoUrl?: string | null;
  ativo: boolean;
  publicado: boolean;
  /** preço de custo (só no painel) */
  custo?: number | null;
  /** abaixo disso o produto aparece em "No mínimo ou abaixo" */
  estoqueMinimo?: number | null;
};
export type StatusOrdem = "RECEBIDO" | "ORCAMENTO" | "AGUARDANDO_APROVACAO" | "APROVADO" | "RECUSADO" | "EM_CONSERTO" | "PRONTO" | "ENTREGUE";
export const STATUS_ORDEM: StatusOrdem[] = ["RECEBIDO", "ORCAMENTO", "AGUARDANDO_APROVACAO", "APROVADO", "RECUSADO", "EM_CONSERTO", "PRONTO", "ENTREGUE"];
export const NOME_STATUS: Record<StatusOrdem, string> = {
  RECEBIDO: "Recebido",
  ORCAMENTO: "Orçamento",
  AGUARDANDO_APROVACAO: "Aguardando aprovação",
  APROVADO: "Aprovado",
  RECUSADO: "Recusado",
  EM_CONSERTO: "Em conserto",
  PRONTO: "Pronto",
  ENTREGUE: "Entregue",
};
/** Para onde cada situação pode ir (igual à API). */
export const PODE_IR: Record<StatusOrdem, StatusOrdem[]> = {
  RECEBIDO: ["ORCAMENTO"],
  ORCAMENTO: ["AGUARDANDO_APROVACAO", "APROVADO"],
  AGUARDANDO_APROVACAO: ["APROVADO", "RECUSADO", "ORCAMENTO"],
  RECUSADO: ["ORCAMENTO"],
  APROVADO: ["EM_CONSERTO", "PRONTO"],
  EM_CONSERTO: ["PRONTO"],
  PRONTO: ["ENTREGUE"],
  ENTREGUE: [],
};
export type Ordem = {
  id: number;
  numero?: string;
  rascunho?: boolean;
  clienteId: number;
  aparelhoId: number;
  defeito: string;
  status: StatusOrdem;
  total: number;
  entregueEm: string | null;
  situacaoDesde?: string | null;
  cliente?: string | null;
  aparelho?: string | null;
  unidadeId?: number | null;
  tecnico?: string | null;
  dataPrevista?: string | null;
  decididaEm?: string | null;
  dataTermino?: string | null;
  /** recibo da entrega (/recibo/{código}) */
  codigoRecibo?: string | null;
  abertaEm?: string | null;
};
export type Servico = { id?: number; nome: string; preco: number; prazoDias: number; garantiaDias: number; ativo: boolean };
export type FormaPagamento = "DINHEIRO" | "PIX" | "CARTAO" | "LINK";
export const FORMAS_PAGAMENTO_OS: { id: FormaPagamento; nome: string }[] = [
  { id: "DINHEIRO", nome: "Dinheiro" },
  { id: "PIX", nome: "Pix" },
  { id: "CARTAO", nome: "Cartão (maquininha)" },
  { id: "LINK", nome: "Link de pagamento" },
];
export type ItemOpcaoEntrada = {
  tipo: "PECA" | "SERVICO";
  produtoId?: number | null;
  servicoId?: number | null;
  quantidade: number;
  valorUnitario?: number | null;
  desconto?: number | null;
};
export type OpcaoEntrada = { nome: string; explicacao?: string | null; prazoDias: number; garantiaDias: number; itens: ItemOpcaoEntrada[] };
export type ItemOpcaoVisto = ItemOpcaoEntrada & { id: number; descricao: string; valorUnitario: number; desconto: number; total: number };
export type OpcaoVista = { id: number; nome: string; explicacao: string | null; prazoDias: number; garantiaDias: number; total: number; aprovada: boolean; itens: ItemOpcaoVisto[] };
export type DadosOs = { tecnico: string | null; numeroSerie: string | null; observacoes: string | null; abertaEm: string; dataPrevista: string | null; dataTermino: string | null };
export type FotoResumo = { id: number; tipo: "ENTRADA" | "SAIDA"; criadaEm: string };
export type DetalheOrdem = {
  ordem: Ordem;
  dados: DadosOs;
  opcoes: OpcaoVista[];
  fotos: FotoResumo[];
  eventos: { tipo: string; texto: string; em: string }[];
  linkPublico: string;
  linkRecibo: string | null;
  formaPagamento: FormaPagamento | null;
  condicoes: string | null;
  pagamentos: { provedor: string; url: string; valor: number; situacao: string; em: string }[];
  notas: { provedor: string; numero: string | null; situacao: string; em: string }[];
};
export type OsPublica = {
  numero: string;
  loja: string;
  endereco: string | null;
  horario: string | null;
  aparelho: string | null;
  defeito: string;
  situacao: StatusOrdem;
  situacaoTexto: string;
  podeDecidir: boolean;
  opcoes: {
    id: number;
    nome: string;
    explicacao: string | null;
    itens: { descricao: string; quantidade: number; valor: number }[];
    total: number;
    prazoDias: number;
    garantiaDias: number;
    aprovada: boolean;
    prontoAte: string;
  }[];
  linhaDoTempo: { texto: string; em: string }[];
  condicoes: string | null;
  fotosEntrada: number[];
  linkRecibo: string | null;
  entrada: string;
  dataPrevista: string | null;
};
export type ReciboPublico = {
  tipo: "OS" | "VENDA";
  numero: string;
  loja: string;
  endereco: string | null;
  whatsappLoja: string | null;
  cliente: string | null;
  aparelho: string | null;
  itens: { descricao: string; quantidade: number; valor: number }[];
  total: number;
  formaPagamento: string;
  garantiaDias: number | null;
  data: string | null;
};
export type IndicadoresAssistencia = {
  porSituacao: Record<StatusOrdem, number>;
  orcamentosEnviados: number;
  aprovados: number;
  taxaAprovacao: number;
  faturamentoOs: number;
  faturamentoVendas: number;
  ticketMedio: number;
  esquecidos: number;
  tarefas: { ordemId: number; numero: string; texto: string; desde: string | null }[];
};
export type StatusGarantia = "VIGENTE" | "VENCENDO" | "VENCIDA";
export type Garantia = {
  id: number;
  codigo: string;
  descricao: string;
  clienteId: number | null;
  inicio: string;
  fim: string;
  status: StatusGarantia;
};
export type Lembrete = {
  garantiaId: number;
  clienteId: number;
  clienteNome: string;
  whatsapp: string | null;
  descricao: string;
  fim: string;
  mensagem: string;
  link: string | null;
  semTelefone: boolean;
};
export type Lancamento = {
  id: number;
  tipo: "ENTRADA" | "SAIDA";
  descricao: string;
  valor: number;
  data: string;
  origem: string;
  origemId: number | null;
  /** ausente = pago (lançamentos antigos e automáticos) */
  pago?: boolean;
  pagoEm?: string | null;
  categoria?: string | null;
  formaPagamento?: string | null;
  observacao?: string | null;
};
export type LancamentoEntrada = { tipo: "ENTRADA" | "SAIDA"; descricao: string; valor: number; data: string; pago?: boolean; categoria?: string | null; formaPagamento?: string | null; observacao?: string | null };
export type ModeloProposta = { id: number; nome: string; titulo: string; observacoes: string | null; validadeDias: number; itens: { produtoId: number; qtd: number }[] };
export type SituacaoChamado = "ABERTO" | "EM_ANDAMENTO" | "RESOLVIDO";
export type Chamado = {
  id: number; numero: string; assunto: string; tela: string | null; descricao: string; situacao: SituacaoChamado; abertoPor: string | null;
  criadoEm: string; atualizadoEm: string; mensagens: { id: number; autor: string | null; texto: string; criadaEm: string }[];
};
export type SessaoAparelho = { id: string; aparelho: string; criadaEm: string; expiraEm: string; atual: boolean };
export type ResultadoImportacao = { criados: number; atualizados: number; ignorados: number; erros: { linha: number; motivo: string }[] };
export type PainelWhatsapp = {
  de: string; ate: string; conversas: number; recebidas: number; enviadas: number; clientesQueEscreveram: number; respondidas: number;
  primeiraRespostaMediaSeg: number | null; aguardando: number; porDia: { dia: string; conversas: number; recebidas: number; enviadas: number }[];
};
export type Resumo = { mes: string; entradas: number; saidas: number; saldo: number; aReceber?: number; aPagar?: number; atrasadas?: number; vendidoComCusto?: number; custoItens?: number };
export type Loja = {
  nome: string;
  whatsapp: string | null;
  cidade: string | null;
  endereco: string | null;
  horarioTexto: string | null;
  instagram: string | null;
  diasAvisoGarantia: number;
  /** Condições impressas na OS e no link do cliente. */
  condicoesOs?: string | null;
};
export type ItemVenda = { produtoId: number; qtd: number; diasGarantia?: number };
export type VendaResumo = {
  id: number; criadaEm: string; clienteId: number | null; clienteNome: string | null; formaPagamento: string; total: number;
  itens: { nome: string; qtd: number; precoUnit: number }[]; codigoRecibo: string | null;
  situacao?: "CONCLUIDA" | "CANCELADA"; canceladaEm?: string | null; motivoCancelamento?: string | null; unidadeId?: number | null;
  /** quem registrou a venda */
  vendedor?: string | null;
};
export type VendaResposta = { id: number; total: number; garantias: { codigo: string; fim: string }[]; codigoRecibo?: string };
export type ConsultaResposta = { item: string; fim: string; status: StatusGarantia };

export const FORMAS_PAGAMENTO = ["PIX", "DINHEIRO", "CARTAO_DEBITO", "CARTAO_CREDITO"] as const;

export class ErroApi extends Error {
  constructor(
    public status: number,
    mensagem: string,
  ) {
    super(mensagem);
  }
}

export type Papel = "DONO" | "TECNICO" | "ATENDENTE";
export type Usuario = { id: number; nome: string; login: string; papel: Papel; ativo: boolean; email?: string | null; telefone?: string | null; cargo?: string | null; equipe?: string | null };
export type PerfilEntrada = { nome: string; email: string; telefone: string; cargo: string };
export type Campanha = {
  id: number; titulo: string; texto: string; criadaEm: string; agendadaPara: string | null; destinatarios: number;
  pendentes: number; enviados: number; falhas: number; cancelados: number;
};
export type Tarefa = {
  id: number; titulo: string; descricao: string | null; tipo: string; prioridade: string; responsavel: string | null; prazo: string | null;
  clienteId: number | null; clienteNome: string | null; concluida: boolean; concluidaEm: string | null; criadaPor: string | null; criadaEm: string;
};
export type TarefaEntrada = { titulo: string; descricao?: string | null; tipo: string; prioridade: string; responsavel?: string | null; prazo?: string | null; clienteId?: number | null };
export type EnvioAutomatico = {
  id: number; tipo: string; executarEm: string; status: "PENDENTE" | "ENVIADO" | "CANCELADO" | "FALHOU"; detalhe: string | null; executadoEm: string | null;
  conversaId: number; contato: string | null; whatsapp: string | null; ordemId: number | null; campanhaId: number | null;
};
export type IndicadorMeta = "FATURAMENTO" | "VENDAS_VALOR" | "VENDAS_QTD" | "OS_FATURAMENTO" | "APROVACAO";
/** responsavel null = meta da loja toda */
export type Meta = { id: number; mes: string; indicador: IndicadorMeta; alvo: number; responsavel?: string | null };
export type MensagemEquipe = {
  id: number; autorLogin: string; autorNome: string; texto: string; criadaEm: string; destinatarioLogin?: string | null;
  grupoId?: number | null; anexoNome?: string | null; anexoTipo?: string | null;
};
export type GrupoChat = { id: number; nome: string; membros: { login: string; nome: string }[] };
export type PessoaChat = { login: string; nome: string };
export type SituacaoProposta = "ABERTA" | "ACEITA" | "RECUSADA";
export type Proposta = {
  id: number; numero: string; clienteId: number; clienteNome: string | null; clienteWhatsapp: string | null; titulo: string; situacao: SituacaoProposta;
  validade: string | null; observacoes: string | null; vendaId: number | null; total: number; itens: { produtoId: number; nome: string; qtd: number; precoUnit: number }[];
  criadaPor: string | null; criadaEm: string; decididaEm: string | null;
  codigoPublico?: string | null; visualizadaEm?: string | null; aceitaClienteEm?: string | null;
};
export type PropostaPublica = {
  numero: string; loja: string | null; endereco: string | null; whatsappLoja: string | null; cliente: string | null; titulo: string;
  itens: { produtoId: number; nome: string; qtd: number; precoUnit: number }[]; total: number; validade: string | null; observacoes: string | null;
  situacao: "ABERTA" | "ACEITA" | "RECUSADA" | "VENCIDA"; aceitaPeloCliente: boolean;
};
export type PropostaEntrada = { clienteId: number; titulo: string; validade?: string | null; observacoes?: string | null; itens: { produtoId: number; qtd: number }[] };
export type Contrato = {
  id: number; numero: string; clienteId: number; clienteNome: string | null; titulo: string; tipo: string; valorMensal: number | null;
  inicio: string; fim: string | null; cancelado: boolean; texto: string | null; criadaEm: string;
};
export type ContratoEntrada = { clienteId: number; titulo: string; tipo: string; valorMensal?: number | null; inicio: string; fim?: string | null; texto?: string | null };
export type LinhaNota = { ordemId: number; ordemNumero: string; cliente: string | null; entregueEm: string; total: number; nota: { provedor: string; numero: string | null; situacao: string; em: string } | null };
export type DestinatarioDisparo = { clienteId: number; nome: string | null; status: "PENDENTE" | "ENVIADO" | "CANCELADO" | "FALHOU"; executarEm: string; executadoEm: string | null; detalhe: string | null };

// ---- Atendimentos (CRM Kanban) ----
export type TagKanban = { id: number; nome: string; cor: string };
export type CardKanban = {
  id: number;
  ticket: number;
  conversaId: number;
  nome: string;
  whatsapp: string;
  valor: number | null;
  resumo: string | null;
  atualizadoEm: string;
  iaPausada: boolean;
  aguardandoHumano: boolean;
  naoLida: boolean;
  responsavel: string | null;
  posicao: number | null;
  tags: TagKanban[];
  campos: Record<string, string>;
  favorita?: boolean;
  arquivada?: boolean;
};
export type ColunaKanban = { id: number; nome: string; info: string | null; posicao: number; cor: string | null; unidadeId: number | null; total: number; quantidade: number; cards: CardKanban[] };
export type FunilKanban = { id: number; nome: string };
export type Quadro = { funilId: number; funil: string; colunas: ColunaKanban[] };
export type ItemTimeline = {
  id: number;
  tipo: "TEXTO" | "IMAGEM" | "AUDIO" | "VIDEO" | "DOCUMENTO" | "EVENTO";
  direcao: "ENTRADA" | "SAIDA" | "SISTEMA";
  autor: "CLIENTE" | "IA" | "EQUIPE" | "SISTEMA";
  texto: string | null;
  midiaUrl: string | null;
  contextoWamid: string | null;
  criadaEm: string;
  status?: "ENVIADA" | "RASCUNHO" | "DESCARTADA";
};
export type ConversaKanban = {
  id: number;
  nome: string | null;
  whatsapp: string;
  iaPausada: boolean;
  aguardandoHumano: boolean;
  janelaExpiraEm: string | null;
  janelaAberta: boolean;
};

// ---- Agente de IA e cadastros do atendimento ----
export type ModoAgente = "SOMBRA" | "PILOTO" | "AUTOMATICO";
export type ConfigAgente = {
  ativa: boolean; modo: ModoAgente; nomeAgente: string; avisaAssistenteVirtual: boolean; orcamentoDireto: boolean; pilotoForaDoHorario: boolean;
  /** Horário e limites das mensagens automáticas comerciais ("HH:mm" ou "HH:mm:ss"). */
  envioInicio?: string; envioFim?: string; envioDomingo?: boolean; maxAutoClienteDia?: number; disparosPorDia?: number;
};
export type RunAgente = {
  id: number;
  criadoEm: string;
  modo: string;
  passoAntes: string | null;
  passoDepois: string | null;
  entrada: string | null;
  extraido: string | null;
  acoes: string | null;
  baloes: string | null;
  handoff: boolean;
  tokensIn: number;
  tokensOut: number;
  custoUsd: number;
  latenciaMs: number;
  erro: string | null;
};
export type Metricas = {
  dias: number;
  conversas: number;
  respondidas: number;
  tempoMedioPrimeiraRespostaSeg: number;
  agendamentos: number;
  percentualAgendamento: number;
  custoTotalUsd: number;
  custoPorConversaUsd: number;
  passagensParaEquipe: number;
  taxaPassagem: number;
  execucoes: number;
  execucoesComErro: number;
};
export type UnidadeLoja = { id?: number; nome: string; endereco: string; referencia: string | null; estacionamento: string | null; mapaUrl: string | null; ativa: boolean };
export type RegraVagaLoja = { id?: number; diaSemana: number; inicio: string; fim: string; duracaoMin: number; vagas: number };
export type PrecoLoja = { id?: number; servico: string; modelo: string; unidadeId: number | null; valorMin: number; valorMax: number; observacao: string | null };
export type ArtigoLoja = { id?: number; tipoAparelho: string; defeito: string; titulo: string; texto: string };
export type FinalidadeMidia = "PROVA_SOCIAL" | "FACHADA" | "MAPA";
export type MidiaLoja = { id?: number; unidadeId: number | null; finalidade: FinalidadeMidia; url: string; legenda: string | null };
export type EstoqueLinha = { produtoId: number; unidadeId: number; quantidade: number };
export type TipoMovimento = "ENTRADA" | "SAIDA" | "BALANCO" | "VENDA" | "OS";
export type MovimentoEstoque = {
  id: number; produtoId: number; produto: string | null; unidadeId: number; tipo: TipoMovimento; quantidade: number; saldo: number;
  motivo: string | null; usuario: string | null; criadoEm: string;
};
export type ModeloMeta = { chave: string; descricao: string; corpo: string; botoes: string | null; nomeMeta: string | null; aprovado: boolean };

/** Conexão do WhatsApp pela Evolution: estado "open" (conectado), "connecting", "close" ou "desconhecido". */
export type ConexaoWhatsapp = { configurado: boolean; servidor: string | null; instancia: string | null; estado: string | null };
export type QrWhatsapp = { base64: string | null; conectado: boolean };
