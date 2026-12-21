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
  tags: TagKanban[];
  campos: Record<string, string>;
};
export type ColunaKanban = { id: number; nome: string; info: string | null; posicao: number; total: number; quantidade: number; cards: CardKanban[] };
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
