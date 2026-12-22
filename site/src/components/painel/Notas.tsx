"use client";

import { CheckCircle2, FileWarning, Receipt, Wallet } from "lucide-react";
import { useCallback, useState } from "react";
import { dados as api } from "@/lib/dados";
import { brl, mesAtual } from "@/lib/datas";
import { ComoUsar } from "./Ajuda";
import { Aviso, Carregando, msgErro, useCarregar } from "./ui";

const dataBr = (d: string) => new Date(`${d.slice(0, 10)}T00:00:00`).toLocaleDateString("pt-BR");

/** Notas fiscais: as OS entregues no mês, com ou sem nota de serviço; emite a nota pelo provedor configurado (simulado até a loja contratar). Só o dono. */
export function Notas() {
  const [mes, setMes] = useState(mesAtual());
  const carregar = useCallback(() => api.notasDoMes(mes), [mes]);
  const { dados, erro, recarregar } = useCarregar(carregar);
  const [filtro, setFiltro] = useState<"" | "sem" | "com">("");
  const [falha, setFalha] = useState("");
  const [emitindo, setEmitindo] = useState<number | null>(null);

  async function emitir(id: number) {
    setFalha("");
    setEmitindo(id);
    try {
      await api.emitirNota(id);
      recarregar();
    } catch (x) {
      setFalha(msgErro(x));
    } finally {
      setEmitindo(null);
    }
  }

  const cabecalho = (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="flex items-start gap-3">
        <span aria-hidden className="grid size-11 place-items-center rounded-xl bg-sky text-brand"><Receipt size={20} /></span>
        <div>
          <h1 className="text-3xl font-semibold leading-tight">Notas fiscais</h1>
          <p className="text-sm text-gray-500">Notas de serviço das ordens entregues. Em modo simulado até a loja contratar um emissor de notas.</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <input type="month" aria-label="Mês" value={mes} onChange={(e) => e.target.value && setMes(e.target.value)} className="h-10 px-3 text-sm" />
        <ComoUsar aba="notas" />
      </div>
    </div>
  );
  if (!dados) return <div className="grid gap-4">{cabecalho}<Carregando erro={erro} /></div>;

  const com = dados.filter((l) => l.nota);
  const sem = dados.filter((l) => !l.nota);
  const lista = filtro === "sem" ? sem : filtro === "com" ? com : dados;
  const simulada = com.some((l) => l.nota?.provedor?.toUpperCase().includes("SIMUL"));
  const cartoes = [
    { id: "" as const, nome: "OS entregues", v: String(dados.length), Icone: Receipt, cor: "bg-sky text-brand" },
    { id: "com" as const, nome: "Com nota", v: String(com.length), Icone: CheckCircle2, cor: "bg-emerald-50 text-emerald-700" },
    { id: "sem" as const, nome: "Sem nota", v: String(sem.length), Icone: FileWarning, cor: "bg-amber/30 text-[#5b3d00]" },
  ];

  return (
    <div className="grid gap-4">
      {cabecalho}
      <p className="rounded-xl bg-amber/20 p-3 text-sm text-[#5b3d00]">
        Enquanto nenhum emissor de notas estiver configurado, a nota sai <b>simulada</b>: fica registrada aqui e na OS, mas não vai para a prefeitura.
      </p>
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {cartoes.map((c) => (
          <li key={c.nome}>
            <button aria-pressed={filtro === c.id} onClick={() => setFiltro(filtro === c.id ? "" : c.id)}
              className={`card flex w-full items-center gap-3 p-4 text-left ${filtro === c.id && c.id ? "!border-brand ring-1 ring-brand" : ""}`}>
              <span aria-hidden className={`grid size-9 place-items-center rounded-lg ${c.cor}`}><c.Icone size={16} /></span>
              <span className="grid"><span className="text-xs text-gray-500">{c.nome}</span><span className="text-xl font-bold tabular-nums">{c.v}</span></span>
            </button>
          </li>
        ))}
        <li className="card flex items-center gap-3 p-4">
          <span aria-hidden className="grid size-9 place-items-center rounded-lg bg-violet-50 text-violet-700"><Wallet size={16} /></span>
          <span className="grid"><span className="text-xs text-gray-500">Valor das OS do mês</span><span className="text-xl font-bold tabular-nums">{brl(dados.reduce((s, l) => s + l.total, 0))}</span></span>
        </li>
      </ul>
      <Aviso texto={falha} />
      <section className="card grid gap-3 p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-semibold">Ordens entregues</h2>
          <span className="text-sm text-gray-500">{lista.length} ordem{lista.length === 1 ? "" : "s"}{simulada ? " · notas simuladas" : ""}</span>
        </div>
        {lista.length === 0 ? (
          <div className="grid justify-items-center gap-1 py-10 text-center">
            <p className="font-semibold">Nenhuma ordem entregue {filtro === "sem" ? "sem nota " : filtro === "com" ? "com nota " : ""}neste mês</p>
            <p className="text-sm text-gray-500">A nota de serviço é emitida depois que a OS é entregue ao cliente.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-sm">
              <thead className="text-left text-xs text-gray-500"><tr><th className="p-2 font-normal">OS</th><th className="p-2 font-normal">Cliente</th><th className="p-2 font-normal">Entregue</th><th className="p-2 text-right font-normal">Valor</th><th className="p-2 font-normal">Nota</th><th className="p-2" /></tr></thead>
              <tbody>
                {lista.map((l) => (
                  <tr key={l.ordemId} className="border-t border-line">
                    <td className="p-2 font-semibold">{l.ordemNumero}</td>
                    <td className="p-2">{l.cliente ?? "—"}</td>
                    <td className="p-2 text-gray-600">{dataBr(l.entregueEm)}</td>
                    <td className="p-2 text-right tabular-nums">{brl(l.total)}</td>
                    <td className="p-2">{l.nota ? (
                      <span><span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">{l.nota.situacao}</span><span className="block text-xs text-gray-500">{l.nota.numero ?? "sem número"} · {l.nota.provedor}</span></span>
                    ) : <span className="rounded-full bg-amber/30 px-2 py-0.5 text-xs font-semibold text-[#5b3d00]">Sem nota</span>}</td>
                    <td className="p-2 text-right">{!l.nota && <button className="btn btn-blue !min-h-8 !px-3 !text-xs" disabled={emitindo === l.ordemId} onClick={() => emitir(l.ordemId)}>{emitindo === l.ordemId ? "Emitindo…" : "Emitir nota"}</button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
