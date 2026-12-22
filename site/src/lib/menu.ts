import {
  Activity,
  BadgeDollarSign,
  BookUser,
  Bot,
  CalendarDays,
  ChartColumn,
  ChartPie,
  Columns3,
  Crosshair,
  Gift,
  Headset,
  LayoutDashboard,
  ListChecks,
  ListFilter,
  Megaphone,
  MessageCircle,
  MessageSquareText,
  Package,
  QrCode,
  Receipt,
  Send,
  Settings,
  ShoppingCart,
  Tag,
  Target,
  TrendingUp,
  UserCog,
  UserRoundCheck,
  Wrench,
  Zap,
  FolderCog,
  type LucideIcon,
} from "lucide-react";

export type SecaoMenu = { id: string; titulo: string | null };
/** {@code aba}: qual tela do painel abre. Sem {@code aba}, o módulo ainda não existe e o item aparece desabilitado ("em breve"). */
export type ItemMenu = { chave: string; nome: string; icone: LucideIcon; secao: string; aba?: string; submenu?: boolean };

export const SECOES: SecaoMenu[] = [
  { id: "atendimento", titulo: null },
  { id: "loja", titulo: "Loja" },
  { id: "indicadores", titulo: "Indicadores" },
  { id: "marketing", titulo: "Marketing" },
  { id: "config", titulo: "Configurações" },
];

/** Ordem e nomes iguais ao painel de referência; os que já têm tela apontam para a aba correspondente. */
export const ITENS: ItemMenu[] = [
  { chave: "atendimentos", nome: "Atendimentos", icone: Headset, secao: "atendimento", aba: "chat" },
  { chave: "kanban", nome: "Kanban", icone: Columns3, secao: "atendimento", aba: "atendimentos" },
  { chave: "contatos", nome: "Contatos", icone: BookUser, secao: "atendimento", aba: "clientes" },
  { chave: "agendamentos", nome: "Agendamentos", icone: CalendarDays, secao: "atendimento" },
  { chave: "respostas", nome: "Respostas Rápidas", icone: Zap, secao: "atendimento" },
  { chave: "tarefas", nome: "Tarefas", icone: ListChecks, secao: "atendimento", aba: "lembretes" },
  { chave: "metas", nome: "Metas", icone: Target, secao: "atendimento" },
  { chave: "tags", nome: "Tags", icone: Tag, secao: "atendimento" },
  { chave: "chat", nome: "Chat Interno", icone: MessageCircle, secao: "atendimento" },

  { chave: "ordens", nome: "Ordens de Serviço", icone: Wrench, secao: "loja", aba: "ordens" },
  { chave: "estoque", nome: "Estoque", icone: Package, secao: "loja", aba: "produtos" },
  { chave: "compras", nome: "Compras", icone: ShoppingCart, secao: "loja" },
  { chave: "caixa", nome: "Caixa", icone: Receipt, secao: "loja", aba: "venda" },
  { chave: "cobrancas", nome: "Cobranças", icone: BadgeDollarSign, secao: "loja" },

  { chave: "dashboard", nome: "Dashboard", icone: LayoutDashboard, secao: "indicadores", aba: "inicio" },
  { chave: "aovivo", nome: "Ao vivo", icone: Activity, secao: "indicadores" },
  { chave: "relatorios", nome: "Relatórios", icone: ChartColumn, secao: "indicadores", aba: "financeiro" },
  { chave: "vendedores", nome: "Vendedores", icone: UserRoundCheck, secao: "indicadores" },
  { chave: "margem", nome: "Margem", icone: TrendingUp, secao: "indicadores" },
  { chave: "dre", nome: "DRE", icone: ChartPie, secao: "indicadores" },

  { chave: "campanhas", nome: "Campanhas", icone: Send, secao: "marketing", aba: "campanhas", submenu: true },
  { chave: "funilmsg", nome: "Funil de mensagem", icone: ListFilter, secao: "marketing" },
  { chave: "roleta", nome: "Roleta premiada", icone: Gift, secao: "marketing" },
  { chave: "anuncios", nome: "Anúncios (Meta)", icone: Megaphone, secao: "marketing" },
  { chave: "origem", nome: "Origem dos leads", icone: Crosshair, secao: "marketing" },
  { chave: "sms", nome: "SMS", icone: MessageSquareText, secao: "marketing" },

  { chave: "agente", nome: "Agente de IA", icone: Bot, secao: "config", aba: "agente" },
  { chave: "whatsapp", nome: "Conexão WhatsApp", icone: QrCode, secao: "config", aba: "whatsapp" },
  { chave: "cadastros", nome: "Cadastros do atendimento", icone: FolderCog, secao: "config", aba: "cadastros" },
  { chave: "equipe", nome: "Usuários & Equipe", icone: UserCog, secao: "config", aba: "equipe" },
  { chave: "configuracoes", nome: "Configurações", icone: Settings, secao: "config", aba: "config" },
];

export type ConfigItem = { chave: string; ativo: boolean; ordem: number | null };

/** Preferências de interface guardadas por usuário. */
export type EstadoUi = { barraRecolhida?: boolean; secoesFechadas?: Record<string, boolean> };
