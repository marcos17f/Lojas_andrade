"use client";

import { AlarmClock, CheckCircle2, Factory, Hammer, Inbox, Play } from "lucide-react";
import { useCallback, useState } from "react";
import { dados as api } from "@/lib/dados";
import { hojeISO } from "@/lib/datas";
import type { Ordem, StatusOrdem } from "@/lib/tipos";
import { ComoUsar } from "./Ajuda";
import { OrdemPagina } from "./OrdemPagina";
import { Aviso, Carregando, msgErro, useCarregar } from "./ui";

const COLUNAS: { status: StatusOrdem; nome: string; sub: string; proximo?: { status: StatusOrdem; rotulo: string; Icone: typeof Play } }[] = [
  { status: "APROVADO", nome: "Na fila da bancada", sub: "Orçamento aprovado, esperando técnico", proximo: { status: "EM_CONSERTO", rotulo: "Iniciar", Icone: Play } },
  { status: "EM_CONSERTO", nome: "Em conserto", sub: "Na bancada agora", proximo: { status: "PRONTO", rotulo: "Concluir", Icone: CheckCircle2 } },
  { status: "PRONTO", nome: "Pronto para retirada", sub: "Cliente já foi avisado" },
];
const dataBr = (d: string) => new Date(`${d.slice(0, 10)}T00:00:00`).toLocaleDateString("pt-BR");

/** Produção: a bancada da assistência. As OS aprovadas, em conserto e prontas, por técnico e prazo; iniciar e concluir com um clique. */
export function Producao() {
  const carregar = useCallback(() => api.ordens(), []);
  const { dados, erro, recarregar } = useCarregar(carregar);
  const [tecnico, setTecnico] = useState("");
  const [aberta, setAberta] = useState<number | null>(null);
  const [falha, setFalha] = useState("");
  const [ok, setOk] = useState("");

  if (aberta !== null) return <OrdemPagina ordemId={aberta} voltar={() => { setAberta(null); recarregar(); }} mudou={recarregar} />;
  if (!dados) return <Carregando erro={erro} />;

  const hoje = hojeISO();
  const naBancada = dados.filter((o) => !o.rascunho && COLUNAS.some((c) => c.status === o.status));
  const atrasada = (o: Ordem) => o.status !== "PRONTO" && !!o.dataPrevista && o.dataPrevista.slice(0, 10) < hoje;
  const tecnicos = [...new Set(naBancada.map((o) => o.tecnico).filter((t): t is string => !!t))].sort();
  const lista = naBancada.filter((o) => !tecnico || (tecnico === "-" ? !o.tecnico : o.tecnico === tecnico));

  async function mover(o: Ordem, s: StatusOrdem) {
    setFalha("");
    setOk("");
    try {
      await api.statusDaOrdem(o.id, s);
      setOk(s === "PRONTO" ? `OS ${o.numero ?? `#${o.id}`} pronta. O cliente é avisado pelo WhatsApp.` : `OS ${o.numero ?? `#${o.id}`} na bancada.`);
      recarregar();
    } catch (x) {
      setFalha(msgErro(x));
    }
  }

  const cartoes = [
    { nome: "Na fila", n: naBancada.filter((o) => o.status === "APROVADO").length, Icone: Inbox, cor: "bg-sky text-brand" },
    { nome: "Em conserto", n: naBancada.filter((o) => o.status === "EM_CONSERTO").length, Icone: Hammer, cor: "bg-violet-50 text-violet-700" },
    { nome: "Prontas", n: naBancada.filter((o) => o.status === "PRONTO").length, Icone: CheckCircle2, cor: "bg-emerald-50 text-emerald-700" },
    { nome: "Atrasadas", n: naBancada.filter(atrasada).length, Icone: AlarmClock, cor: "bg-red-100 text-red-700" },
  ];

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span aria-hidden className="grid size-11 place-items-center rounded-xl bg-sky text-brand"><Factory size={20} /></span>
          <div>
            <h1 className="text-3xl font-semibold leading-tight">Produção</h1>
            <p className="text-sm text-gray-500">A bancada da assistência: o que está na fila, em conserto e pronto, com técnico e prazo.</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select aria-label="Técnico" className="h-10 text-sm" value={tecnico} onChange={(e) => setTecnico(e.target.value)}>
            <option value="">Todos os técnicos</option><option value="-">Sem técnico</option>
            {tecnicos.map((t) => <option key={t}>{t}</option>)}
          </select>
          <ComoUsar aba="producao" />
        </div>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {cartoes.map((c) => (
          <li key={c.nome} className="card flex items-center gap-3 p-4">
            <span aria-hidden className={`grid size-9 place-items-center rounded-lg ${c.cor}`}><c.Icone size={16} /></span>
            <span className="grid"><span className="text-xs text-gray-500">{c.nome}</span><span className="text-xl font-bold tabular-nums">{c.n}</span></span>
          </li>
        ))}
      </ul>
      <Aviso texto={falha} />
      <Aviso tipo="ok" texto={ok} />
      <div className="grid gap-4 lg:grid-cols-3">
        {COLUNAS.map((c) => {
          const os = lista.filter((o) => o.status === c.status).sort((a, b) => (a.dataPrevista ?? "9").localeCompare(b.dataPrevista ?? "9"));
          return (
            <section key={c.status} className="card grid content-start gap-3 p-4" aria-label={c.nome}>
              <div className="flex items-start justify-between gap-2">
                <div><h2 className="font-semibold">{c.nome}</h2><p className="text-xs text-gray-500">{c.sub}</p></div>
                <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-semibold tabular-nums">{os.length}</span>
              </div>
              {os.length === 0 ? <p className="rounded-xl border border-dashed border-line p-4 text-center text-sm text-gray-500">Nada aqui.</p> : (
                <ul className="grid gap-2">
                  {os.map((o) => (
                    <li key={o.id} className={`grid gap-2 rounded-xl border p-3 ${atrasada(o) ? "border-red-200 bg-red-50/40" : "border-line"}`}>
                      <button className="grid gap-0.5 text-left" onClick={() => setAberta(o.id)}>
                        <span className="flex items-center justify-between gap-2 text-xs text-gray-500"><b className="text-gray-800">{o.numero ?? `OS #${o.id}`}</b>{o.dataPrevista && <span className={atrasada(o) ? "font-semibold text-red-700" : ""}>prazo {dataBr(o.dataPrevista)}</span>}</span>
                        <span className="font-semibold [overflow-wrap:anywhere]">{o.aparelho ?? "Aparelho"}</span>
                        <span className="text-sm text-gray-600 [overflow-wrap:anywhere]">{o.defeito}</span>
                        <span className="text-xs text-gray-500">{o.cliente ?? "—"} · {o.tecnico ?? "sem técnico"}</span>
                      </button>
                      {c.proximo && (
                        <button className="btn btn-line !min-h-8 !text-xs" onClick={() => mover(o, c.proximo!.status)}><c.proximo.Icone size={13} aria-hidden /> {c.proximo.rotulo}</button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>
      <p className="text-xs text-gray-500">Orçamentos ainda não aprovados ficam em Ordens de serviço. Ao concluir, a OS vai para “Pronto” e o cliente recebe o aviso de retirada.</p>
    </div>
  );
}
