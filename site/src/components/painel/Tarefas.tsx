"use client";

import { AlarmClock, CalendarCheck, CalendarDays, CheckCircle2, ChevronLeft, ChevronRight, List, ListChecks, Plus, ShieldCheck, Trash2, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { dados as api } from "@/lib/dados";
import type { Cliente, Tarefa } from "@/lib/tipos";
import { ComoUsar } from "./Ajuda";
import { Lembretes } from "./Lembretes";
import { Aviso, Carregando, inputCls, msgErro, useCarregar } from "./ui";

const TIPOS = ["Ligar", "WhatsApp", "Visita", "Reunião", "Cobrança", "Outro"];
const PRIORIDADES = ["Urgente", "Alta", "Média", "Baixa"];
const COR_PRIORIDADE: Record<string, string> = {
  Urgente: "bg-red-100 text-red-700", Alta: "bg-orange-100 text-orange-700", Média: "bg-sky text-brand", Baixa: "bg-gray-100 text-gray-600",
};
const hoje = () => new Date().toLocaleDateString("sv-SE");
const dataBr = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString("pt-BR");

type Form = { id?: number; titulo: string; descricao: string; tipo: string; prioridade: string; responsavel: string; prazo: string; cliente: Cliente | null };

/** Janela "Nova tarefa / Editar tarefa". */
function Editor({ inicial, equipe, fechar, salvo }: { inicial: Form; equipe: string[]; fechar: () => void; salvo: () => void }) {
  const [f, setF] = useState(inicial);
  const [busca, setBusca] = useState("");
  const [achados, setAchados] = useState<Cliente[]>([]);
  const [erro, setErro] = useState("");
  const [salvando, setSalvando] = useState(false);
  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });

  async function buscar(q: string) {
    setBusca(q);
    setAchados(q.trim().length >= 2 ? await api.clientes(q).catch(() => []) : []);
  }
  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (salvando) return;
    setErro("");
    setSalvando(true);
    try {
      await api.salvarTarefa({ id: f.id, titulo: f.titulo.trim(), descricao: f.descricao.trim() || null, tipo: f.tipo, prioridade: f.prioridade,
        responsavel: f.responsavel || null, prazo: f.prazo || null, clienteId: f.cliente?.id ?? null });
      salvo();
    } catch (x) {
      setErro(msgErro(x));
    } finally {
      setSalvando(false);
    }
  }

  const rot = "grid gap-1.5 text-xs font-semibold text-gray-600";
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/30 p-4" role="dialog" aria-modal aria-label={f.id ? "Editar tarefa" : "Nova tarefa"}>
      <form onSubmit={salvar} className="card grid max-h-[90vh] w-full max-w-xl gap-4 overflow-y-auto p-5">
        <div className="flex items-start justify-between gap-2">
          <h2 className="text-lg font-semibold">{f.id ? "Editar tarefa" : "Nova tarefa"}</h2>
          <button type="button" aria-label="Fechar" className="text-gray-400 hover:text-gray-700" onClick={fechar}><X size={18} /></button>
        </div>
        <label className={rot}><span>O que fazer <span className="text-red-600">*</span></span>
          <input className={inputCls} value={f.titulo} onChange={set("titulo")} required maxLength={120} placeholder="Ex.: Ligar para o cliente sobre o orçamento" autoFocus />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className={rot}>Tipo<select className={inputCls} value={f.tipo} onChange={set("tipo")}>{TIPOS.map((t) => <option key={t}>{t}</option>)}</select></label>
          <label className={rot}>Prioridade<select className={inputCls} value={f.prioridade} onChange={set("prioridade")}>{PRIORIDADES.map((p) => <option key={p}>{p}</option>)}</select></label>
          <label className={rot}>Responsável
            <select className={inputCls} value={f.responsavel} onChange={set("responsavel")}>
              <option value="">Sem responsável</option>
              {[...new Set([...equipe, ...(f.responsavel ? [f.responsavel] : [])])].map((n) => <option key={n}>{n}</option>)}
            </select>
          </label>
          <label className={rot}>Prazo<input type="date" className={inputCls} value={f.prazo} onChange={set("prazo")} /></label>
        </div>
        <div className={rot}>
          <span>Cliente (opcional)</span>
          {f.cliente ? (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-line px-3 py-2 text-sm font-normal text-gray-800">
              <b>{f.cliente.nome}</b><button type="button" className="text-xs font-semibold text-brand" onClick={() => setF({ ...f, cliente: null })}>Trocar</button>
            </div>
          ) : (
            <>
              <input type="search" className={inputCls} value={busca} onChange={(e) => buscar(e.target.value)} placeholder="Buscar por nome ou telefone" aria-label="Buscar cliente" />
              {achados.length > 0 && (
                <ul className="grid rounded-xl border border-line text-sm font-normal text-gray-800">
                  {achados.slice(0, 6).map((c) => <li key={c.id}><button type="button" className="w-full p-2.5 text-left hover:bg-gray-50" onClick={() => { setF({ ...f, cliente: c }); setAchados([]); setBusca(""); }}>{c.nome}</button></li>)}
                </ul>
              )}
            </>
          )}
        </div>
        <label className={rot}>Detalhes<textarea className={`${inputCls} min-h-20 py-3`} value={f.descricao} onChange={set("descricao")} maxLength={1000} /></label>
        <Aviso texto={erro} />
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-line" onClick={fechar}>Cancelar</button>
          <button className="btn btn-blue" disabled={salvando}>{salvando ? "Salvando…" : f.id ? "Salvar" : "Criar tarefa"}</button>
        </div>
      </form>
    </div>
  );
}

const NOMES_MES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

/** Calendário do mês: cada tarefa no dia do prazo; clique abre a tarefa, clique no dia cria uma tarefa para ele. */
function Calendario({ tarefas, abrir, criarNoDia }: { tarefas: Tarefa[]; abrir: (t: Tarefa) => void; criarNoDia: (d: string) => void }) {
  const [ref, setRef] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); });
  const h = hoje();
  const ano = ref.getFullYear(), mes = ref.getMonth();
  const inicio = new Date(ano, mes, 1 - new Date(ano, mes, 1).getDay());
  const dias = Array.from({ length: 42 }, (_, i) => new Date(inicio.getFullYear(), inicio.getMonth(), inicio.getDate() + i));
  const iso = (d: Date) => d.toLocaleDateString("sv-SE");
  const semPrazo = tarefas.filter((t) => !t.prazo && !t.concluida);
  return (
    <section className="card grid gap-3 p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-semibold">{NOMES_MES[mes][0].toUpperCase() + NOMES_MES[mes].slice(1)} de {ano}</h2>
        <div className="flex gap-1">
          <button aria-label="Mês anterior" className="btn btn-line !min-h-8 !px-2" onClick={() => setRef(new Date(ano, mes - 1, 1))}><ChevronLeft size={15} /></button>
          <button className="btn btn-line !min-h-8 !px-3 !text-xs" onClick={() => { const d = new Date(); setRef(new Date(d.getFullYear(), d.getMonth(), 1)); }}>Hoje</button>
          <button aria-label="Próximo mês" className="btn btn-line !min-h-8 !px-2" onClick={() => setRef(new Date(ano, mes + 1, 1))}><ChevronRight size={15} /></button>
        </div>
      </div>
      <div className="grid grid-cols-7 text-center text-xs font-semibold text-gray-500">{["dom", "seg", "ter", "qua", "qui", "sex", "sáb"].map((d) => <span key={d} className="py-1">{d}</span>)}</div>
      <div className="grid grid-cols-7 gap-px overflow-hidden rounded-xl border border-line bg-line">
        {dias.map((d) => {
          const di = iso(d);
          const doDia = tarefas.filter((t) => t.prazo === di);
          const foraDoMes = d.getMonth() !== mes;
          return (
            <div key={di} className={`grid min-h-24 content-start gap-1 p-1.5 ${foraDoMes ? "bg-gray-50" : "bg-white"}`}>
              <button className={`justify-self-start rounded-full px-1.5 text-xs ${di === h ? "bg-blue-600 font-bold text-white" : foraDoMes ? "text-gray-400" : "text-gray-600 hover:bg-gray-100"}`}
                onClick={() => criarNoDia(di)} title="Nova tarefa neste dia" aria-label={`Nova tarefa em ${d.toLocaleDateString("pt-BR")}`}>{d.getDate()}</button>
              {doDia.slice(0, 3).map((t) => (
                <button key={t.id} onClick={() => abrir(t)} title={t.titulo}
                  className={`truncate rounded px-1.5 py-0.5 text-left text-[11px] font-semibold ${t.concluida ? "bg-gray-100 text-gray-400 line-through" : !t.concluida && di < h ? "bg-red-100 text-red-700" : COR_PRIORIDADE[t.prioridade] ?? "bg-sky text-brand"}`}>{t.titulo}</button>
              ))}
              {doDia.length > 3 && <span className="px-1.5 text-[11px] text-gray-500">+{doDia.length - 3} tarefa(s)</span>}
            </div>
          );
        })}
      </div>
      {semPrazo.length > 0 && <p className="text-xs text-gray-500">{semPrazo.length} tarefa(s) sem prazo não aparecem no calendário; veja na lista.</p>}
    </section>
  );
}

/** Tarefas: o que a equipe precisa fazer (com prazo, responsável e prioridade), e os lembretes de garantia numa aba. */
export function Tarefas() {
  const [aba, setAba] = useState<"tarefas" | "garantias">("tarefas");
  const carregar = useCallback(async () => {
    const [abertas, feitas] = await Promise.all([api.tarefas(false), api.tarefas(true)]);
    return { abertas, feitas };
  }, []);
  const { dados, erro, recarregar } = useCarregar(carregar);
  const [equipe, setEquipe] = useState<string[]>([]);
  const [editor, setEditor] = useState<Form | null>(null);
  const [busca, setBusca] = useState("");
  const [responsavel, setResponsavel] = useState("");
  const [prioridade, setPrioridade] = useState("");
  const [atalho, setAtalho] = useState<"" | "hoje" | "atrasadas" | "concluidas">("");
  const [falha, setFalha] = useState("");
  const [visao, setVisao] = useState<"lista" | "calendario">("lista");

  useEffect(() => {
    api.equipe().then((u) => setEquipe(u.filter((x) => x.ativo).map((x) => x.nome))).catch(() => undefined);
  }, []);

  const nova = () => setEditor({ titulo: "", descricao: "", tipo: "Ligar", prioridade: "Média", responsavel: "", prazo: hoje(), cliente: null });
  const editar = (t: Tarefa) => setEditor({ id: t.id, titulo: t.titulo, descricao: t.descricao ?? "", tipo: t.tipo, prioridade: t.prioridade, responsavel: t.responsavel ?? "", prazo: t.prazo ?? "",
    cliente: t.clienteId ? ({ id: t.clienteId, nome: t.clienteNome ?? `Cliente #${t.clienteId}` } as Cliente) : null });

  async function marcar(t: Tarefa) {
    setFalha("");
    try {
      await api.concluirTarefa(t.id, !t.concluida);
      recarregar();
    } catch (x) {
      setFalha(msgErro(x));
    }
  }
  async function excluir(t: Tarefa) {
    setFalha("");
    try {
      await api.excluirTarefa(t.id);
      recarregar();
    } catch (x) {
      setFalha(msgErro(x));
    }
  }

  const cabecalho = (
    <div className="card grid gap-3 p-5 pb-0">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span aria-hidden className="grid size-11 place-items-center rounded-xl bg-sky text-brand"><ListChecks size={20} /></span>
          <div>
            <h1 className="text-3xl font-semibold leading-tight">Tarefas</h1>
            <p className="text-sm text-gray-500">O que a equipe precisa fazer, com prazo e responsável, e os avisos de garantia.</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <ComoUsar aba="lembretes" acao={nova} />
          <button className="btn btn-blue" onClick={nova}><Plus size={16} aria-hidden /> Nova tarefa</button>
        </div>
      </div>
      <nav className="flex gap-4 overflow-x-auto [&>*]:shrink-0 [&>*]:whitespace-nowrap" aria-label="Tarefas">
        {([["tarefas", "Tarefas", ListChecks], ["garantias", "Lembretes de garantia", ShieldCheck]] as const).map(([id, nome, Icone]) => (
          <button key={id} aria-current={aba === id} onClick={() => setAba(id)}
            className={`flex items-center gap-1.5 border-b-2 pb-3 text-sm font-semibold ${aba === id ? "border-brand text-brand" : "border-transparent text-gray-500 hover:text-gray-800"}`}>
            <Icone size={15} aria-hidden /> {nome}
          </button>
        ))}
      </nav>
    </div>
  );

  if (aba === "garantias") return <div className="grid gap-4">{cabecalho}<Lembretes /></div>;
  if (!dados) return <div className="grid gap-4">{cabecalho}<Carregando erro={erro} /></div>;

  const h = hoje();
  const atrasada = (t: Tarefa) => !!t.prazo && t.prazo < h;
  const base = atalho === "concluidas" ? dados.feitas : dados.abertas;
  const termo = busca.trim().toLowerCase();
  const lista = base
    .filter((t) => !termo || t.titulo.toLowerCase().includes(termo) || (t.clienteNome ?? "").toLowerCase().includes(termo))
    .filter((t) => !responsavel || (responsavel === "-" ? !t.responsavel : t.responsavel === responsavel))
    .filter((t) => !prioridade || t.prioridade === prioridade)
    .filter((t) => (atalho === "hoje" ? t.prazo === h : atalho === "atrasadas" ? atrasada(t) : true));
  const responsaveis = [...new Set([...equipe, ...dados.abertas.map((t) => t.responsavel).filter((r): r is string => !!r)])];
  const cartoes = [
    { id: "" as const, nome: "Abertas", n: dados.abertas.length, Icone: ListChecks, cor: "bg-sky text-brand" },
    { id: "hoje" as const, nome: "Para hoje", n: dados.abertas.filter((t) => t.prazo === h).length, Icone: CalendarCheck, cor: "bg-amber/30 text-[#5b3d00]" },
    { id: "atrasadas" as const, nome: "Atrasadas", n: dados.abertas.filter(atrasada).length, Icone: AlarmClock, cor: "bg-red-100 text-red-700" },
    { id: "concluidas" as const, nome: "Concluídas", n: dados.feitas.length, Icone: CheckCircle2, cor: "bg-emerald-50 text-emerald-700" },
  ];

  return (
    <div className="grid gap-4">
      {cabecalho}
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {cartoes.map((c) => (
          <li key={c.nome}>
            <button aria-pressed={atalho === c.id} onClick={() => setAtalho(atalho === c.id ? "" : c.id)}
              className={`card flex w-full items-center gap-3 p-4 text-left ${atalho === c.id && c.id ? "!border-brand ring-1 ring-brand" : ""}`}>
              <span aria-hidden className={`grid size-9 place-items-center rounded-lg ${c.cor}`}><c.Icone size={16} /></span>
              <span className="grid"><span className="text-xs text-gray-500">{c.nome}</span><span className="text-xl font-bold tabular-nums">{c.n}</span></span>
            </button>
          </li>
        ))}
      </ul>
      <div className="card flex flex-wrap items-center gap-2 p-3">
        <input type="search" aria-label="Buscar tarefas" placeholder="Buscar tarefa ou cliente" className="h-10 w-64 px-3 text-sm" value={busca} onChange={(e) => setBusca(e.target.value)} />
        <select aria-label="Responsável" className="h-10 text-sm" value={responsavel} onChange={(e) => setResponsavel(e.target.value)}>
          <option value="">Todos os responsáveis</option><option value="-">Sem responsável</option>
          {responsaveis.map((r) => <option key={r}>{r}</option>)}
        </select>
        <select aria-label="Prioridade" className="h-10 text-sm" value={prioridade} onChange={(e) => setPrioridade(e.target.value)}>
          <option value="">Todas as prioridades</option>{PRIORIDADES.map((p) => <option key={p}>{p}</option>)}
        </select>
        <div className="ml-auto grid grid-cols-2 gap-1 rounded-xl bg-gray-100 p-1" role="radiogroup" aria-label="Visão">
          {([["lista", "Lista", List], ["calendario", "Calendário", CalendarDays]] as const).map(([id, nome, Icone]) => (
            <button key={id} role="radio" aria-checked={visao === id} onClick={() => setVisao(id)}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold ${visao === id ? "bg-white shadow-sm" : "text-gray-500"}`}><Icone size={14} aria-hidden /> {nome}</button>
          ))}
        </div>
      </div>
      <Aviso texto={falha} />
      {visao === "calendario" ? (
        <Calendario tarefas={[...lista, ...(atalho === "concluidas" ? [] : dados.feitas.filter((t) => lista.every((x) => x.id !== t.id)))]} abrir={editar}
          criarNoDia={(d) => setEditor({ titulo: "", descricao: "", tipo: "Ligar", prioridade: "Média", responsavel: "", prazo: d, cliente: null })} />
      ) : (
      <section className="card grid gap-2 p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-semibold">{atalho === "concluidas" ? "Tarefas concluídas" : "Lista de tarefas"}</h2>
          <span className="text-sm text-gray-500">{lista.length} tarefa{lista.length === 1 ? "" : "s"}</span>
        </div>
        {lista.length === 0 ? (
          <div className="grid justify-items-center gap-2 py-10 text-center">
            <p className="font-semibold">Nenhuma tarefa por aqui</p>
            <p className="text-sm text-gray-500">Crie uma tarefa para não esquecer o retorno de um cliente, uma cobrança ou um pedido de peça.</p>
            <button className="btn btn-blue" onClick={nova}><Plus size={16} aria-hidden /> Nova tarefa</button>
          </div>
        ) : (
          <ul className="grid">
            {lista.map((t) => (
              <li key={t.id} className="flex items-start gap-3 border-t border-line py-3 first:border-0">
                <input type="checkbox" className="mt-1 h-5 w-5 shrink-0" checked={t.concluida} onChange={() => marcar(t)} aria-label={t.concluida ? `Reabrir: ${t.titulo}` : `Concluir: ${t.titulo}`} />
                <button className="grid min-w-0 flex-1 gap-1 text-left" onClick={() => editar(t)}>
                  <span className={`font-semibold [overflow-wrap:anywhere] ${t.concluida ? "text-gray-400 line-through" : ""}`}>{t.titulo}</span>
                  <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-500">
                    <span className={`rounded-full px-2 py-0.5 font-semibold ${COR_PRIORIDADE[t.prioridade] ?? ""}`}>{t.prioridade}</span>
                    <span>{t.tipo}</span>
                    {t.prazo && <span className={!t.concluida && atrasada(t) ? "font-semibold text-red-700" : ""}>{t.prazo === h ? "Hoje" : dataBr(t.prazo)}</span>}
                    <span>{t.responsavel ?? "Sem responsável"}</span>
                    {t.clienteNome && <span>· {t.clienteNome}</span>}
                  </span>
                  {t.descricao && <span className="text-sm text-gray-600">{t.descricao}</span>}
                </button>
                <button aria-label={`Excluir: ${t.titulo}`} className="rounded p-1 text-gray-400 hover:bg-red-50 hover:text-red-700" onClick={() => excluir(t)}><Trash2 size={15} /></button>
              </li>
            ))}
          </ul>
        )}
      </section>
      )}
      {editor && <Editor key={editor.id ?? "nova"} inicial={editor} equipe={equipe} fechar={() => setEditor(null)} salvo={() => { setEditor(null); recarregar(); }} />}
    </div>
  );
}
