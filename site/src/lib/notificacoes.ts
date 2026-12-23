import type { Papel } from "./tipos";

/** Tipos de aviso do sino. Cada pessoa escolhe quais quer ver (guardado neste navegador). */
export const TIPOS_AVISO: { id: string; nome: string; texto: string; papeis: Papel[] }[] = [
  { id: "whatsapp", nome: "WhatsApp desconectado", texto: "Quando a conexão do WhatsApp da loja cair.", papeis: ["DONO"] },
  { id: "mensagens", nome: "Mensagens novas", texto: "Conversas do WhatsApp com mensagem não lida.", papeis: ["DONO", "ATENDENTE"] },
  { id: "aprovadas", nome: "Orçamento aprovado", texto: "Quando o cliente aprova o orçamento de uma OS.", papeis: ["DONO", "ATENDENTE", "TECNICO"] },
  { id: "esquecidos", nome: "Aparelho esquecido", texto: "OS pronta e o cliente não veio buscar.", papeis: ["DONO", "ATENDENTE", "TECNICO"] },
  { id: "tarefas", nome: "Tarefas do dia e atrasadas", texto: "Tarefas que vencem hoje ou já passaram do prazo.", papeis: ["DONO", "ATENDENTE", "TECNICO"] },
  { id: "propostas", nome: "Proposta aceita pelo cliente", texto: "Quando o cliente aceita a proposta pelo link.", papeis: ["DONO", "ATENDENTE"] },
  { id: "contratos", nome: "Contrato vencendo", texto: "Contratos que vencem nos próximos 30 dias.", papeis: ["DONO", "ATENDENTE"] },
  { id: "contas", nome: "Contas atrasadas", texto: "Contas a pagar ou a receber vencidas no Financeiro.", papeis: ["DONO"] },
];

const CHAVE = "painel-notificacoes";

export function avisosDesligados(): string[] {
  try {
    return JSON.parse(localStorage.getItem(CHAVE) ?? "[]") as string[];
  } catch {
    return [];
  }
}

export function gravarAvisosDesligados(ids: string[]) {
  try {
    localStorage.setItem(CHAVE, JSON.stringify(ids));
  } catch {
    // sem armazenamento: vale só nesta visita
  }
}
