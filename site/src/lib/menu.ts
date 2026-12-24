import {
  Bot,
  Boxes,
  Building2,
  ChartColumn,
  Columns3,
  Factory,
  FileText,
  LayoutDashboard,
  LayoutGrid,
  LifeBuoy,
  ListChecks,
  MessageCircle,
  MessagesSquare,
  Package,
  Plug,
  Receipt,
  ScrollText,
  Send,
  Settings,
  ShoppingCart,
  Target,
  UserCog,
  Users,
  Wallet,
  Wrench,
  type LucideIcon,
} from "lucide-react";

export type SecaoMenu = { id: string; titulo: string | null };
/** {@code aba}: qual tela do painel abre. Sem {@code aba}, o módulo ainda não existe e o item aparece desabilitado ("em breve"). */
export type ItemMenu = { chave: string; nome: string; icone: LucideIcon; secao: string; aba?: string; submenu?: boolean };

/** Seções e itens no mesmo modelo do painel de referência (sem a prospecção, por decisão da loja). */
export const SECOES: SecaoMenu[] = [
  { id: "principal", titulo: "Principal" },
  { id: "comercial", titulo: "Comercial" },
  { id: "aquisicao", titulo: "Aquisição e Atendimento" },
  { id: "operacao", titulo: "Operação" },
  { id: "gestao", titulo: "Gestão" },
  { id: "atendimento", titulo: "Atendimento" },
  { id: "sistema", titulo: "Sistema" },
];

export const ITENS: ItemMenu[] = [
  { chave: "dashboard", nome: "Dashboard", icone: LayoutDashboard, secao: "principal", aba: "inicio" },
  { chave: "crm", nome: "CRM", icone: Columns3, secao: "principal", aba: "atendimentos" },

  { chave: "leads", nome: "Leads", icone: Users, secao: "comercial", aba: "leads" },
  { chave: "clientes", nome: "Clientes / Fornecedores", icone: Building2, secao: "comercial", aba: "clientes" },
  { chave: "produtos", nome: "Produtos/Serviços", icone: Package, secao: "comercial", aba: "produtos" },
  { chave: "estoque", nome: "Estoque", icone: Boxes, secao: "comercial", aba: "estoque" },
  { chave: "propostas", nome: "Propostas", icone: FileText, secao: "comercial", aba: "propostas" },
  { chave: "contratos", nome: "Contratos", icone: ScrollText, secao: "comercial", aba: "contratos" },
  { chave: "pedidos", nome: "Pedidos de venda", icone: ShoppingCart, secao: "comercial", aba: "venda" },
  { chave: "ordens", nome: "Ordens de serviço", icone: Wrench, secao: "comercial", aba: "ordens" },

  { chave: "whatsapp-chat", nome: "WhatsApp", icone: MessageCircle, secao: "aquisicao", aba: "chat" },
  { chave: "disparos", nome: "Disparos e Programações", icone: Send, secao: "aquisicao", aba: "campanhas" },

  { chave: "tarefas", nome: "Tarefas", icone: ListChecks, secao: "operacao", aba: "lembretes" },
  { chave: "producao", nome: "Produção", icone: Factory, secao: "operacao", aba: "producao" },
  { chave: "automacoes", nome: "Automações", icone: Bot, secao: "operacao", aba: "agente" },
  { chave: "central", nome: "Central", icone: LayoutGrid, secao: "operacao", aba: "central" },

  { chave: "financeiro", nome: "Financeiro", icone: Wallet, secao: "gestao", aba: "financeiro" },
  { chave: "notas", nome: "Notas fiscais", icone: Receipt, secao: "gestao", aba: "notas" },
  { chave: "relatorios", nome: "Relatórios", icone: ChartColumn, secao: "gestao", aba: "relatorios" },
  { chave: "metas", nome: "Metas", icone: Target, secao: "gestao", aba: "metas" },
  { chave: "equipe", nome: "Equipe", icone: UserCog, secao: "gestao", aba: "equipe" },

  { chave: "chat-equipe", nome: "Chat da equipe", icone: MessagesSquare, secao: "atendimento", aba: "chatEquipe" },
  { chave: "suporte", nome: "Suporte", icone: LifeBuoy, secao: "atendimento", aba: "suporte" },

  { chave: "integracoes", nome: "Integrações", icone: Plug, secao: "sistema", aba: "whatsapp" },
  { chave: "configuracoes", nome: "Configurações", icone: Settings, secao: "sistema", aba: "config" },
];

export type ConfigItem = { chave: string; ativo: boolean; ordem: number | null };

/** Sempre no menu: sem eles a loja fica sem início, sem ajuda e sem como voltar a ligar os módulos. */
export const SEMPRE_VISIVEIS = ["dashboard", "suporte", "integracoes", "configuracoes"];

/** Pontos de partida do "Personalizar menu": só marcam as caixas, o dono ajusta. */
export const MODELOS_MENU: { nome: string; chaves: string[] }[] = [
  {
    nome: "Assistência técnica",
    chaves: ["crm", "leads", "clientes", "produtos", "estoque", "pedidos", "ordens", "whatsapp-chat", "tarefas", "producao", "automacoes", "central",
      "financeiro", "notas", "relatorios", "equipe", "chat-equipe"],
  },
  {
    nome: "Loja / comércio",
    chaves: ["crm", "clientes", "produtos", "estoque", "pedidos", "whatsapp-chat", "disparos", "tarefas", "automacoes", "central", "financeiro", "relatorios",
      "metas", "equipe", "chat-equipe"],
  },
  {
    nome: "Prestador de serviços",
    chaves: ["crm", "leads", "clientes", "produtos", "propostas", "contratos", "ordens", "whatsapp-chat", "tarefas", "automacoes", "central", "financeiro",
      "notas", "relatorios", "equipe", "chat-equipe"],
  },
];

/** Preferências de interface guardadas por usuário. */
export type EstadoUi = { barraRecolhida?: boolean; secoesFechadas?: Record<string, boolean> };
