import type { Dados } from "./dados";
import { diasAte, hojeISO, iso, somarDias } from "./datas";
import {
  ErroApi,
  NOME_STATUS,
  type DetalheOrdem,
  type FormaPagamento,
  type FotoResumo,
  type OpcaoVista,
  type OsPublica,
  type Servico,
  type StatusOrdem,
  type VendaResumo,
  PODE_IR,
  type Aparelho,
  type Categoria,
  type Cliente,
  type Garantia,
  type Lancamento,
  type Loja,
  type Ordem,
  type Produto,
  type StatusGarantia,
  type Usuario,
  type Campanha,
  type DestinatarioDisparo,
  type Tarefa,
  type Meta,
  type MensagemEquipe,
  type ArtigoLoja,
  type CardKanban,
  type FunilKanban,
  type ConfigAgente,
  type EstoqueLinha,
  type MidiaLoja,
  type ModeloMeta,
  type PrecoLoja,
  type RegraVagaLoja,
  type UnidadeLoja,
  type ConversaKanban,
  type ItemTimeline,
  type TagKanban,
} from "./tipos";

/** Dados de exemplo em memória: o painel funciona sem API (modo demonstração). Recarregar a página reinicia tudo. */
const hoje = hojeISO();

const lojaDemo: Loja = {
  nome: "MarcosLab CRM",
  whatsapp: "5589981379610",
  cidade: null,
  endereco: null,
  horarioTexto: null,
  instagram: "marcoslab",
  diasAvisoGarantia: 15,
};

const cats: Categoria[] = [
  { id: 1, nome: "Reparo", garantiaDias: 90 },
  { id: 2, nome: "Celular", garantiaDias: 365 },
  { id: 3, nome: "Caixinha de som", garantiaDias: 180 },
  { id: 4, nome: "Relógio", garantiaDias: 180 },
  { id: 5, nome: "Película", garantiaDias: 0 },
  { id: 6, nome: "Acessório", garantiaDias: 0 },
];

const prods: Produto[] = [
  { id: 1, nome: "Película 3D Premium", categoriaId: 5, preco: 25, ativo: true, publicado: true },
  { id: 2, nome: "Película Privacidade", categoriaId: 5, preco: 35, ativo: true, publicado: true },
  { id: 3, nome: "Película Cerâmica", categoriaId: 5, preco: 30, ativo: true, publicado: true },
  { id: 4, nome: "Capinha Anti-impacto", categoriaId: 6, preco: 39.9, ativo: true, publicado: true },
  { id: 5, nome: "Carregador Turbo 25W", categoriaId: 6, preco: 59.9, ativo: true, publicado: true },
  { id: 6, nome: "Caixinha de Som Bluetooth", categoriaId: 3, preco: 129.9, ativo: true, publicado: true },
  { id: 7, nome: "Smartwatch Série 9", categoriaId: 4, preco: 189.9, ativo: true, publicado: true },
  { id: 8, nome: "Galaxy A15 128GB", categoriaId: 2, preco: 999, ativo: true, publicado: true },
  { id: 9, nome: "Redmi 13C 256GB", categoriaId: 2, preco: 899, ativo: true, publicado: true },
];

const vendasDemo: VendaResumo[] = [];
const clis: Cliente[] = [
  { id: 1, nome: "Maria Souza", whatsapp: "89999991111", consentimento: true },
  { id: 2, nome: "João Pereira", whatsapp: "89988882222", consentimento: true },
  { id: 3, nome: "Ana Lima", whatsapp: null, consentimento: false },
];

const aps: (Aparelho & { clienteId: number })[] = [
  { id: 1, clienteId: 1, marca: "Samsung", modelo: "A15" },
  { id: 2, clienteId: 2, marca: "Motorola", modelo: "G54" },
];

let proximoId = 100;
const novoId = () => ++proximoId;

const gars: (Garantia & { descricaoCliente?: string })[] = [
  { id: 1, codigo: "K7M2QX4P", descricao: "Troca de tela", clienteId: 1, inicio: somarDias(hoje, -80), fim: somarDias(hoje, 10), status: "VENCENDO" },
  { id: 2, codigo: "H9T3WD6N", descricao: "Caixinha de Som Bluetooth", clienteId: 2, inicio: somarDias(hoje, -30), fim: somarDias(hoje, 150), status: "VIGENTE" },
  { id: 3, codigo: "R4B8ZC2V", descricao: "Troca de bateria", clienteId: 3, inicio: somarDias(hoje, -120), fim: somarDias(hoje, -30), status: "VENCIDA" },
];
const avisadas = new Set<number>();

const ords: (Ordem & { itens: { valor: number }[] })[] = [
  { id: 1, clienteId: 2, aparelhoId: 2, defeito: "Não carrega", status: "ORCAMENTO", total: 0, entregueEm: null, itens: [] },
];

const lancs: Lancamento[] = [
  { id: 1, tipo: "ENTRADA", descricao: "Venda #1", valor: 85, data: hoje, origem: "VENDA", origemId: 1 },
  { id: 2, tipo: "SAIDA", descricao: "Compra de películas", valor: 120, data: hoje, origem: "MANUAL", origemId: null, categoria: "Mercadoria" },
  { id: 3, tipo: "SAIDA", descricao: "Aluguel da loja", valor: 1500, data: hoje, origem: "MANUAL", origemId: null, pago: false, categoria: "Aluguel" },
];

const status = (fim: string): StatusGarantia => {
  const d = diasAte(fim);
  return d < 0 ? "VENCIDA" : d <= lojaDemo.diasAvisoGarantia ? "VENCENDO" : "VIGENTE";
};

const espera = <T>(v: T): Promise<T> => Promise.resolve(structuredClone(v));
const sessao = { logado: false };

function gerarGarantia(descricao: string, clienteId: number, categoria: Categoria, dias: number | undefined) {
  const prazo = dias ?? categoria.garantiaDias;
  if (prazo <= 0) return null;
  const g: Garantia = {
    id: novoId(),
    codigo: Math.random().toString(36).slice(2, 10).toUpperCase().replace(/[01OIL]/g, "X"),
    descricao,
    clienteId,
    inicio: hoje,
    fim: somarDias(hoje, prazo),
    status: "VIGENTE",
  };
  gars.push(g);
  return g;
}

const equipeDemo: Usuario[] = [
  { id: 1, nome: "Marcos Felipe", login: "dono", papel: "DONO", ativo: true },
  { id: 2, nome: "Carlos (técnico)", login: "carlos", papel: "TECNICO", ativo: true },
  { id: 3, nome: "Ana (balcão)", login: "ana", papel: "ATENDENTE", ativo: true },
];
const camps: Campanha[] = [];
const destDemo = new Map<number, DestinatarioDisparo[]>();
const tarefasDemo: Tarefa[] = [];
const metasDemo: Meta[] = [];
const chatDemo: MensagemEquipe[] = [];
const gruposDemo: import("./tipos").GrupoChat[] = [];
let atual = equipeDemo[0];
const menuDemo: import("./menu").ConfigItem[] = [];
const movimentosDemo: import("./tipos").MovimentoEstoque[] = [];
const modelosPropostaDemo: import("./tipos").ModeloProposta[] = [];
const chamadosDemo: import("./tipos").Chamado[] = [];
// regra da campanha: só cliente com WhatsApp que aceitou receber (LGPD)
const publico = () => clis.filter((c) => c.whatsapp && c.consentimento);

// ---- Atendimentos (CRM Kanban) em demonstração: clientes e conversas fictícios ----
const dois = (n: number) => String(n).padStart(2, "0");
/** Data e hora local no formato da API (AAAA-MM-DDTHH:MM:SS). */
const localISO = (d: Date) => `${iso(d)}T${dois(d.getHours())}:${dois(d.getMinutes())}:${dois(d.getSeconds())}`;
const agoraISO = (minutosAtras = 0) => localISO(new Date(Date.now() - minutosAtras * 60_000));

const CORES_K = ["#4b5563", "#4b5563", "#f97316", "#2563eb", "#2563eb", "#16a34a", "#84cc16", "#16a34a", "#7c3aed", "#f97316", "#a3a635", "#dc2626"];
const funisK: FunilKanban[] = [{ id: 1, nome: "Atendimento" }];
const colunasK = [
  "Novo lead",
  "Em atendimento (IA)",
  "Orçamento enviado",
  "Agendado",
  "Na loja / em análise",
  "Pronto para retirada",
  "Retirado / venda fechada",
  "Pós-venda",
  "Garantia",
  "Suporte",
  "Não qualificado",
  "Não fechado",
].map((nome, i) => ({ id: 200 + i, funilId: 1, nome, info: null as string | null, posicao: i + 1, cor: CORES_K[i] as string | null, unidadeId: null as number | null }));
const tagsK: TagKanban[] = [
  { id: 1, nome: "Oficial", cor: "#2563eb" },
  { id: 2, nome: "Lead Quente", cor: "#dc2626" },
  { id: 3, nome: "Lead Morno", cor: "#f59e0b" },
  { id: 4, nome: "Lead Frio", cor: "#0ea5e9" },
  { id: 5, nome: "IA Pausada", cor: "#7c3aed" },
  { id: 6, nome: "Não qualificado", cor: "#6b7280" },
  { id: 7, nome: "Não fechado", cor: "#374151" },
  { id: 8, nome: "Suporte", cor: "#d97706" },
  { id: 9, nome: "Agendado", cor: "#6366f1" },
  { id: 10, nome: "Loja 1 (exemplo)", cor: "#6366f1" },
  { id: 11, nome: "Loja 2 (exemplo)", cor: "#6366f1" },
  { id: 12, nome: "Retirado em loja", cor: "#16a34a" },
];
const TAG_IA_PAUSADA = 5;

type ConversaDemo = { id: number; nome: string; whatsapp: string; iaPausada: boolean; aguardandoHumano: boolean; naoLida: boolean; itens: ItemTimeline[]; favorita?: boolean; arquivada?: boolean };
type CardDemo = { id: number; conversaId: number; colunaId: number; valor: number | null; resumo: string | null; atualizadoEm: string; posicao: number | null; responsavel: string | null; tags: number[]; campos: Record<string, string> };
const convsK: ConversaDemo[] = [];
const cardsK: CardDemo[] = [];

function itemK(conv: ConversaDemo, autor: ItemTimeline["autor"], texto: string, minutosAtras = 0) {
  conv.itens.push({
    id: novoId(),
    tipo: autor === "SISTEMA" ? "EVENTO" : "TEXTO",
    direcao: autor === "CLIENTE" ? "ENTRADA" : autor === "SISTEMA" ? "SISTEMA" : "SAIDA",
    autor,
    texto,
    midiaUrl: null,
    contextoWamid: null,
    criadaEm: agoraISO(minutosAtras),
  });
}

function leadK(nome: string, whatsapp: string, coluna: number, o: { valor?: number; resumo?: string; tags?: number[]; campos?: Record<string, string>; iaPausada?: boolean; responsavel?: string; naoLida?: boolean; conversa: [ItemTimeline["autor"], string, number][] }) {
  const conv: ConversaDemo = { id: novoId(), nome, whatsapp, iaPausada: o.iaPausada ?? false, aguardandoHumano: false, naoLida: false, itens: [] };
  itemK(conv, "SISTEMA", "Lead criado", (o.conversa[0]?.[2] ?? 0) + 1);
  o.conversa.forEach(([autor, texto, min]) => itemK(conv, autor, texto, min));
  convsK.push(conv);
  const ultima = conv.itens[conv.itens.length - 1];
  conv.naoLida = o.naoLida ?? ultima.autor === "CLIENTE";
  cardsK.push({ id: novoId(), conversaId: conv.id, colunaId: colunasK[coluna].id, valor: o.valor ?? null, resumo: o.resumo ?? null, atualizadoEm: ultima.criadaEm, posicao: null, responsavel: o.responsavel ?? null, tags: o.tags ?? [], campos: o.campos ?? {} });
}

leadK("Pedro Lima", "89990000001", 0, { conversa: [["CLIENTE", "Bom dia, tem película pro iPhone 11?", 3]] });
leadK("Maria Souza", "89990000002", 1, {
  resumo: "Tela do Samsung A54 quebrou. A agente confirmou o problema e vai perguntar qual loja fica mais perto.",
  campos: { "Tipo de equipamento": "Celular" },
  tags: [4],
  conversa: [
    ["CLIENTE", "Oi! Quebrei a tela do meu Samsung A54, vocês consertam?", 9],
    ["IA", "Oi, Maria! Consertamos sim 😊 Entendi: a tela do A54 quebrou, certo?", 8],
    ["CLIENTE", "Isso mesmo, caiu no chão", 6],
  ],
});
leadK("João Pereira", "89990000003", 3, {
  resumo: "Moto G54 não carrega. Aceitou o diagnóstico gratuito e agendou na loja.",
  campos: { "Tipo de equipamento": "Celular", "Data de agendamento": "amanhã às 10:00" },
  tags: [2],
  conversa: [
    ["CLIENTE", "Meu Moto G54 parou de carregar", 120],
    ["IA", "Entendi, João! O G54 não carrega, certo?", 119],
    ["CLIENTE", "Isso", 118],
    ["IA", "Se você pudesse ter um diagnóstico gratuito com técnico experiente, faria sentido pra você?", 117],
    ["CLIENTE", "Faz sim", 115],
    ["IA", "Tenho 2 vagas: amanhã às 10:00 ou às 11:00. Qual fica melhor?", 114],
    ["CLIENTE", "10:00", 110],
    ["IA", "Pronto, João! Agendado para amanhã às 10:00. Vou te lembrar antes 😉", 109],
  ],
});
leadK("Ana Lima", "89990000004", 2, {
  valor: 180,
  resumo: "Troca de bateria do iPhone XR. Orçamento enviado, aguardando resposta.",
  campos: { "Tipo de equipamento": "Celular" },
  tags: [3],
  conversa: [
    ["CLIENTE", "Quanto fica a bateria do iPhone XR?", 300],
    ["IA", "Pela tabela da loja a troca de bateria do XR fica em R$ 180,00 😊", 299],
  ],
});
leadK("Carlos Mendes", "89990000005", 9, {
  iaPausada: true,
  resumo: "Voltou com o aparelho dando problema depois do conserto.",
  tags: [TAG_IA_PAUSADA],
  conversa: [
    ["CLIENTE", "O aparelho voltou a dar problema", 40],
    ["SISTEMA", "IA pausada: Ana (balcão) assumiu o atendimento", 39],
    ["EQUIPE", "Oi Carlos, já vou ver isso pra você.", 38],
  ],
});
leadK("Paula Rocha", "89990000006", 6, {
  valor: 250,
  resumo: "Troca de tela do Redmi 13C entregue.",
  conversa: [
    ["CLIENTE", "Já posso buscar meu celular?", 1500],
    ["EQUIPE", "Pode sim, Paula! Está pronto.", 1490],
  ],
});

// ~30 cards de exemplo espalhados pelo funil, com tags, valores, campos e responsáveis (tudo fictício)
{
  const nomes = ["Carla Dias", "Rafael Souza", "Imobiliária Gomes", "Tiago Brandão", "Luana Prado", "Car Center", "Débora Nunes", "Marcelo Ramos", "Cassiane Maués", "Denise Lopes", "Júlio Cardoso", "Patrícia Leal",
    "Fábio Teixeira", "Aline Moura", "Gustavo Reis", "Renata Faria", "Otávio Pinto", "Sônia Barros", "Vitor Camargo", "Helena Duarte", "Bruno Ávila", "Larissa Melo", "Eduardo Costa", "Priscila Vaz", "Sandro Peixoto", "Bianca Rocha"];
  const equip = ["celular", "notebook", "tablet", "videogame"];
  const defeitos = ["tela quebrada", "não liga", "bateria", "não carrega", "tela com líquido"];
  // coluna (índice em colunasK), tag da etapa, valor típico
  const plano: [number, number | null, number | null][] = [
    [0, null, null], [0, null, null], [1, null, null], [1, null, null], [2, null, 180], [2, null, 240], [3, 9, null], [3, 9, null], [3, 9, null], [3, 9, null], [3, 9, null],
    [4, null, 350], [5, null, 280], [5, null, 199.9], [6, 12, 699], [6, 12, 450], [6, 12, 120], [7, null, 320], [8, null, null], [9, 8, null], [9, 8, null], [9, 8, null], [10, 6, null], [10, 6, null], [10, 6, null], [11, 7, null],
  ];
  plano.forEach(([col, tagEtapa, valor], i) => {
    const temp = [2, 3, 4][i % 3];
    const loja = 10 + (i % 2);
    leadK(nomes[i], `55899${String(10000000 + i * 193).padStart(8, "0")}`, col, {
      valor: valor ?? undefined,
      resumo: `O cliente procurou a loja por causa de ${defeitos[i % defeitos.length]} no ${equip[i % equip.length]}.`,
      tags: [1, temp, loja, ...(tagEtapa ? [tagEtapa] : [])],
      campos: { "Tipo de equipamento": equip[i % equip.length], ...(col === 3 ? { "Data de agendamento": "sexta, 26" } : {}), Modelo: "Modelo de exemplo", Defeito: defeitos[i % defeitos.length] },
      responsavel: i % 4 === 0 ? "Bruno" : i % 5 === 0 ? "Gabriela" : undefined,
      naoLida: i % 6 === 0,
      conversa: [["CLIENTE", "Oi, preciso de ajuda com o meu aparelho", 20 + i * 37], ["IA", "Oi! Já te ajudo 😊", 19 + i * 37]],
    });
  });
}

const cardK = (c: CardDemo): CardKanban => {
  const v = convsK.find((x) => x.id === c.conversaId)!;
  return {
    id: c.id,
    ticket: c.id,
    conversaId: v.id,
    nome: v.nome,
    whatsapp: v.whatsapp,
    valor: c.valor,
    resumo: c.resumo,
    atualizadoEm: c.atualizadoEm,
    iaPausada: v.iaPausada,
    aguardandoHumano: v.aguardandoHumano,
    naoLida: v.naoLida,
    responsavel: c.responsavel,
    posicao: c.posicao,
    tags: c.tags.map((id) => tagsK.find((t) => t.id === id)!),
    campos: { ...c.campos },
    favorita: !!v.favorita,
    arquivada: !!v.arquivada,
  };
};
const buscarCardK = (id: number) => {
  const c = cardsK.find((x) => x.id === id);
  if (!c) throw new ErroApi(404, "Card não encontrado.");
  return c;
};
const buscarConvK = (id: number) => {
  const c = convsK.find((x) => x.id === id);
  if (!c) throw new ErroApi(404, "Conversa não encontrada.");
  return c;
};
const ultimaK = (conv: ConversaDemo) => conv.itens[conv.itens.length - 1]?.criadaEm ?? "";
const conversaK = (v: ConversaDemo): ConversaKanban => {
  const ultimaDoCliente = [...v.itens].reverse().find((i) => i.autor === "CLIENTE");
  const expira = ultimaDoCliente ? localISO(new Date(new Date(ultimaDoCliente.criadaEm).getTime() + 24 * 3_600_000)) : null;
  return { id: v.id, nome: v.nome, whatsapp: v.whatsapp, iaPausada: v.iaPausada, aguardandoHumano: v.aguardandoHumano, janelaExpiraEm: expira, janelaAberta: !!expira && expira > agoraISO() };
};
const tocarK = (c: CardDemo) => {
  c.atualizadoEm = agoraISO();
};

// ---- Agente de IA e cadastros do atendimento em demonstração: tudo de exemplo ----
// demonstração de venda: a agente aparece ligada, respondendo sozinha
const configDemo: ConfigAgente = { ativa: true, modo: "AUTOMATICO", nomeAgente: "Assistente MarcosLab", avisaAssistenteVirtual: true, orcamentoDireto: false, pilotoForaDoHorario: true };
const unidadesDemo: UnidadeLoja[] = [
  { id: 301, nome: "Loja 1 (exemplo)", endereco: "Endereço de exemplo, 100", referencia: "ponto de referência de exemplo", estacionamento: null, mapaUrl: null, ativa: true },
  { id: 302, nome: "Loja 2 (exemplo)", endereco: "Outro endereço de exemplo, 50", referencia: null, estacionamento: null, mapaUrl: null, ativa: true },
];
const regrasDemo: Record<number, RegraVagaLoja[]> = {
  301: [1, 2, 3, 4, 5].map((dia) => ({ id: novoId(), diaSemana: dia, inicio: "08:00", fim: "18:00", duracaoMin: 30, vagas: 1 })),
  302: [1, 2, 3, 4, 5].map((dia) => ({ id: novoId(), diaSemana: dia, inicio: "08:00", fim: "18:00", duracaoMin: 30, vagas: 1 })),
};
const precosDemo: PrecoLoja[] = [{ id: 401, servico: "Troca de tela", modelo: "Modelo de exemplo", unidadeId: null, valorMin: 150, valorMax: 250, observacao: "confirmado na bancada" }];
const artigosDemo: ArtigoLoja[] = [
  { id: 501, tipoAparelho: "Celular", defeito: "Tela com líquido", titulo: "Líquido na tela", texto: "Líquido na tela costuma exigir troca completa. Uma avaliação rápida evita que o defeito piore." },
];
const midiasDemo: MidiaLoja[] = [];
const modelosDemo: ModeloMeta[] = [
  { chave: "reengajamento", descricao: "Cliente parou de responder", corpo: "Oi {{1}}! Ainda posso te ajudar com o seu aparelho? É só responder por aqui 😊", botoes: null, nomeMeta: null, aprovado: false },
  { chave: "lembrete_dia_anterior", descricao: "Lembrete na véspera do diagnóstico", corpo: "Oi {{1}}! Amanhã às {{2}} temos o seu diagnóstico na {{3}}. Está tudo certo?", botoes: "Confirmado|Preciso remarcar", nomeMeta: null, aprovado: false },
  { chave: "lembrete_proximo", descricao: "Lembrete perto do horário", corpo: "Oi {{1}}! Seu diagnóstico na {{2}} é hoje às {{3}}. Te esperamos!", botoes: null, nomeMeta: null, aprovado: false },
  { chave: "no_show", descricao: "Cliente não apareceu", corpo: "Oi {{1}}, aconteceu algo? Quer reagendar o seu diagnóstico?", botoes: "Reagendar|Desistir", nomeMeta: null, aprovado: false },
  { chave: "pos_venda", descricao: "Depois da retirada do aparelho", corpo: "Oi {{1}}! Tudo certo com o seu aparelho? Se puder, conta pra gente como foi: {{2}}", botoes: null, nomeMeta: null, aprovado: false },
];
const estoqueDemo: EstoqueLinha[] = [{ produtoId: 1, unidadeId: 301, quantidade: 12 }];

// a conversa da Maria já tem respostas da agente esperando aprovação (modo sombra)
{
  const maria = convsK.find((v) => v.nome === "Maria Souza");
  if (maria) {
    itemK(maria, "IA", "Temos 2 lojas: 1) Loja 1 (exemplo) 2) Loja 2 (exemplo). Qual fica mais perto de você?", 0);
    maria.itens[maria.itens.length - 1].status = "RASCUNHO";
  }
}

const mudarRascunhos = (conversaId: number, para: "ENVIADA" | "DESCARTADA") => {
  const v = buscarConvK(conversaId);
  let n = 0;
  for (const i of v.itens) {
    if (i.status === "RASCUNHO") {
      i.status = para;
      if (para === "ENVIADA") i.criadaEm = agoraISO();
      n++;
    }
  }
  return n;
};

let estadoWhatsDemo = "open";

// ---------- ciclo da OS na demonstração (spec 006) ----------
const servicosDemo: Servico[] = [
  { id: 501, nome: "Troca de tela", preco: 80, prazoDias: 1, garantiaDias: 90, ativo: true },
  { id: 502, nome: "Troca de bateria", preco: 50, prazoDias: 1, garantiaDias: 90, ativo: true },
  { id: 503, nome: "Diagnóstico", preco: 0, prazoDias: 0, garantiaDias: 0, ativo: true },
];
type CicloDemo = {
  codigo: string;
  dados: { tecnico: string | null; numeroSerie: string | null; observacoes: string | null; abertaEm: string; dataPrevista: string | null; dataTermino: string | null };
  opcoes: OpcaoVista[];
  fotos: (FotoResumo & { url: string })[];
  eventos: { tipo: string; texto: string; em: string }[];
  forma: FormaPagamento | null;
  recibo: string | null;
  situacaoDesde: string;
};
const ciclos = new Map<number, CicloDemo>();
const origem = () => (typeof window === "undefined" ? "" : window.location.origin);
function ciclo(id: number): CicloDemo {
  let c = ciclos.get(id);
  if (!c) {
    c = { codigo: `demo${String(id).padStart(18, "0")}`, dados: { tecnico: null, numeroSerie: null, observacoes: null, abertaEm: agoraISO(), dataPrevista: null, dataTermino: null }, opcoes: [], fotos: [], eventos: [], forma: null, recibo: null, situacaoDesde: agoraISO() };
    ciclos.set(id, c);
  }
  return c;
}
function ordemDemo(id: number) {
  const o = ords.find((x) => x.id === id);
  if (!o) throw new ErroApi(404, "Ordem de serviço não encontrada.");
  return o;
}
function mudarDemo(id: number, para: StatusOrdem) {
  const o = ordemDemo(id);
  if (!PODE_IR[o.status].includes(para)) throw new ErroApi(409, `A ordem está em ${NOME_STATUS[o.status]} e não pode ir para ${NOME_STATUS[para]}.`);
  o.status = para;
  const c = ciclo(id);
  c.situacaoDesde = agoraISO();
  c.eventos.push({ tipo: "SITUACAO", texto: NOME_STATUS[para], em: agoraISO() });
}
function listarDemo(o: (typeof ords)[number]): Ordem {
  const { itens, ...resto } = o;
  const ap = aps.find((a) => a.id === o.aparelhoId);
  return {
    ...resto,
    numero: `OS-${String(o.id).padStart(5, "0")}`,
    tecnico: ciclo(o.id).dados.tecnico,
    dataPrevista: ciclo(o.id).dados.dataPrevista,
    abertaEm: ciclo(o.id).dados.abertaEm,
    dataTermino: ciclo(o.id).dados.dataTermino,
    total: itens.reduce((s, i) => s + i.valor, 0),
    situacaoDesde: ciclo(o.id).situacaoDesde,
    cliente: clis.find((c) => c.id === o.clienteId)?.nome ?? null,
    aparelho: ap ? `${ap.marca} ${ap.modelo}` : null,
  };
}
function detalheDemo(id: number): Promise<DetalheOrdem> {
  const o = ordemDemo(id);
  const c = ciclo(id);
  return espera({
    ordem: listarDemo(o),
    dados: c.dados,
    opcoes: c.opcoes,
    fotos: c.fotos.map((f) => ({ id: f.id, tipo: f.tipo, criadaEm: f.criadaEm })),
    eventos: c.eventos,
    linkPublico: `${origem()}/os/${c.codigo}`,
    linkRecibo: c.recibo ? `${origem()}/recibo/${c.recibo}` : null,
    formaPagamento: c.forma,
    condicoes: "O aparelho deve ser retirado em até 90 dias depois de pronto. A garantia cobre só a peça e o serviço feitos.",
    pagamentos: [],
    notas: [],
  });
}
function publicaDemo(codigo: string): OsPublica {
  const achado = [...ciclos.entries()].find(([, c]) => c.codigo === codigo);
  // na demonstração, link desconhecido mostra a primeira OS (o estado fica só nesta aba do navegador)
  const id = achado ? achado[0] : ords[0].id;
  const o = ordemDemo(id);
  const c = ciclo(id);
  const ap = aps.find((a) => a.id === o.aparelhoId);
  return {
    numero: `OS-${String(id).padStart(5, "0")}`,
    loja: lojaDemo.nome,
    endereco: lojaDemo.endereco,
    horario: "segunda a sexta, das 8h às 12h e das 14h às 18h; sábado, das 8h às 12h",
    aparelho: ap ? `${ap.marca} ${ap.modelo}` : null,
    defeito: o.defeito,
    situacao: o.status,
    situacaoTexto: NOME_STATUS[o.status],
    podeDecidir: o.status === "AGUARDANDO_APROVACAO",
    opcoes: c.opcoes
      .filter((x) => o.status === "AGUARDANDO_APROVACAO" || x.aprovada)
      .map((x) => ({
        id: x.id,
        nome: x.nome,
        total: x.total,
        prazoDias: x.prazoDias,
        garantiaDias: x.garantiaDias,
        aprovada: x.aprovada,
        explicacao: x.explicacao,
        prontoAte: somarDias(hoje, x.prazoDias),
        itens: x.itens.map((i) => ({ descricao: i.descricao, quantidade: i.quantidade, valor: i.total })),
      })),
    linhaDoTempo: c.eventos.filter((e) => ["SITUACAO", "APROVACAO", "RECUSA"].includes(e.tipo)).map((e) => ({ texto: e.texto, em: e.em })),
    condicoes: "O aparelho deve ser retirado em até 90 dias depois de pronto.",
    fotosEntrada: c.fotos.filter((f) => f.tipo === "ENTRADA").map((f) => f.id),
    linkRecibo: c.recibo ? `/recibo/${c.recibo}` : null,
    entrada: c.dados.abertaEm.slice(0, 10),
    dataPrevista: c.dados.dataPrevista,
  };
}
function decidirDemo(id: number, opcaoId: number | null, aprovar: boolean, quem: string) {
  const o = ordemDemo(id);
  const c = ciclo(id);
  if (o.status === "ORCAMENTO") o.status = "AGUARDANDO_APROVACAO";
  if (o.status !== "AGUARDANDO_APROVACAO") throw new ErroApi(409, "Esse orçamento já foi respondido.");
  if (aprovar) {
    const op = c.opcoes.find((x) => x.id === opcaoId);
    if (!op) throw new ErroApi(400, "Escolha uma das opções do orçamento.");
    op.aprovada = true;
    c.dados.dataPrevista = somarDias(hoje, op.prazoDias);
    o.itens = op.itens.map((i) => ({ valor: i.total, descricao: i.descricao, categoriaId: cats[0].id, dias: op.garantiaDias })) as typeof o.itens;
    mudarDemo(id, "APROVADO");
    c.eventos.push({ tipo: "APROVACAO", texto: `Orçamento aprovado (${op.nome}) por ${quem}`, em: agoraISO() });
  } else {
    mudarDemo(id, "RECUSADO");
    c.eventos.push({ tipo: "RECUSA", texto: `Orçamento recusado por ${quem}`, em: agoraISO() });
  }
}

export const demo: Dados = {
  modoDemo: true,
  async entrar() {
    sessao.logado = true;
  },
  sair() {
    sessao.logado = false;
  },
  logado: () => sessao.logado,
  lojaPublica: () => espera(lojaDemo),
  loja: () => espera(lojaDemo),
  async salvarLoja(l) {
    Object.assign(lojaDemo, l);
    return structuredClone(lojaDemo);
  },
  categorias: () => espera(cats),
  categoriasPublicas: () => espera(cats),
  async salvarCategoria(c) {
    if (c.garantiaDias < 0) throw new ErroApi(400, "O prazo não pode ser negativo.");
    const existente = c.id ? cats.find((x) => x.id === c.id) : undefined;
    if (existente) Object.assign(existente, c);
    else cats.push({ ...c, id: novoId() });
    return structuredClone(existente ?? cats[cats.length - 1]);
  },
  clientes: (q) => {
    const t = q.trim().toLowerCase();
    const d = q.replace(/\D/g, "");
    return espera(clis.filter((c) => !t || c.nome.toLowerCase().includes(t) || (d && c.whatsapp?.includes(d))));
  },
  async criarCliente(c) {
    const novo: Cliente = { ...c, id: novoId(), nome: c.nome.trim(), whatsapp: c.whatsapp?.replace(/\D/g, "") || null, consentimento: c.consentimento, tipo: c.tipo ?? "CLIENTE", criadoEm: new Date().toISOString() };
    clis.push(novo);
    return structuredClone(novo);
  },
  async editarCliente(id, c) {
    const ex = clis.find((x) => x.id === id);
    if (!ex) throw new ErroApi(404, "Cliente não encontrado.");
    Object.assign(ex, c, { whatsapp: c.whatsapp?.replace(/\D/g, "") || null });
    return structuredClone(ex);
  },
  aparelhos: (id) => espera(aps.filter((a) => a.clienteId === id)),
  async criarAparelho(id, a) {
    const novo = { id: novoId(), clienteId: id, ...a };
    aps.push(novo);
    return structuredClone(novo);
  },
  produtos: () => espera(prods),
  catalogo: () => espera(prods.filter((p) => p.ativo && p.publicado)),
  async salvarProduto(p) {
    const existente = p.id ? prods.find((x) => x.id === p.id) : undefined;
    if (existente) Object.assign(existente, p);
    else prods.push({ ...p, id: novoId() });
    return structuredClone(existente ?? prods[prods.length - 1]);
  },
  // na demonstração a planilha só é conferida: nada é gravado
  importarClientes: async (linhas, inicio) => ({ criados: linhas.filter((l) => l.nome?.trim()).length, atualizados: 0, ignorados: 0,
    erros: linhas.flatMap((l, i) => (l.nome?.trim() ? [] : [{ linha: inicio + i, motivo: "sem nome" }])) }),
  importarProdutos: async (linhas, inicio) => ({ criados: linhas.filter((l) => l.nome?.trim() && l.preco?.trim()).length, atualizados: 0, ignorados: 0,
    erros: linhas.flatMap((l, i) => (l.nome?.trim() && l.preco?.trim() ? [] : [{ linha: inicio + i, motivo: "sem nome ou preço" }])) }),
  async cancelarVenda(id, motivo) {
    const v = vendasDemo.find((x) => x.id === id);
    if (!v) throw new ErroApi(404, "Venda não encontrada.");
    if (v.situacao === "CANCELADA") throw new ErroApi(409, "Esta venda já foi cancelada.");
    Object.assign(v, { situacao: "CANCELADA", canceladaEm: new Date().toISOString(), motivoCancelamento: motivo.trim() });
    return structuredClone(v);
  },
  vendas: async (de, ate) => structuredClone(vendasDemo.filter((x) => (!de || x.criadaEm.slice(0, 10) >= de) && (!ate || x.criadaEm.slice(0, 10) <= ate)).reverse()),
  async vender(v) {
    if (v.itens.some((i) => i.qtd < 1)) throw new ErroApi(400, "A quantidade precisa ser 1 ou mais.");
    let total = 0;
    const geradas: { codigo: string; fim: string }[] = [];
    const id = novoId();
    for (const i of v.itens) {
      const p = prods.find((x) => x.id === i.produtoId)!;
      const c = cats.find((x) => x.id === p.categoriaId)!;
      total += p.preco * i.qtd;
      if ((i.diasGarantia ?? c.garantiaDias) > 0) {
        if (!v.clienteId) throw new ErroApi(400, `Informe o cliente: ${p.nome} tem garantia.`);
        const g = gerarGarantia(p.nome, v.clienteId, c, i.diasGarantia)!;
        geradas.push({ codigo: g.codigo, fim: g.fim });
      }
    }
    lancs.push({ id: novoId(), tipo: "ENTRADA", descricao: `Venda #${id}`, valor: total, data: hoje, origem: "VENDA", origemId: id });
    vendasDemo.push({
      id, criadaEm: new Date().toISOString(), clienteId: v.clienteId ?? null, clienteNome: clis.find((c) => c.id === v.clienteId)?.nome ?? null,
      formaPagamento: v.formaPagamento, total, codigoRecibo: null,
      itens: v.itens.map((i) => { const p = prods.find((x) => x.id === i.produtoId)!; return { nome: p.nome, qtd: i.qtd, precoUnit: p.preco }; }),
    });
    return { id, total, garantias: geradas };
  },
  ordens: () => espera(ords.map(listarDemo)),
  async abrirOrdem(o) {
    const nova = { id: novoId(), ...o, status: "RECEBIDO" as const, total: 0, entregueEm: null, itens: [] };
    ords.push(nova);
    return structuredClone(nova);
  },
  async itemDeOrdem(id, i) {
    const o = ords.find((x) => x.id === id)!;
    if (o.status === "ENTREGUE") throw new ErroApi(409, "A ordem já foi entregue e não pode mais mudar.");
    (o as unknown as { itens: { valor: number; descricao: string; categoriaId: number; dias?: number }[] }).itens.push({
      valor: i.valor,
      descricao: i.descricao,
      categoriaId: i.categoriaId,
      dias: i.diasGarantia,
    });
    return structuredClone({ ...o, total: o.itens.reduce((s, x) => s + x.valor, 0) });
  },
  async statusDaOrdem(id, novo) {
    const o = ords.find((x) => x.id === id)!;
    if (!PODE_IR[o.status].includes(novo)) {
      throw new ErroApi(409, `A ordem está em ${NOME_STATUS[o.status]} e não pode ir para ${NOME_STATUS[novo]}.`);
    }
    o.status = novo;
    if (novo === "ENTREGUE") {
      o.entregueEm = hoje;
      const itens = o.itens as unknown as { valor: number; descricao: string; categoriaId: number; dias?: number }[];
      itens.forEach((i) => gerarGarantia(i.descricao, o.clienteId, cats.find((c) => c.id === i.categoriaId)!, i.dias));
      const total = itens.reduce((s, i) => s + i.valor, 0);
      lancs.push({ id: novoId(), tipo: "ENTRADA", descricao: `Ordem de serviço #${id}`, valor: total, data: hoje, origem: "ORDEM", origemId: id });
    }
    return structuredClone({ ...o, total: o.itens.reduce((s, x) => s + x.valor, 0) });
  },
  garantias: () => espera(gars.map((g) => ({ ...g, status: status(g.fim) })).sort((a, b) => b.fim.localeCompare(a.fim))),
  async lembretes() {
    const lista = gars.filter((g) => {
      const d = diasAte(g.fim);
      return d >= 0 && d <= lojaDemo.diasAvisoGarantia && !avisadas.has(g.id) && g.clienteId;
    });
    return lista.map((g) => {
      const c = clis.find((x) => x.id === g.clienteId)!;
      const [, m, d] = g.fim.split("-");
      const mensagem = `Olá, ${c.nome}! A garantia do seu ${g.descricao} vence em ${d}/${m}. Qualquer problema, é só chamar a ${lojaDemo.nome}.`;
      const fone = c.whatsapp ? (c.whatsapp.startsWith("55") && c.whatsapp.length >= 12 ? c.whatsapp : `55${c.whatsapp}`) : null;
      return {
        garantiaId: g.id,
        clienteId: c.id,
        clienteNome: c.nome,
        whatsapp: c.whatsapp,
        descricao: g.descricao,
        fim: g.fim,
        mensagem,
        link: fone ? `https://wa.me/${fone}?text=${encodeURIComponent(mensagem)}` : null,
        semTelefone: !c.whatsapp,
      };
    });
  },
  async marcarEnviado(garantiaId) {
    avisadas.add(garantiaId);
  },
  lancamentos: (mes) => espera(lancs.filter((l) => l.data.startsWith(mes))),
  lancamentosPeriodo: (de, ate) => espera(lancs.filter((l) => l.data >= de && l.data <= ate)),
  async resumoPeriodo(de, ate) {
    const r = await demo.resumo("");
    const l = lancs.filter((x) => x.data >= de && x.data <= ate);
    const soma = (tipo: string, pago: boolean) => l.filter((x) => x.tipo === tipo && (x.pago ?? true) === pago).reduce((s, x) => s + x.valor, 0);
    return { ...r, mes: `${de}/${ate}`, entradas: soma("ENTRADA", true), saidas: soma("SAIDA", true), saldo: soma("ENTRADA", true) - soma("SAIDA", true),
      aReceber: soma("ENTRADA", false), aPagar: soma("SAIDA", false) };
  },
  async painelWhatsapp(de, ate) {
    const porDia: { dia: string; conversas: number; recebidas: number; enviadas: number }[] = [];
    for (let d = new Date(de + "T12:00:00"); d.toISOString().slice(0, 10) <= ate; d.setDate(d.getDate() + 1)) {
      const n = d.getDate() % 5;
      porDia.push({ dia: d.toISOString().slice(0, 10), conversas: n, recebidas: n * 3, enviadas: n * 4 });
    }
    const soma = (k: "conversas" | "recebidas" | "enviadas") => porDia.reduce((s, x) => s + x[k], 0);
    return espera({ de, ate, conversas: soma("conversas"), recebidas: soma("recebidas"), enviadas: soma("enviadas"), clientesQueEscreveram: soma("conversas"),
      respondidas: soma("conversas"), primeiraRespostaMediaSeg: 42, aguardando: 1, porDia });
  },
  async resumo(mes) {
    const l = lancs.filter((x) => x.data.startsWith(mes));
    const soma = (tipo: string, pago: boolean) => l.filter((x) => x.tipo === tipo && (x.pago ?? true) === pago).reduce((s, x) => s + x.valor, 0);
    const entradas = soma("ENTRADA", true);
    const saidas = soma("SAIDA", true);
    return { mes, entradas, saidas, saldo: entradas - saidas, aReceber: soma("ENTRADA", false), aPagar: soma("SAIDA", false),
      atrasadas: lancs.filter((x) => x.pago === false && x.data < hoje).length };
  },
  async lancar(l) {
    const pago = l.pago ?? true;
    const novo: Lancamento = { id: novoId(), ...l, pago, pagoEm: pago ? l.data : null, origem: "MANUAL", origemId: null };
    lancs.push(novo);
    return structuredClone(novo);
  },
  async editarLancamento(id, l) {
    const x = lancs.find((y) => y.id === id)!;
    if (x.origem !== "MANUAL") throw new ErroApi(409, "Lançamento de venda ou ordem de serviço: altere pela origem.");
    Object.assign(x, l, { pago: l.pago ?? true, pagoEm: (l.pago ?? true) ? x.pagoEm ?? l.data : null });
    return structuredClone(x);
  },
  async pagarLancamento(id, pago) {
    const x = lancs.find((y) => y.id === id)!;
    x.pago = pago;
    x.pagoEm = pago ? hoje : null;
    return structuredClone(x);
  },
  async excluirLancamento(id) {
    const i = lancs.findIndex((y) => y.id === id);
    if (lancs[i].origem !== "MANUAL") throw new ErroApi(409, "Lançamento de venda ou ordem de serviço: altere pela origem.");
    lancs.splice(i, 1);
  },
  async consultar(codigo, ultimos4) {
    const g = gars.find((x) => x.codigo === codigo.trim().toUpperCase());
    const c = g && clis.find((x) => x.id === g.clienteId);
    if (!g || !c?.whatsapp || !c.whatsapp.endsWith(ultimos4)) {
      throw new ErroApi(404, "Garantia não encontrada. Confira o código e os 4 últimos dígitos do telefone.");
    }
    return { item: g.descricao, fim: g.fim, status: status(g.fim) };
  },
  eu: () => espera(atual),
  trocarPerfil(login) {
    atual = equipeDemo.find((u) => u.login === login && u.ativo) ?? atual;
  },
  equipe: () => espera(equipeDemo),
  async salvarUsuario({ senha: _senha, ...u }) {
    if (equipeDemo.some((x) => x.login === u.login && x.id !== u.id)) throw new ErroApi(409, "Esse login já está em uso.");
    const ex = u.id ? equipeDemo.find((x) => x.id === u.id) : undefined;
    if (!ex) {
      const novo: Usuario = { ...u, id: novoId() };
      equipeDemo.push(novo);
      return { ...novo };
    }
    const donos = equipeDemo.filter((x) => x.papel === "DONO" && x.ativo);
    if (ex.papel === "DONO" && (u.papel !== "DONO" || !u.ativo) && donos.length < 2) throw new ErroApi(400, "A loja precisa de pelo menos um dono ativo.");
    Object.assign(ex, u);
    if (atual.id === ex.id) atual = ex;
    return { ...ex };
  },
  publicoCampanha: () => espera(publico()),
  campanhas: () => espera([...camps].reverse()),
  async criarCampanha(c) {
    const aptos = new Set(publico().map((x) => x.id));
    if (!c.clienteIds.length || c.clienteIds.some((id) => !aptos.has(id))) throw new ErroApi(409, "Só dá para enviar para quem tem WhatsApp e aceitou receber mensagens.");
    const n = new Set(c.clienteIds).size;
    // demonstração: nada sai de verdade; o disparo fica como enviado
    const nova: Campanha = { id: novoId(), titulo: c.titulo, texto: c.texto, criadaEm: new Date().toISOString(), agendadaPara: c.agendarPara ?? null, destinatarios: n, pendentes: 0, enviados: n, falhas: 0, cancelados: 0 };
    camps.push(nova);
    destDemo.set(nova.id, [...new Set(c.clienteIds)].map((id) => ({ clienteId: id, nome: clis.find((x) => x.id === id)?.nome ?? null, status: "ENVIADO" as const, executarEm: nova.criadaEm, executadoEm: nova.criadaEm, detalhe: null })));
    return { ...nova };
  },
  destinatariosCampanha: async (id) => structuredClone(destDemo.get(id) ?? []),
  filaAutomatica: async () => [],
  chatEquipe: async (depois, com, grupo) => structuredClone(chatDemo.filter((m) => m.id > (depois ?? 0) && (m.grupoId ?? null) === (grupo ?? null)
    && (grupo ? true : (m.destinatarioLogin ?? null) === (com ?? null)))),
  async anexarChatEquipe() {
    throw new ErroApi(400, "Anexos funcionam só no painel real.");
  },
  urlAnexoEquipe: () => "#",
  gruposChat: async () => structuredClone(gruposDemo),
  async criarGrupoChat(nome, membros) {
    const g = { id: novoId(), nome, membros: [...membros, "loja"].map((l) => ({ login: l, nome: l })) };
    gruposDemo.push(g);
    return structuredClone(g);
  },
  async sairGrupoChat(id) {
    gruposDemo.splice(gruposDemo.findIndex((g) => g.id === id), 1);
  },
  pessoasChat: async () => [],
  trocarSenha: async () => { throw new ErroApi(409, "Na demonstração a senha não muda."); },
  modelosProposta: () => espera(modelosPropostaDemo),
  chamados: () => espera(chamadosDemo),
  async abrirChamado(c) {
    const agora = new Date().toISOString();
    const novo = { id: novoId(), numero: "", assunto: c.assunto, tela: c.tela ?? null, descricao: c.descricao, situacao: "ABERTO" as const, abertoPor: "loja",
      criadoEm: agora, atualizadoEm: agora, mensagens: [] };
    novo.numero = `CH-${String(novo.id).padStart(5, "0")}`;
    chamadosDemo.unshift(novo);
    return structuredClone(novo);
  },
  async responderChamado(id, texto) {
    const c = chamadosDemo.find((x) => x.id === id)!;
    c.mensagens.push({ id: novoId(), autor: "loja", texto, criadaEm: new Date().toISOString() });
    if (c.situacao === "RESOLVIDO") c.situacao = "EM_ANDAMENTO";
    return structuredClone(c);
  },
  async situacaoChamado(id, situacao) {
    const c = chamadosDemo.find((x) => x.id === id)!;
    c.situacao = situacao;
    return structuredClone(c);
  },
  async salvarModeloProposta(m) {
    const novo = { ...m, id: novoId() };
    modelosPropostaDemo.push(novo);
    return novo;
  },
  async excluirModeloProposta(id) {
    const i = modelosPropostaDemo.findIndex((m) => m.id === id);
    if (i >= 0) modelosPropostaDemo.splice(i, 1);
  },
  sessoes: () => espera([{ id: "demo000000000000", aparelho: "Este navegador", criadaEm: new Date().toISOString(), expiraEm: new Date(Date.now() + 7 * 864e5).toISOString(), atual: true }]),
  encerrarSessao: async () => undefined,
  sairDasOutras: async () => ({ encerradas: 0 }),
  atualizarPerfil: async (p) => {
    if (!p.nome.trim()) throw new ErroApi(400, "Informe o seu nome.");
    atual = { ...atual, nome: p.nome.trim(), email: p.email.trim() || null, telefone: p.telefone.replace(/\D/g, "") || null, cargo: p.cargo.trim() || null };
    const i = equipeDemo.findIndex((u) => u.id === atual.id);
    if (i >= 0) equipeDemo[i] = { ...equipeDemo[i], nome: atual.nome };
    return espera(atual);
  },
  propostaPublica: async () => { throw new ErroApi(404, "Proposta não encontrada."); },
  decidirProposta: async () => { throw new ErroApi(404, "Proposta não encontrada."); },
  async enviarChatEquipe(texto, para, grupo) {
    const m: MensagemEquipe = { id: novoId(), autorLogin: "dono", autorNome: "Dono da loja", texto, criadaEm: new Date().toISOString(),
      destinatarioLogin: grupo ? null : para ?? null, grupoId: grupo ?? null };
    chatDemo.push(m);
    return structuredClone(m);
  },
  // demonstração: propostas, contratos e notas ficam vazios (só existem com a API)
  propostas: async () => [],
  salvarProposta: async () => { throw new ErroApi(400, "Propostas só funcionam com a API ligada."); },
  recusarProposta: async () => { throw new ErroApi(400, "Propostas só funcionam com a API ligada."); },
  converterProposta: async () => { throw new ErroApi(400, "Propostas só funcionam com a API ligada."); },
  excluirProposta: async () => undefined,
  contratos: async () => [],
  salvarContrato: async () => { throw new ErroApi(400, "Contratos só funcionam com a API ligada."); },
  cancelarContrato: async () => { throw new ErroApi(400, "Contratos só funcionam com a API ligada."); },
  notasDoMes: async () => [],
  metas: async (mes) => structuredClone(metasDemo.filter((m) => m.mes === mes)),
  async definirMeta(m) {
    const atual = metasDemo.find((x) => x.mes === m.mes && x.indicador === m.indicador && (x.responsavel ?? null) === (m.responsavel ?? null));
    if (atual) atual.alvo = m.alvo; else metasDemo.push({ id: novoId(), ...m });
    return structuredClone(atual ?? metasDemo[metasDemo.length - 1]);
  },
  async excluirMeta(id) {
    metasDemo.splice(metasDemo.findIndex((x) => x.id === id), 1);
  },
  cancelarEnvio: async () => undefined,
  tarefas: async (concluidas) => structuredClone(tarefasDemo.filter((t) => t.concluida === !!concluidas)),
  async salvarTarefa({ id, ...t }) {
    const clienteNome = clis.find((c) => c.id === t.clienteId)?.nome ?? null;
    const atual = tarefasDemo.find((x) => x.id === id);
    const nova: Tarefa = { ...(atual ?? { id: novoId(), concluida: false, concluidaEm: null, criadaPor: "dono", criadaEm: new Date().toISOString() }),
      titulo: t.titulo, descricao: t.descricao ?? null, tipo: t.tipo, prioridade: t.prioridade, responsavel: t.responsavel ?? null, prazo: t.prazo ?? null, clienteId: t.clienteId ?? null, clienteNome };
    if (atual) Object.assign(atual, nova); else tarefasDemo.push(nova);
    return structuredClone(nova);
  },
  async concluirTarefa(id, feita) {
    const t = tarefasDemo.find((x) => x.id === id)!;
    t.concluida = feita;
    t.concluidaEm = feita ? new Date().toISOString() : null;
    return structuredClone(t);
  },
  async excluirTarefa(id) {
    tarefasDemo.splice(tarefasDemo.findIndex((x) => x.id === id), 1);
  },
  async cancelarCampanha(id) {
    return { ...camps.find((x) => x.id === id)! };
  },
  async funis() {
    return structuredClone(funisK);
  },
  async quadro(funilId) {
    const fid = funilId ?? 1;
    const funil = funisK.find((f) => f.id === fid);
    if (!funil) throw new ErroApi(404, "Funil não encontrado.");
    const colunas = colunasK
      .filter((c) => c.funilId === fid)
      .sort((a, b) => a.posicao - b.posicao)
      .map((col) => {
        const cards = cardsK
          .filter((c) => c.colunaId === col.id)
          .sort((a, b) => ultimaK(convsK.find((v) => v.id === b.conversaId)!).localeCompare(ultimaK(convsK.find((v) => v.id === a.conversaId)!)))
          .map(cardK);
        return { id: col.id, nome: col.nome, info: col.info, posicao: col.posicao, cor: col.cor, unidadeId: col.unidadeId, total: cards.reduce((t, c) => t + (c.valor ?? 0), 0), quantidade: cards.length, cards };
      });
    return structuredClone({ funilId: fid, funil: funil.nome, colunas });
  },
  async criarFunil(nome) {
    if (!nome.trim()) throw new ErroApi(400, "Confira os campos destacados.");
    const f = { id: novoId(), nome: nome.trim() };
    funisK.push(f);
    return { ...f };
  },
  async modeloAssistencia() {
    const f = { id: novoId(), nome: "Assistência técnica" };
    funisK.push(f);
    let pos = 1;
    const nova = (nome: string, cor: string, info: string | null, unidadeId: number | null) => colunasK.push({ id: novoId(), funilId: f.id, nome, info, posicao: pos++, cor, unidadeId });
    nova("Em aberto", "#4b5563", null, null);
    nova("Suporte", "#f97316", null, null);
    nova("Agendado", "#2563eb", null, null);
    for (const [etapa, cor] of [["Orçamento Enviado", "#f59e0b"], ["Pronto para retirada", "#16a34a"], ["Retirado em loja", "#84cc16"]] as const) {
      for (const u of unidadesDemo) nova(`${etapa} – ${u.nome}`, cor, `Etapa "${etapa}" da ${u.nome}`, u.id ?? null);
    }
    nova("Não qualificado", "#a3a635", null, null);
    nova("Não fechado", "#dc2626", null, null);
    return { ...f };
  },
  async novoCard({ nome, whatsapp, colunaId, valor }) {
    const digitos = whatsapp.replace(/\D/g, "");
    if (digitos.length < 10) throw new ErroApi(400, "Informe o telefone com DDD.");
    const existente = convsK.find((v) => v.whatsapp === digitos);
    if (existente) return cardK(cardsK.find((c) => c.conversaId === existente.id)!);
    leadK(nome.trim(), digitos, 0, { conversa: [] });
    const card = cardsK[cardsK.length - 1];
    if (colunaId && colunasK.some((c) => c.id === colunaId)) card.colunaId = colunaId;
    if (valor !== undefined) card.valor = valor;
    return cardK(card);
  },
  async moverCard(id, colunaId, indice) {
    const c = buscarCardK(id);
    const destino = colunasK.find((x) => x.id === colunaId);
    if (!destino) throw new ErroApi(404, "Coluna não encontrada.");
    if (c.colunaId !== colunaId) {
      c.colunaId = colunaId;
      tocarK(c);
      itemK(buscarConvK(c.conversaId), "SISTEMA", `Movido para a etapa ${destino.nome} por ${atual.login}`);
    }
    if (indice !== undefined) {
      const alvo = cardsK
        .filter((x) => x.colunaId === colunaId && x.id !== c.id)
        .sort((a, b) => (a.posicao ?? 1e9) - (b.posicao ?? 1e9) || ultimaK(convsK.find((v) => v.id === b.conversaId)!).localeCompare(ultimaK(convsK.find((v) => v.id === a.conversaId)!)));
      alvo.splice(Math.max(0, Math.min(indice, alvo.length)), 0, c);
      alvo.forEach((x, i) => (x.posicao = i));
    }
    return cardK(c);
  },
  async atribuirCard(id, responsavel) {
    const c = buscarCardK(id);
    c.responsavel = responsavel && responsavel.trim() ? responsavel.trim() : null;
    return cardK(c);
  },
  async excluirCard(id) {
    const i = cardsK.findIndex((c) => c.id === id);
    if (i < 0) throw new ErroApi(404, "Card não encontrado.");
    cardsK.splice(i, 1);
  },
  async marcarLida(conversaId) {
    buscarConvK(conversaId).naoLida = false;
  },
  async marcarFavorita(conversaId, valor) {
    buscarConvK(conversaId).favorita = valor;
  },
  async arquivarConversa(conversaId, valor) {
    const c = buscarConvK(conversaId);
    c.arquivada = valor;
    if (valor) c.naoLida = false;
  },
  async editarColuna(id, c) {
    const col = colunasK.find((x) => x.id === id);
    if (!col) throw new ErroApi(404, "Coluna não encontrada.");
    if (!c.nome.trim()) throw new ErroApi(400, "Confira os campos destacados.");
    col.nome = c.nome.trim();
    col.info = c.info && c.info.trim() ? c.info.trim() : null;
    col.cor = c.cor;
  },
  async excluirColuna(id) {
    const i = colunasK.findIndex((x) => x.id === id);
    if (i < 0) throw new ErroApi(404, "Coluna não encontrada.");
    if (cardsK.some((c) => c.colunaId === id)) throw new ErroApi(409, "A coluna tem cards: mova ou exclua os cards antes.");
    colunasK.splice(i, 1);
  },
  async moverColuna(id, indice) {
    const col = colunasK.find((x) => x.id === id);
    if (!col) throw new ErroApi(404, "Coluna não encontrada.");
    const irmas = colunasK.filter((x) => x.funilId === col.funilId && x.id !== id).sort((a, b) => a.posicao - b.posicao);
    irmas.splice(Math.max(0, Math.min(indice, irmas.length)), 0, col);
    irmas.forEach((x, i) => (x.posicao = i + 1));
  },
  async editarCard(id, d) {
    if (d.valor !== null && d.valor < 0) throw new ErroApi(400, "O valor não pode ser negativo.");
    const c = buscarCardK(id);
    c.valor = d.valor;
    c.resumo = d.resumo.trim() || null;
    tocarK(c);
    return cardK(c);
  },
  escutarQuadro: () => () => undefined,
  tagsKanban: () => espera(tagsK),
  async alternarTag(cardId, tagId, aplicar) {
    const c = buscarCardK(cardId);
    c.tags = c.tags.filter((t) => t !== tagId);
    if (aplicar) c.tags.push(tagId);
    return cardK(c);
  },
  async gravarCampos(cardId, campos) {
    const c = buscarCardK(cardId);
    for (const [k, v] of Object.entries(campos)) {
      if (v.trim()) c.campos[k.trim()] = v.trim();
      else delete c.campos[k.trim()];
    }
    return cardK(c);
  },
  async novaColuna({ nome, info, cor, funilId }) {
    const fid = funilId ?? 1;
    const pos = Math.max(0, ...colunasK.filter((c) => c.funilId === fid).map((c) => c.posicao)) + 1;
    colunasK.push({ id: novoId(), funilId: fid, nome: nome.trim(), info: info?.trim() || null, posicao: pos, cor: cor ?? null, unidadeId: null });
  },
  async conversa(id) {
    return conversaK(buscarConvK(id));
  },
  timeline: (id) => espera(buscarConvK(id).itens),
  async responder(id, texto) {
    const v = buscarConvK(id);
    itemK(v, "EQUIPE", texto.trim());
    const card = cardsK.find((c) => c.conversaId === id);
    if (card) tocarK(card);
  },
  async rascunhos(id) {
    return structuredClone(buscarConvK(id).itens.filter((i) => i.status === "RASCUNHO"));
  },
  async aprovarRascunhos(id) {
    return mudarRascunhos(id, "ENVIADA");
  },
  async descartarRascunhos(id) {
    return mudarRascunhos(id, "DESCARTADA");
  },
  configAgente: () => espera(configDemo),
  async salvarConfigAgente(c) {
    if (!c.nomeAgente.trim()) throw new ErroApi(400, "Confira os campos destacados.");
    Object.assign(configDemo, c);
    return structuredClone(configDemo);
  },
  async runsAgente(conversaId) {
    buscarConvK(conversaId);
    return [
      {
        id: novoId(),
        criadoEm: agoraISO(5),
        modo: configDemo.modo,
        passoAntes: "ABORDAGEM",
        passoDepois: "UNIDADE",
        entrada: "Oi! Quebrei a tela do meu Samsung A54, vocês consertam?",
        extraido: '{"intencao":"ATENDIMENTO","aparelho":"celular","modelo":"Samsung A54","defeito":"tela quebrada"}',
        acoes: '[{"tipo":"TEMPERATURA","a":"Lead Morno"},{"tipo":"MOVER_SE_NOVO","a":"Em atendimento (IA)"}]',
        baloes: '["Oi! Aqui é a Assistente MarcosLab 😊","Entendi! Seu celular Samsung A54: tela quebrada, certo?","Temos 2 lojas…"]',
        handoff: false,
        tokensIn: 412,
        tokensOut: 96,
        custoUsd: 0.000089,
        latenciaMs: 640,
        erro: null,
      },
    ];
  },
  async metricas(dias) {
    return { dias, conversas: 6, respondidas: 5, tempoMedioPrimeiraRespostaSeg: 42, agendamentos: 1, percentualAgendamento: 16.7, custoTotalUsd: 0.0021, custoPorConversaUsd: 0.00042, passagensParaEquipe: 1, taxaPassagem: 20, execucoes: 14, execucoesComErro: 0 };
  },
  unidades: () => espera(unidadesDemo),
  async salvarUnidade(u) {
    if (!u.nome.trim() || !u.endereco.trim()) throw new ErroApi(400, "Confira os campos destacados.");
    const ex = u.id ? unidadesDemo.find((x) => x.id === u.id) : undefined;
    if (ex) {
      Object.assign(ex, u);
      return { ...ex };
    }
    const nova: UnidadeLoja = { ...u, id: novoId() };
    unidadesDemo.push(nova);
    regrasDemo[nova.id!] = [];
    return { ...nova };
  },
  regras: (id) => espera(regrasDemo[id] ?? []),
  async criarRegra(id, r) {
    if (r.fim <= r.inicio) throw new ErroApi(400, "O fim precisa ser depois do início.");
    const nova = { ...r, id: novoId() };
    (regrasDemo[id] ??= []).push(nova);
    return { ...nova };
  },
  async removerRegra(id, regraId) {
    regrasDemo[id] = (regrasDemo[id] ?? []).filter((r) => r.id !== regraId);
  },
  precos: () => espera(precosDemo),
  async salvarPreco(p) {
    if (p.valorMax < p.valorMin) throw new ErroApi(400, "O valor máximo não pode ser menor que o mínimo.");
    const ex = p.id ? precosDemo.find((x) => x.id === p.id) : undefined;
    if (ex) {
      Object.assign(ex, p);
      return { ...ex };
    }
    const novo = { ...p, id: novoId() };
    precosDemo.push(novo);
    return { ...novo };
  },
  artigos: () => espera(artigosDemo),
  async salvarArtigo(a) {
    const ex = a.id ? artigosDemo.find((x) => x.id === a.id) : undefined;
    if (ex) {
      Object.assign(ex, a);
      return { ...ex };
    }
    const novo = { ...a, id: novoId() };
    artigosDemo.push(novo);
    return { ...novo };
  },
  midiasLoja: () => espera(midiasDemo),
  async criarMidia(m) {
    const nova = { ...m, id: novoId() };
    midiasDemo.push(nova);
    return { ...nova };
  },
  async removerMidia(id) {
    const i = midiasDemo.findIndex((m) => m.id === id);
    if (i >= 0) midiasDemo.splice(i, 1);
  },
  modelosMeta: () => espera(modelosDemo),
  async aprovarModelo(chave, nomeMeta) {
    const mod = modelosDemo.find((x) => x.chave === chave);
    if (!mod) throw new ErroApi(404, "Modelo não encontrado.");
    mod.nomeMeta = nomeMeta.trim() || null;
    mod.aprovado = mod.nomeMeta !== null;
    return { ...mod };
  },
  async estadoUi() {
    try {
      return localStorage.getItem("la_ui_estado") ?? "{}";
    } catch {
      return "{}";
    }
  },
  async salvarEstadoUi(json) {
    try {
      localStorage.setItem("la_ui_estado", json);
    } catch {}
  },
  menuConfig: () => espera(menuDemo),
  salvarMenu: (itens) => {
    for (const i of itens) {
      const ex = menuDemo.findIndex((m) => m.chave === i.chave);
      if (ex >= 0) menuDemo[ex] = i;
      else menuDemo.push(i);
    }
    return espera(menuDemo);
  },
  estoque: () => espera(estoqueDemo),
  async movimentarEstoque(m) {
    const ex = estoqueDemo.find((x) => x.produtoId === m.produtoId && x.unidadeId === m.unidadeId);
    const antes = ex?.quantidade ?? 0;
    const depois = m.tipo === "ENTRADA" ? antes + m.quantidade : m.tipo === "SAIDA" ? antes - m.quantidade : m.quantidade;
    if (depois < 0) throw new ErroApi(409, `Saída maior que o saldo (${antes}).`);
    if (ex) ex.quantidade = depois;
    else estoqueDemo.push({ produtoId: m.produtoId, unidadeId: m.unidadeId, quantidade: depois });
    movimentosDemo.unshift({ id: novoId(), produtoId: m.produtoId, produto: prods.find((p) => p.id === m.produtoId)?.nome ?? null, unidadeId: m.unidadeId,
      tipo: m.tipo, quantidade: depois - antes, saldo: depois, motivo: m.motivo, usuario: atual.login, criadoEm: new Date().toISOString() });
    return { produtoId: m.produtoId, unidadeId: m.unidadeId, quantidade: depois };
  },
  movimentosEstoque: (de, ate, produtoId) => espera(movimentosDemo.filter((m) => m.criadoEm.slice(0, 10) >= de && m.criadoEm.slice(0, 10) <= ate && (!produtoId || m.produtoId === produtoId))),
  async definirEstoque(e) {
    if (e.quantidade < 0) throw new ErroApi(400, "A quantidade não pode ser negativa.");
    const ex = estoqueDemo.find((x) => x.produtoId === e.produtoId && x.unidadeId === e.unidadeId);
    if (ex) ex.quantidade = e.quantidade;
    else estoqueDemo.push({ ...e });
    return { ...e };
  },
  saudeSistema: () => espera({ problemas: [] }),
  whatsappStatus: () => espera({ configurado: true, servidor: "demonstração", instancia: "MarcosLab demo", estado: estadoWhatsDemo }),
  // sem Evolution não há QR de verdade: a tela mostra o aviso de demonstração
  whatsappQr: () => espera({ base64: null, conectado: estadoWhatsDemo === "open" }),
  async whatsappDesconectar() {
    estadoWhatsDemo = "close";
  },
  servicos: () => espera(servicosDemo),
  async salvarServico(sv) {
    const ex = sv.id ? servicosDemo.find((x) => x.id === sv.id) : undefined;
    if (ex) {
      Object.assign(ex, sv);
      return structuredClone(ex);
    }
    const novo = { ...sv, id: novoId() };
    servicosDemo.push(novo);
    return structuredClone(novo);
  },
  detalheOrdem: (id) => detalheDemo(id),
  async salvarDadosOrdem(id, d) {
    const o = ordemDemo(id);
    o.defeito = d.defeito;
    Object.assign(ciclo(id).dados, { tecnico: d.tecnico, numeroSerie: d.numeroSerie, observacoes: d.observacoes });
    return detalheDemo(id);
  },
  async salvarOpcoes(id, opcoes) {
    const o = ordemDemo(id);
    if (!["RECEBIDO", "ORCAMENTO", "RECUSADO", "AGUARDANDO_APROVACAO"].includes(o.status)) throw new ErroApi(409, "O orçamento só pode mudar antes da aprovação.");
    ciclo(id).opcoes = opcoes.map((op) => {
      const itens = op.itens.map((i) => {
        const p = i.tipo === "PECA" ? prods.find((x) => x.id === i.produtoId) : undefined;
        const sv = i.tipo === "SERVICO" ? servicosDemo.find((x) => x.id === i.servicoId) : undefined;
        const unit = i.valorUnitario ?? p?.preco ?? sv?.preco ?? 0;
        const desconto = i.desconto ?? 0;
        return { ...i, id: novoId(), descricao: p?.nome ?? sv?.nome ?? "Item", valorUnitario: unit, desconto, total: Math.max(0, unit * i.quantidade - desconto) };
      });
      return { id: novoId(), nome: op.nome, explicacao: op.explicacao ?? null, prazoDias: op.prazoDias, garantiaDias: op.garantiaDias, aprovada: false, itens, total: itens.reduce((t, x) => t + x.total, 0) };
    });
    if (o.status !== "ORCAMENTO") {
      o.status = "ORCAMENTO";
      ciclo(id).eventos.push({ tipo: "SITUACAO", texto: NOME_STATUS.ORCAMENTO, em: agoraISO() });
    }
    return detalheDemo(id);
  },
  async enviarAprovacao(id) {
    if (ciclo(id).opcoes.length === 0) throw new ErroApi(409, "Monte ao menos uma opção antes de enviar.");
    if (ordemDemo(id).status !== "AGUARDANDO_APROVACAO") mudarDemo(id, "AGUARDANDO_APROVACAO");
    ciclo(id).eventos.push({ tipo: "ENVIO", texto: "Orçamento enviado pelo WhatsApp (demonstração)", em: agoraISO() });
    return detalheDemo(id);
  },
  async decidirOrdem(id, opcaoId, aprovar) {
    decidirDemo(id, opcaoId, aprovar, `loja (${atual.login})`);
    return detalheDemo(id);
  },
  async entregarOrdem(id, forma) {
    const o = ordemDemo(id);
    mudarDemo(id, "ENTREGUE");
    o.entregueEm = hoje;
    const c = ciclo(id);
    c.forma = forma;
    c.recibo = `rec${String(id).padStart(19, "0")}`;
    const total = o.itens.reduce((t, i) => t + i.valor, 0);
    lancs.push({ id: novoId(), tipo: "ENTRADA", descricao: `Ordem de serviço #${id} (${forma})`, valor: total, data: hoje, origem: "ORDEM", origemId: id });
    return detalheDemo(id);
  },
  async enviarFoto(id, tipo, arquivo) {
    const f = { id: novoId(), tipo, criadaEm: agoraISO(), url: URL.createObjectURL(arquivo) };
    ciclo(id).fotos.push(f);
    return { id: f.id, tipo: f.tipo, criadaEm: f.criadaEm };
  },
  urlFoto: (id, fotoId) => ciclo(id).fotos.find((f) => f.id === fotoId)?.url ?? "",
  async apagarFoto(id, fotoId) {
    ciclo(id).fotos = ciclo(id).fotos.filter((f) => f.id !== fotoId);
  },
  async gerarLinkPagamento(id) {
    ciclo(id).eventos.push({ tipo: "PAGAMENTO", texto: "Link de pagamento gerado (simulado)", em: agoraISO() });
  },
  async emitirNota(id) {
    if (ordemDemo(id).status !== "ENTREGUE") throw new ErroApi(409, "A nota é emitida depois da entrega.");
    ciclo(id).eventos.push({ tipo: "NOTA", texto: "Nota de serviço simulada", em: agoraISO() });
  },
  async avisarRetirada(id) {
    if (ordemDemo(id).status !== "PRONTO") throw new ErroApi(409, "Só dá para avisar a retirada de um aparelho pronto.");
    ciclo(id).eventos.push({ tipo: "AVISO", texto: "Lembrete de retirada enviado ao cliente (demonstração)", em: agoraISO() });
  },
  esquecidas: () => espera(ords.filter((o) => o.status === "PRONTO" && diasAte(ciclo(o.id).situacaoDesde.slice(0, 10)) <= -3).map(listarDemo)),
  async indicadores() {
    const porSituacao = Object.fromEntries(Object.keys(NOME_STATUS).map((k) => [k, ords.filter((o) => o.status === k).length])) as Record<StatusOrdem, number>;
    const eventos = [...ciclos.values()].flatMap((c) => c.eventos);
    const enviados = eventos.filter((e) => e.texto === NOME_STATUS.AGUARDANDO_APROVACAO).length;
    const aprovados = eventos.filter((e) => e.tipo === "APROVACAO").length;
    const fatOs = lancs.filter((l) => l.origem === "ORDEM").reduce((t, l) => t + l.valor, 0);
    const fatVendas = lancs.filter((l) => l.origem === "VENDA").reduce((t, l) => t + l.valor, 0);
    const n = lancs.filter((l) => l.origem === "ORDEM" || l.origem === "VENDA").length;
    return {
      porSituacao,
      orcamentosEnviados: enviados,
      aprovados,
      taxaAprovacao: enviados ? Math.round((aprovados * 1000) / enviados) / 10 : 0,
      faturamentoOs: fatOs,
      faturamentoVendas: fatVendas,
      ticketMedio: n ? Math.round(((fatOs + fatVendas) / n) * 100) / 100 : 0,
      esquecidos: 0,
      tarefas: ords
        .filter((o) => o.status === "AGUARDANDO_APROVACAO")
        .map((o) => ({ ordemId: o.id, numero: `OS-${String(o.id).padStart(5, "0")}`, texto: "Aguardando aprovação do cliente", desde: ciclo(o.id).situacaoDesde })),
    };
  },
  osPublica: (codigo) => espera(publicaDemo(codigo)),
  async decidirPublico(codigo, opcaoId, aprovar) {
    const achado = [...ciclos.entries()].find(([, c]) => c.codigo === codigo);
    decidirDemo(achado ? achado[0] : ords[0].id, opcaoId, aprovar, "cliente");
    return publicaDemo(codigo);
  },
  urlFotoPublica: (codigo, fotoId) => [...ciclos.values()].find((c) => c.codigo === codigo)?.fotos.find((f) => f.id === fotoId)?.url ?? "",
  recibo: (codigo) =>
    espera({
      tipo: "OS" as const,
      numero: "OS-00001",
      loja: lojaDemo.nome,
      endereco: lojaDemo.endereco,
      whatsappLoja: lojaDemo.whatsapp,
      cliente: "Cliente",
      aparelho: "Aparelho de exemplo",
      itens: [{ descricao: `Serviço de exemplo (${codigo.slice(0, 4)})`, quantidade: 1, valor: 150 }],
      total: 150,
      formaPagamento: "Pix",
      garantiaDias: 90,
      data: agoraISO(),
    }),
};
