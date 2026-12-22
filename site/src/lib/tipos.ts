export type Categoria = { id: number; nome: string; garantiaDias: number };
export type Cliente = { id: number; nome: string; whatsapp: string | null; consentimento: boolean };
export type Aparelho = { id: number; marca: string; modelo: string; imei?: string | null };
export type Produto = {
  id: number;
  nome: string;
  categoriaId: number;
  preco: number;
  fotoUrl?: string | null;
  ativo: boolean;
  publicado: boolean;
};
export type StatusOrdem = "RECEBIDO" | "ORCAMENTO" | "APROVADO" | "PRONTO" | "ENTREGUE";
export const STATUS_ORDEM: StatusOrdem[] = ["RECEBIDO", "ORCAMENTO", "APROVADO", "PRONTO", "ENTREGUE"];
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
};
export type Resumo = { mes: string; entradas: number; saidas: number; saldo: number };
export type Loja = {
  nome: string;
  whatsapp: string | null;
  cidade: string | null;
  endereco: string | null;
  horarioTexto: string | null;
  instagram: string | null;
  diasAvisoGarantia: number;
};
export type ItemVenda = { produtoId: number; qtd: number; diasGarantia?: number };
export type VendaResposta = { id: number; total: number; garantias: { codigo: string; fim: string }[] };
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
export type Usuario = { id: number; nome: string; login: string; papel: Papel; ativo: boolean };
export type Campanha = { id: number; titulo: string; texto: string; data: string; destinatarios: number };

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
export type ConfigAgente = { ativa: boolean; modo: ModoAgente; nomeAgente: string; avisaAssistenteVirtual: boolean; orcamentoDireto: boolean; pilotoForaDoHorario: boolean };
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
export type ModeloMeta = { chave: string; descricao: string; corpo: string; botoes: string | null; nomeMeta: string | null; aprovado: boolean };
