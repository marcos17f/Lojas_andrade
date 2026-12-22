"use client";

import { AlarmClock, CircleDollarSign, FileCheck2, Plus, ScrollText, X } from "lucide-react";
import { useCallback, useState } from "react";
import { dados as api } from "@/lib/dados";
import { brl, hojeISO } from "@/lib/datas";
import type { Cliente, Contrato } from "@/lib/tipos";
import { ComoUsar } from "./Ajuda";
import { Aviso, Carregando, inputCls, msgErro, useCarregar } from "./ui";

const TIPOS = ["Manutenção", "Garantia estendida", "Locação", "Assistência mensal", "Outro"];
const dataBr = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString("pt-BR");
const diasAte = (d: string) => Math.round((new Date(`${d}T00:00:00`).getTime() - new Date(`${hojeISO()}T00:00:00`).getTime()) / 86400000);

type Situacao = "vigente" | "vencendo" | "vencido" | "cancelado" | "futuro";
function situacao(c: Contrato): Situacao {
  if (c.cancelado) return "cancelado";
  if (c.inicio > hojeISO()) return "futuro";
  if (!c.fim) return "vigente";
  const d = diasAte(c.fim);
  return d < 0 ? "vencido" : d <= 30 ? "vencendo" : "vigente";
}
const SITUACAO: Record<Situacao, [string, string]> = {
  vigente: ["Vigente", "bg-emerald-50 text-emerald-700"], vencendo: ["Vence em breve", "bg-amber/30 text-[#5b3d00]"],
  vencido: ["Vencido", "bg-red-100 text-red-700"], cancelado: ["Cancelado", "bg-gray-100 text-gray-500"], futuro: ["Começa depois", "bg-sky text-brand"],
};

type Form = { id?: number; cliente: { id: number; nome: string } | null; titulo: string; tipo: string; valorMensal: string; inicio: string; fim: string; texto: string };

function Editor({ inicial, fechar, salvo }: { inicial: Form; fechar: () => void; salvo: () => void }) {
  const [f, setF] = useState(inicial);
  const [busca, setBusca] = useState("");
  const [achados, setAchados] = useState<Cliente[]>([]);
  const [erro, setErro] = useState("");
  const [salvando, setSalvando] = useState(false);
  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (salvando) return;
    if (!f.cliente) return setErro("Escolha o cliente.");
    setErro("");
    setSalvando(true);
    try {
      const valor = f.valorMensal.trim() ? Number(f.valorMensal.replace(/\./g, "").replace(",", ".")) : null;
      await api.salvarContrato({ id: f.id, clienteId: f.cliente.id, titulo: f.titulo.trim(), tipo: f.tipo, valorMensal: valor, inicio: f.inicio, fim: f.fim || null, texto: f.texto.trim() || null });
      salvo();
    } catch (x) {
      setErro(msgErro(x));
    } finally {
      setSalvando(false);
    }
  }

  const rot = "grid gap-1.5 text-xs font-semibold text-gray-600";
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/30 p-4" role="dialog" aria-modal aria-label={f.id ? "Editar contrato" : "Novo contrato"}>
      <form onSubmit={salvar} className="card grid max-h-[90vh] w-full max-w-xl gap-4 overflow-y-auto p-5">
        <div className="flex items-start justify-between gap-2">
          <h2 className="text-lg font-semibold">{f.id ? "Editar contrato" : "Novo contrato"}</h2>
          <button type="button" aria-label="Fechar" className="text-gray-400 hover:text-gray-700" onClick={fechar}><X size={18} /></button>
        </div>
        <div className={rot}>
          <span>Cliente <span className="text-red-600">*</span></span>
          {f.cliente ? (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-line px-3 py-2 text-sm font-normal text-gray-800">
              <b>{f.cliente.nome}</b><button type="button" className="text-xs font-semibold text-brand" onClick={() => setF({ ...f, cliente: null })}>Trocar</button>
            </div>
          ) : (
            <>
              <input type="search" className={inputCls} value={busca} autoFocus aria-label="Buscar cliente" placeholder="Buscar por nome ou telefone"
                onChange={async (e) => { setBusca(e.target.value); setAchados(e.target.value.trim().length >= 2 ? await api.clientes(e.target.value).catch(() => []) : []); }} />
              {achados.length > 0 && (
                <ul className="grid rounded-xl border border-line text-sm font-normal text-gray-800">
                  {achados.slice(0, 6).map((c) => <li key={c.id}><button type="button" className="w-full p-2.5 text-left hover:bg-gray-50" onClick={() => { setF({ ...f, cliente: { id: c.id, nome: c.nome } }); setAchados([]); setBusca(""); }}>{c.nome}</button></li>)}
                </ul>
              )}
            </>
          )}
        </div>
        <label className={rot}><span>Título <span className="text-red-600">*</span></span><input className={inputCls} value={f.titulo} onChange={set("titulo")} required maxLength={120} placeholder="Ex.: Manutenção mensal dos celulares da empresa" /></label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className={rot}>Tipo<select className={inputCls} value={f.tipo} onChange={set("tipo")}>{TIPOS.map((t) => <option key={t}>{t}</option>)}</select></label>
          <label className={rot}>Valor mensal (R$)<input className={inputCls} inputMode="decimal" value={f.valorMensal} onChange={set("valorMensal")} /></label>
          <label className={rot}><span>Início <span className="text-red-600">*</span></span><input type="date" className={inputCls} value={f.inicio} onChange={set("inicio")} required /></label>
          <label className={rot}>Fim (em branco = sem prazo)<input type="date" className={inputCls} value={f.fim} min={f.inicio} onChange={set("fim")} /></label>
        </div>
        <label className={rot}>Texto do contrato / cláusulas<textarea className={`${inputCls} min-h-32 py-3`} value={f.texto} onChange={set("texto")} maxLength={4000} /></label>
        <Aviso texto={erro} />
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-line" onClick={fechar}>Cancelar</button>
          <button className="btn btn-blue" disabled={salvando}>{salvando ? "Salvando…" : f.id ? "Salvar" : "Criar contrato"}</button>
        </div>
      </form>
    </div>
  );
}

/** Contratos: acordos com clientes (manutenção, garantia estendida, locação) com vigência, valor mensal e texto. */
export function Contratos() {
  const carregar = useCallback(() => api.contratos(), []);
  const { dados, erro, recarregar } = useCarregar(carregar);
  const [editor, setEditor] = useState<Form | null>(null);
  const [busca, setBusca] = useState("");
  const [filtro, setFiltro] = useState<"" | Situacao>("");
  const [falha, setFalha] = useState("");

  if (!dados) return <Carregando erro={erro} />;
  const novo = () => setEditor({ cliente: null, titulo: "", tipo: TIPOS[0], valorMensal: "", inicio: hojeISO(), fim: "", texto: "" });
  const editar = (c: Contrato) => setEditor({ id: c.id, cliente: { id: c.clienteId, nome: c.clienteNome ?? `Cliente #${c.clienteId}` }, titulo: c.titulo, tipo: c.tipo,
    valorMensal: c.valorMensal == null ? "" : String(c.valorMensal).replace(".", ","), inicio: c.inicio, fim: c.fim ?? "", texto: c.texto ?? "" });
  async function cancelar(c: Contrato) {
    setFalha("");
    try {
      await api.cancelarContrato(c.id, !c.cancelado);
      recarregar();
    } catch (x) {
      setFalha(msgErro(x));
    }
  }

  const termo = busca.trim().toLowerCase();
  const lista = dados.filter((c) => !filtro || situacao(c) === filtro)
    .filter((c) => !termo || c.titulo.toLowerCase().includes(termo) || (c.clienteNome ?? "").toLowerCase().includes(termo) || c.numero.toLowerCase().includes(termo));
  const ativos = dados.filter((c) => ["vigente", "vencendo"].includes(situacao(c)));
  const cartoes = [
    { id: "vigente" as const, nome: "Vigentes", v: String(dados.filter((c) => situacao(c) === "vigente").length), Icone: FileCheck2, cor: "bg-emerald-50 text-emerald-700" },
    { id: "vencendo" as const, nome: "Vencem em 30 dias", v: String(dados.filter((c) => situacao(c) === "vencendo").length), Icone: AlarmClock, cor: "bg-amber/30 text-[#5b3d00]" },
    { id: "vencido" as const, nome: "Vencidos", v: String(dados.filter((c) => situacao(c) === "vencido").length), Icone: ScrollText, cor: "bg-red-100 text-red-700" },
  ];

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span aria-hidden className="grid size-11 place-items-center rounded-xl bg-sky text-brand"><ScrollText size={20} /></span>
          <div>
            <h1 className="text-3xl font-semibold leading-tight">Contratos</h1>
            <p className="text-sm text-gray-500">Acordos com clientes: manutenção, garantia estendida, locação. Vigência, valor e texto num lugar só.</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <ComoUsar aba="contratos" acao={novo} />
          <button className="btn btn-blue" onClick={novo}><Plus size={16} aria-hidden /> Novo contrato</button>
        </div>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {cartoes.map((c) => (
          <li key={c.nome}>
            <button aria-pressed={filtro === c.id} onClick={() => setFiltro(filtro === c.id ? "" : c.id)}
              className={`card flex w-full items-center gap-3 p-4 text-left ${filtro === c.id ? "!border-brand ring-1 ring-brand" : ""}`}>
              <span aria-hidden className={`grid size-9 place-items-center rounded-lg ${c.cor}`}><c.Icone size={16} /></span>
              <span className="grid"><span className="text-xs text-gray-500">{c.nome}</span><span className="text-xl font-bold tabular-nums">{c.v}</span></span>
            </button>
          </li>
        ))}
        <li className="card flex items-center gap-3 p-4">
          <span aria-hidden className="grid size-9 place-items-center rounded-lg bg-violet-50 text-violet-700"><CircleDollarSign size={16} /></span>
          <span className="grid"><span className="text-xs text-gray-500">Receita mensal dos ativos</span><span className="text-xl font-bold tabular-nums">{brl(ativos.reduce((s, c) => s + (c.valorMensal ?? 0), 0))}</span></span>
        </li>
      </ul>
      <div className="card flex flex-wrap items-center gap-2 p-3">
        <input type="search" aria-label="Buscar contratos" placeholder="Buscar nº, título ou cliente" className="h-10 w-64 px-3 text-sm" value={busca} onChange={(e) => setBusca(e.target.value)} />
        <select aria-label="Situação" className="h-10 text-sm" value={filtro} onChange={(e) => setFiltro(e.target.value as typeof filtro)}>
          <option value="">Todas as situações</option>{(Object.keys(SITUACAO) as Situacao[]).map((s) => <option key={s} value={s}>{SITUACAO[s][0]}</option>)}
        </select>
      </div>
      <Aviso texto={falha} />
      <section className="card grid gap-3 p-4">
        <div className="flex items-center justify-between gap-2"><h2 className="font-semibold">Lista de contratos</h2><span className="text-sm text-gray-500">{lista.length} contrato{lista.length === 1 ? "" : "s"}</span></div>
        {lista.length === 0 ? (
          <div className="grid justify-items-center gap-2 py-10 text-center">
            <p className="font-semibold">Nenhum contrato por aqui</p>
            <p className="text-sm text-gray-500">Cadastre os acordos de manutenção ou garantia estendida para acompanhar o vencimento.</p>
            <button className="btn btn-blue" onClick={novo}><Plus size={16} aria-hidden /> Novo contrato</button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead className="text-left text-xs text-gray-500"><tr><th className="p-2 font-normal">Contrato</th><th className="p-2 font-normal">Cliente</th><th className="p-2 font-normal">Tipo</th><th className="p-2 font-normal">Vigência</th><th className="p-2 font-normal">Situação</th><th className="p-2 text-right font-normal">Mensal</th><th className="p-2" /></tr></thead>
              <tbody>
                {lista.map((c) => {
                  const [nome, cor] = SITUACAO[situacao(c)];
                  return (
                    <tr key={c.id} className="cursor-pointer border-t border-line hover:bg-gray-50" onClick={() => editar(c)}>
                      <td className="p-2"><b>{c.titulo}</b><span className="block text-xs text-gray-500">{c.numero}</span></td>
                      <td className="p-2">{c.clienteNome ?? "—"}</td>
                      <td className="p-2 text-gray-600">{c.tipo}</td>
                      <td className="p-2 text-gray-600">{dataBr(c.inicio)} → {c.fim ? dataBr(c.fim) : "sem prazo"}</td>
                      <td className="p-2"><span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${cor}`}>{nome}</span></td>
                      <td className="p-2 text-right tabular-nums">{c.valorMensal == null ? "—" : brl(c.valorMensal)}</td>
                      <td className="p-2 text-right" onClick={(e) => e.stopPropagation()}><button className="btn btn-line !min-h-8 !px-3 !text-xs" onClick={() => cancelar(c)}>{c.cancelado ? "Reativar" : "Cancelar"}</button></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
      {editor && <Editor key={editor.id ?? "novo"} inicial={editor} fechar={() => setEditor(null)} salvo={() => { setEditor(null); recarregar(); }} />}
    </div>
  );
}
