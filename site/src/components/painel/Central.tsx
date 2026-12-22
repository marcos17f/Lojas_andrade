"use client";

import { AlertTriangle, CheckCircle2, Clock, LayoutGrid, XCircle } from "lucide-react";
import { useCallback, useState } from "react";
import { dados as api } from "@/lib/dados";
import { formatarTelefone } from "@/lib/datas";
import type { EnvioAutomatico } from "@/lib/tipos";
import { ComoUsar } from "./Ajuda";
import { Aviso, Carregando, msgErro, useCarregar } from "./ui";

/** Grupo de cada tipo de envio automático, para o filtro e o rótulo. */
const GRUPO: Record<string, [string, string]> = {
  REENGAJAMENTO_1: ["Retomar conversa", "1º lembrete"], REENGAJAMENTO_2: ["Retomar conversa", "2º lembrete"], REENGAJAMENTO_3: ["Retomar conversa", "3º lembrete"],
  REENGAJAMENTO_4: ["Retomar conversa", "4º lembrete"], REENGAJAMENTO_5: ["Retomar conversa", "5º lembrete"],
  LEMBRETE_VESPERA: ["Lembrete de agendamento", "véspera"], LEMBRETE_MANHA: ["Lembrete de agendamento", "manhã do dia"],
  LEMBRETE_1H: ["Lembrete de agendamento", "1 hora antes"], LEMBRETE_10MIN: ["Lembrete de agendamento", "10 minutos antes"],
  NO_SHOW_15MIN: ["Falta no agendamento", "15 min depois"], NO_SHOW_1DIA: ["Falta no agendamento", "dia seguinte"],
  POS_VENDA: ["Pós-venda", "avaliação"], ORCAMENTO_ENVIADO: ["Ordem de serviço", "orçamento enviado"], OS_PRONTA: ["Ordem de serviço", "aparelho pronto"],
  ESQUECIDO_3D: ["Aparelho esquecido", "3 dias"], ESQUECIDO_7D: ["Aparelho esquecido", "7 dias"], ESQUECIDO_30D: ["Aparelho esquecido", "30 dias"],
  DISPARO: ["Disparo em massa", "campanha"],
};
const STATUS: Record<EnvioAutomatico["status"], [string, string]> = {
  PENDENTE: ["Na fila", "bg-sky text-brand"], ENVIADO: ["Enviado", "bg-emerald-50 text-emerald-700"],
  CANCELADO: ["Cancelado", "bg-gray-100 text-gray-500"], FALHOU: ["Falhou", "bg-red-100 text-red-700"],
};
const quando = (s: string) => new Date(s).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });

/** Central: todas as mensagens automáticas do WhatsApp (lembretes, retomadas, pós-venda, OS, disparos) com situação, e cancelar o que está na fila. */
export function Central() {
  const [dias, setDias] = useState(7);
  const carregar = useCallback(() => api.filaAutomatica(dias), [dias]);
  const { dados, erro, recarregar } = useCarregar(carregar);
  const [grupo, setGrupo] = useState("");
  const [status, setStatus] = useState<"" | EnvioAutomatico["status"]>("");
  const [busca, setBusca] = useState("");
  const [falha, setFalha] = useState("");

  const cabecalho = (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="flex items-start gap-3">
        <span aria-hidden className="grid size-11 place-items-center rounded-xl bg-sky text-brand"><LayoutGrid size={20} /></span>
        <div>
          <h1 className="text-3xl font-semibold leading-tight">Central</h1>
          <p className="text-sm text-gray-500">Todas as mensagens automáticas do WhatsApp: o que está na fila, o que saiu e o que falhou.</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <select aria-label="Período" className="h-10 text-sm" value={dias} onChange={(e) => setDias(Number(e.target.value))}>
          <option value={1}>Últimas 24 horas</option><option value={7}>Últimos 7 dias</option><option value={30}>Últimos 30 dias</option><option value={90}>Últimos 90 dias</option>
        </select>
        <button className="btn btn-line" onClick={recarregar}>↻ Atualizar</button>
        <ComoUsar aba="central" />
      </div>
    </div>
  );
  if (!dados) return <div className="grid gap-4">{cabecalho}<Carregando erro={erro} /></div>;

  async function cancelar(id: number) {
    setFalha("");
    try {
      await api.cancelarEnvio(id);
      recarregar();
    } catch (x) {
      setFalha(msgErro(x));
    }
  }

  const nomeGrupo = (t: string) => GRUPO[t]?.[0] ?? t;
  const termo = busca.trim().toLowerCase();
  const dig = busca.replace(/\D/g, "");
  const lista = dados
    .filter((e) => !grupo || nomeGrupo(e.tipo) === grupo)
    .filter((e) => !status || e.status === status)
    .filter((e) => !termo || (e.contato ?? "").toLowerCase().includes(termo) || (dig.length >= 3 && (e.whatsapp ?? "").includes(dig)));
  const grupos = [...new Set(dados.map((e) => nomeGrupo(e.tipo)))].sort();
  const cartoes = [
    { id: "PENDENTE" as const, nome: "Na fila", Icone: Clock, cor: "bg-sky text-brand" },
    { id: "ENVIADO" as const, nome: "Enviadas", Icone: CheckCircle2, cor: "bg-emerald-50 text-emerald-700" },
    { id: "FALHOU" as const, nome: "Falharam", Icone: AlertTriangle, cor: "bg-red-100 text-red-700" },
    { id: "CANCELADO" as const, nome: "Canceladas", Icone: XCircle, cor: "bg-gray-100 text-gray-600" },
  ];

  return (
    <div className="grid gap-4">
      {cabecalho}
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {cartoes.map((c) => (
          <li key={c.id}>
            <button aria-pressed={status === c.id} onClick={() => setStatus(status === c.id ? "" : c.id)}
              className={`card flex w-full items-center gap-3 p-4 text-left ${status === c.id ? "!border-brand ring-1 ring-brand" : ""}`}>
              <span aria-hidden className={`grid size-9 place-items-center rounded-lg ${c.cor}`}><c.Icone size={16} /></span>
              <span className="grid"><span className="text-xs text-gray-500">{c.nome}</span><span className="text-xl font-bold tabular-nums">{dados.filter((e) => e.status === c.id).length}</span></span>
            </button>
          </li>
        ))}
      </ul>
      <div className="card flex flex-wrap items-center gap-2 p-3">
        <input type="search" aria-label="Buscar contato" placeholder="Buscar contato ou número" className="h-10 w-64 px-3 text-sm" value={busca} onChange={(e) => setBusca(e.target.value)} />
        <select aria-label="Tipo de automação" className="h-10 text-sm" value={grupo} onChange={(e) => setGrupo(e.target.value)}>
          <option value="">Todas as automações</option>{grupos.map((g) => <option key={g}>{g}</option>)}
        </select>
      </div>
      <Aviso texto={falha} />
      <section className="card grid gap-3 p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-semibold">Envios automáticos</h2>
          <span className="text-sm text-gray-500">{lista.length} envio{lista.length === 1 ? "" : "s"}</span>
        </div>
        {lista.length === 0 ? (
          <div className="grid justify-items-center gap-1 py-10 text-center">
            <p className="font-semibold">Nenhum envio automático no período</p>
            <p className="text-sm text-gray-500">Lembretes de agendamento, retomadas de conversa, avisos da OS, pós-venda e disparos aparecem aqui.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead className="text-left text-xs text-gray-500"><tr><th className="p-2 font-normal">Quando</th><th className="p-2 font-normal">Contato</th><th className="p-2 font-normal">Automação</th><th className="p-2 font-normal">Situação</th><th className="p-2" /></tr></thead>
              <tbody>
                {lista.map((e) => {
                  const [nome, cor] = STATUS[e.status];
                  return (
                    <tr key={e.id} className="border-t border-line align-top">
                      <td className="p-2 text-gray-600">{quando(e.executadoEm ?? e.executarEm)}</td>
                      <td className="p-2"><b>{e.contato ?? "Sem nome"}</b>{e.whatsapp && <span className="block text-xs text-gray-500">{formatarTelefone(e.whatsapp)}</span>}</td>
                      <td className="p-2">{nomeGrupo(e.tipo)}<span className="block text-xs text-gray-500">{GRUPO[e.tipo]?.[1] ?? ""}</span></td>
                      <td className="p-2"><span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${cor}`}>{nome}</span>{e.detalhe && <span className="mt-1 block max-w-[280px] text-xs text-gray-500">{e.detalhe}</span>}</td>
                      <td className="p-2 text-right">{e.status === "PENDENTE" && <button className="btn btn-line !min-h-8 !px-3 !text-xs" onClick={() => cancelar(e.id)}>Cancelar</button>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
