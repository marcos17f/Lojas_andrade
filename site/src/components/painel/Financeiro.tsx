"use client";

import { AlarmClock, ArrowDownCircle, ArrowUpCircle, Check, Landmark, Plus, Scale, Trash2, Undo2, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { dados as api } from "@/lib/dados";
import { brl, hojeISO, mesAtual } from "@/lib/datas";
import type { Lancamento, Resumo } from "@/lib/tipos";
import { ComoUsar } from "./Ajuda";
import { Aviso, Carregando, inputCls, msgErro, useCarregar } from "./ui";

const CATEGORIAS_SAIDA = ["Mercadoria", "Peças", "Aluguel", "Energia e água", "Internet e telefone", "Salários", "Impostos", "Marketing", "Manutenção", "Outros"];
const CATEGORIAS_ENTRADA = ["Venda", "Serviço", "Outros"];
const FORMAS = ["Pix", "Dinheiro", "Cartão de débito", "Cartão de crédito", "Boleto", "Transferência"];
const ORIGEM: Record<string, string> = { VENDA: "Venda", ORDEM: "Ordem de serviço", MANUAL: "Manual" };
const dataBr = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString("pt-BR");

type Form = { id?: number; tipo: "ENTRADA" | "SAIDA"; descricao: string; valor: string; data: string; pago: boolean; categoria: string; formaPagamento: string; observacao: string };

/** Janela "Novo lançamento / Editar lançamento": receita ou despesa, paga ou em aberto (conta a pagar/receber). */
function Editor({ inicial, fechar, salvo }: { inicial: Form; fechar: () => void; salvo: () => void }) {
  const [f, setF] = useState(inicial);
  const [erro, setErro] = useState("");
  const [salvando, setSalvando] = useState(false);
  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  const categorias = f.tipo === "SAIDA" ? CATEGORIAS_SAIDA : CATEGORIAS_ENTRADA;

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (salvando) return;
    const valor = Number(f.valor.replace(/\./g, "").replace(",", "."));
    if (!(valor > 0)) return setErro("Informe um valor maior que zero.");
    setErro("");
    setSalvando(true);
    try {
      const l = { tipo: f.tipo, descricao: f.descricao.trim(), valor, data: f.data, pago: f.pago, categoria: f.categoria || null, formaPagamento: f.formaPagamento || null, observacao: f.observacao.trim() || null };
      if (f.id) await api.editarLancamento(f.id, l);
      else await api.lancar(l);
      salvo();
    } catch (x) {
      setErro(msgErro(x));
    } finally {
      setSalvando(false);
    }
  }

  const rot = "grid gap-1.5 text-xs font-semibold text-gray-600";
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/30 p-4" role="dialog" aria-modal aria-label={f.id ? "Editar lançamento" : "Novo lançamento"}>
      <form onSubmit={salvar} className="card grid max-h-[90vh] w-full max-w-xl gap-4 overflow-y-auto p-5">
        <div className="flex items-start justify-between gap-2">
          <h2 className="text-lg font-semibold">{f.id ? "Editar lançamento" : "Novo lançamento"}</h2>
          <button type="button" aria-label="Fechar" className="text-gray-400 hover:text-gray-700" onClick={fechar}><X size={18} /></button>
        </div>
        <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Tipo">
          {(["SAIDA", "ENTRADA"] as const).map((t) => (
            <button key={t} type="button" role="radio" aria-checked={f.tipo === t} onClick={() => setF({ ...f, tipo: t, categoria: "" })}
              className={`flex items-center justify-center gap-2 rounded-xl border p-3 text-sm font-semibold ${f.tipo === t ? (t === "SAIDA" ? "border-red-300 bg-red-50 text-red-700" : "border-emerald-300 bg-emerald-50 text-emerald-700") : "border-line"}`}>
              {t === "SAIDA" ? <ArrowDownCircle size={16} aria-hidden /> : <ArrowUpCircle size={16} aria-hidden />} {t === "SAIDA" ? "Despesa (saída)" : "Receita (entrada)"}
            </button>
          ))}
        </div>
        <label className={rot}><span>Descrição <span className="text-red-600">*</span></span>
          <input className={inputCls} value={f.descricao} onChange={set("descricao")} required maxLength={200} placeholder={f.tipo === "SAIDA" ? "Ex.: Aluguel de dezembro" : "Ex.: Conserto pago à parte"} autoFocus />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className={rot}><span>Valor (R$) <span className="text-red-600">*</span></span><input className={inputCls} inputMode="decimal" value={f.valor} onChange={set("valor")} required /></label>
          <label className={rot}><span>{f.pago ? "Data" : "Vencimento"} <span className="text-red-600">*</span></span><input type="date" className={inputCls} value={f.data} onChange={set("data")} required /></label>
          <label className={rot}>Categoria
            <select className={inputCls} value={f.categoria} onChange={set("categoria")}><option value="">Sem categoria</option>{[...new Set([...categorias, ...(f.categoria ? [f.categoria] : [])])].map((c) => <option key={c}>{c}</option>)}</select>
          </label>
          <label className={rot}>Forma de pagamento
            <select className={inputCls} value={f.formaPagamento} onChange={set("formaPagamento")}><option value="">—</option>{[...new Set([...FORMAS, ...(f.formaPagamento ? [f.formaPagamento] : [])])].map((c) => <option key={c}>{c}</option>)}</select>
          </label>
        </div>
        <label className="flex items-center gap-3 text-sm">
          <input type="checkbox" className="h-5 w-5" checked={f.pago} onChange={(e) => setF({ ...f, pago: e.target.checked })} />
          {f.tipo === "SAIDA" ? "Já foi paga" : "Já foi recebida"} <span className="text-xs text-gray-500">(desmarcado = fica em contas a {f.tipo === "SAIDA" ? "pagar" : "receber"})</span>
        </label>
        <label className={rot}>Observação<textarea className={`${inputCls} min-h-16 py-3`} value={f.observacao} onChange={set("observacao")} maxLength={500} /></label>
        <Aviso texto={erro} />
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-line" onClick={fechar}>Cancelar</button>
          <button className="btn btn-blue" disabled={salvando}>{salvando ? "Salvando…" : f.id ? "Salvar" : "Lançar"}</button>
        </div>
      </form>
    </div>
  );
}

/** Financeiro: resumo do mês, lançamentos e contas a pagar e a receber. Vendas e OS entregues entram sozinhas. */
export function Financeiro() {
  const [mes, setMes] = useState(mesAtual());
  const carregar = useCallback(async () => {
    const [resumo, lancamentos] = await Promise.all([api.resumo(mes), api.lancamentos(mes)]);
    return { resumo, lancamentos };
  }, [mes]);
  const { dados, erro, recarregar } = useCarregar(carregar);
  const [aba, setAba] = useState<"todos" | "receber" | "pagar" | "fluxo" | "recibos" | "analises">("todos");
  const [busca, setBusca] = useState("");
  const [categoria, setCategoria] = useState("");
  const [situacao, setSituacao] = useState("");
  const [editor, setEditor] = useState<Form | null>(null);
  const [falha, setFalha] = useState("");

  const hoje = hojeISO();
  const pago = (l: Lancamento) => l.pago ?? true;
  const atrasado = (l: Lancamento) => !pago(l) && l.data < hoje;
  const novo = (tipo: Form["tipo"] = "SAIDA", emAberto = false) => setEditor({ tipo, descricao: "", valor: "", data: hoje, pago: !emAberto, categoria: "", formaPagamento: "", observacao: "" });
  const editar = (l: Lancamento) => setEditor({ id: l.id, tipo: l.tipo, descricao: l.descricao, valor: String(l.valor).replace(".", ","), data: l.data, pago: pago(l),
    categoria: l.categoria ?? "", formaPagamento: l.formaPagamento ?? "", observacao: l.observacao ?? "" });

  async function acao(f: () => Promise<unknown>) {
    setFalha("");
    try {
      await f();
      recarregar();
    } catch (x) {
      setFalha(msgErro(x));
    }
  }

  const cabecalho = (
    <div className="card grid gap-3 p-5 pb-0">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span aria-hidden className="grid size-11 place-items-center rounded-xl bg-sky text-brand"><Landmark size={20} /></span>
          <div>
            <h1 className="text-3xl font-semibold leading-tight">Financeiro</h1>
            <p className="text-sm text-gray-500">Entradas, saídas e contas a pagar e a receber. Vendas e ordens entregues entram sozinhas.</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input type="month" aria-label="Mês" value={mes} onChange={(e) => e.target.value && setMes(e.target.value)} className="h-10 px-3 text-sm" />
          <ComoUsar aba="financeiro" acao={() => novo()} />
          <button className="btn btn-line" onClick={() => dados && exportar(dados.lancamentos, mes)}>⇩ Exportar</button>
          <button className="btn btn-blue" onClick={() => novo(aba === "receber" ? "ENTRADA" : "SAIDA", aba !== "todos")}><Plus size={16} aria-hidden /> Novo lançamento</button>
        </div>
      </div>
      <nav className="flex gap-4 overflow-x-auto [&>*]:shrink-0 [&>*]:whitespace-nowrap" aria-label="Financeiro">
        {([["todos", "Lançamentos"], ["receber", "Contas a receber"], ["pagar", "Contas a pagar"], ["fluxo", "Fluxo de caixa"], ["recibos", "Recibos"], ["analises", "Análises"]] as const).map(([id, nome]) => (
          <button key={id} aria-current={aba === id} onClick={() => { setAba(id); setCategoria(""); }}
            className={`border-b-2 pb-3 text-sm font-semibold ${aba === id ? "border-brand text-brand" : "border-transparent text-gray-500 hover:text-gray-800"}`}>{nome}</button>
        ))}
      </nav>
    </div>
  );
  if (!dados) return <div className="grid gap-4">{cabecalho}<Carregando erro={erro} /></div>;

  const r = dados.resumo;
  const cartoes = [
    { nome: "Recebido no mês", v: brl(r.entradas), Icone: ArrowUpCircle, cor: "bg-emerald-50 text-emerald-700" },
    { nome: "Pago no mês", v: brl(r.saidas), Icone: ArrowDownCircle, cor: "bg-red-50 text-red-700" },
    { nome: r.saldo < 0 ? "Prejuízo do mês" : "Saldo do mês", v: brl(r.saldo), Icone: Scale, cor: r.saldo < 0 ? "bg-red-100 text-red-700" : "bg-sky text-brand" },
    { nome: "A receber", v: brl(r.aReceber ?? 0), Icone: ArrowUpCircle, cor: "bg-violet-50 text-violet-700" },
    { nome: "A pagar", v: brl(r.aPagar ?? 0), Icone: ArrowDownCircle, cor: "bg-amber/30 text-[#5b3d00]" },
    { nome: "Contas atrasadas", v: String(r.atrasadas ?? 0), Icone: AlarmClock, cor: "bg-red-100 text-red-700" },
  ];
  const lucroBruto = (r.vendidoComCusto ?? 0) - (r.custoItens ?? 0);
  const base = dados.lancamentos.filter((l) => (aba === "receber" ? l.tipo === "ENTRADA" && !pago(l) : aba === "pagar" ? l.tipo === "SAIDA" && !pago(l) : true));
  const termo = busca.trim().toLowerCase();
  const lista = base
    .filter((l) => !termo || l.descricao.toLowerCase().includes(termo))
    .filter((l) => !categoria || (l.categoria ?? ORIGEM[l.origem] ?? "") === categoria)
    .filter((l) => (situacao === "pago" ? pago(l) : situacao === "aberto" ? !pago(l) && !atrasado(l) : situacao === "atrasado" ? atrasado(l) : true));
  const categorias = [...new Set(base.map((l) => l.categoria ?? ORIGEM[l.origem] ?? "").filter(Boolean))].sort();
  const total = lista.reduce((s, l) => s + (l.tipo === "ENTRADA" ? l.valor : -l.valor), 0);

  return (
    <div className="grid gap-4">
      {cabecalho}
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-6">
        {cartoes.map((c) => (
          <li key={c.nome} className="card flex items-center gap-3 p-4">
            <span aria-hidden className={`grid size-9 shrink-0 place-items-center rounded-lg ${c.cor}`}><c.Icone size={16} /></span>
            <span className="grid min-w-0"><span className="text-xs text-gray-500">{c.nome}</span><span className="truncate text-lg font-bold tabular-nums">{c.v}</span></span>
          </li>
        ))}
      </ul>
      <section className="card flex flex-wrap items-center justify-between gap-3 p-4">
        <div>
          <h2 className="font-semibold">Lucro bruto das vendas</h2>
          <p className="text-xs text-gray-500">Vendas no balcão dos produtos com custo cadastrado, menos o custo deles. {r.vendidoComCusto ? "" : "Cadastre o custo em Produtos/Serviços para ver aqui."}</p>
        </div>
        <dl className="flex flex-wrap gap-6 text-sm">
          <div><dt className="text-xs text-gray-500">Vendido</dt><dd className="font-semibold tabular-nums">{brl(r.vendidoComCusto ?? 0)}</dd></div>
          <div><dt className="text-xs text-gray-500">Custo dos itens</dt><dd className="font-semibold tabular-nums text-red-700">− {brl(r.custoItens ?? 0)}</dd></div>
          <div><dt className="text-xs text-gray-500">Lucro bruto</dt><dd className={`font-bold tabular-nums ${lucroBruto < 0 ? "text-red-700" : "text-emerald-700"}`}>{brl(lucroBruto)}{r.vendidoComCusto ? ` · ${Math.round((lucroBruto / r.vendidoComCusto) * 100)}%` : ""}</dd></div>
        </dl>
      </section>
      {aba === "fluxo" && <Fluxo lancamentos={dados.lancamentos} mes={mes} />}
      {aba === "recibos" && <Recibos mes={mes} />}
      {aba === "analises" && <Analises lancamentos={dados.lancamentos} resumo={dados.resumo} />}
      {!["fluxo", "recibos", "analises"].includes(aba) && <>
      <div className="card flex flex-wrap items-center gap-2 p-3">
        <input type="search" aria-label="Buscar lançamentos" placeholder="Buscar descrição" className="h-10 w-64 px-3 text-sm" value={busca} onChange={(e) => setBusca(e.target.value)} />
        <select aria-label="Categoria" className="h-10 text-sm" value={categoria} onChange={(e) => setCategoria(e.target.value)}>
          <option value="">Todas as categorias</option>{categorias.map((c) => <option key={c}>{c}</option>)}
        </select>
        <select aria-label="Situação" className="h-10 text-sm" value={situacao} onChange={(e) => setSituacao(e.target.value)}>
          <option value="">Todas as situações</option><option value="pago">Pagos</option><option value="aberto">Em aberto</option><option value="atrasado">Atrasados</option>
        </select>
      </div>
      <Aviso texto={falha} />
      <section className="card grid gap-3 p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-semibold">{aba === "receber" ? "Contas a receber" : aba === "pagar" ? "Contas a pagar" : "Lançamentos do mês"}</h2>
          <span className="text-sm text-gray-500">{lista.length} lançamento{lista.length === 1 ? "" : "s"} · <b className={total < 0 ? "text-red-700" : "text-emerald-700"}>{brl(total)}</b></span>
        </div>
        {lista.length === 0 ? (
          <div className="grid justify-items-center gap-2 py-10 text-center">
            <p className="font-semibold">Nada por aqui neste mês</p>
            <p className="text-sm text-gray-500">{aba === "todos" ? "Lance uma despesa ou receita; vendas e OS entregues aparecem sozinhas." : "Lance uma conta em aberto para acompanhar o vencimento."}</p>
            <button className="btn btn-blue" onClick={() => novo(aba === "receber" ? "ENTRADA" : "SAIDA", aba !== "todos")}><Plus size={16} aria-hidden /> Novo lançamento</button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead className="text-left text-xs text-gray-500">
                <tr><th className="p-2 font-normal">Data</th><th className="p-2 font-normal">Descrição</th><th className="p-2 font-normal">Categoria</th><th className="p-2 font-normal">Pagamento</th><th className="p-2 font-normal">Situação</th><th className="p-2 text-right font-normal">Valor</th><th className="p-2" /></tr>
              </thead>
              <tbody>
                {lista.map((l) => {
                  const manual = l.origem === "MANUAL";
                  const sit = pago(l) ? ["Pago", "bg-emerald-50 text-emerald-700"] : atrasado(l) ? ["Atrasado", "bg-red-100 text-red-700"] : ["Em aberto", "bg-amber/30 text-[#5b3d00]"];
                  return (
                    <tr key={l.id} className={`border-t border-line ${manual ? "cursor-pointer hover:bg-gray-50" : ""}`} onClick={() => manual && editar(l)}>
                      <td className="p-2 text-gray-600">{dataBr(l.data)}</td>
                      <td className="p-2"><b className="[overflow-wrap:anywhere]">{l.descricao}</b>{l.observacao && <span className="block text-xs text-gray-500">{l.observacao}</span>}</td>
                      <td className="p-2 text-gray-600">{l.categoria ?? ORIGEM[l.origem] ?? "—"}</td>
                      <td className="p-2 text-gray-600">{l.formaPagamento ?? "—"}</td>
                      <td className="p-2"><span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${sit[1]}`}>{sit[0]}</span></td>
                      <td className={`p-2 text-right font-semibold tabular-nums ${l.tipo === "ENTRADA" ? "text-emerald-700" : "text-red-700"}`}>{l.tipo === "ENTRADA" ? "+" : "−"} {brl(l.valor)}</td>
                      <td className="p-2" onClick={(e) => e.stopPropagation()}>
                        <div className="flex justify-end gap-1">
                          {pago(l) ? (
                            manual && <button aria-label={`Voltar para em aberto: ${l.descricao}`} title="Voltar para em aberto" className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700" onClick={() => acao(() => api.pagarLancamento(l.id, false))}><Undo2 size={15} /></button>
                          ) : (
                            <button className="btn btn-line !min-h-8 !px-2 !text-xs" onClick={() => acao(() => api.pagarLancamento(l.id, true))}><Check size={13} aria-hidden /> {l.tipo === "SAIDA" ? "Pagar" : "Receber"}</button>
                          )}
                          {manual && <button aria-label={`Excluir: ${l.descricao}`} className="rounded p-1 text-gray-400 hover:bg-red-50 hover:text-red-700" onClick={() => acao(() => api.excluirLancamento(l.id))}><Trash2 size={15} /></button>}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
      </>}
      {editor && <Editor key={editor.id ?? "novo"} inicial={editor} fechar={() => setEditor(null)} salvo={() => { setEditor(null); recarregar(); }} />}
    </div>
  );
}

/** Fluxo de caixa do mês: o que entrou e saiu (pago) em cada dia e o saldo acumulado; o que está em aberto aparece como previsto. */
/** Análises: resultado do mês (DRE simples) e para onde foi o dinheiro, só com o que já foi pago ou recebido. */
function Analises({ lancamentos, resumo }: { lancamentos: Lancamento[]; resumo: Resumo }) {
  const pagos = lancamentos.filter((l) => l.pago ?? true);
  const soma = (f: (l: Lancamento) => boolean) => pagos.filter(f).reduce((s, l) => s + l.valor, 0);
  const estornos = soma((l) => l.tipo === "SAIDA" && l.origem === "VENDA");
  const vendas = soma((l) => l.tipo === "ENTRADA" && l.origem === "VENDA") - estornos;
  const servicos = soma((l) => l.tipo === "ENTRADA" && l.origem === "ORDEM");
  const outras = soma((l) => l.tipo === "ENTRADA" && l.origem !== "VENDA" && l.origem !== "ORDEM");
  const receita = vendas + servicos + outras;
  const custo = resumo.custoItens ?? 0;
  const despesas = soma((l) => l.tipo === "SAIDA" && l.origem !== "VENDA");
  const bruto = receita - custo;
  const resultado = bruto - despesas;
  const pct = (v: number) => (receita ? `${Math.round((v / receita) * 100)}%` : "—");
  const porCategoria = new Map<string, number>();
  pagos.filter((l) => l.tipo === "SAIDA" && l.origem !== "VENDA").forEach((l) => porCategoria.set(l.categoria || "Sem categoria", (porCategoria.get(l.categoria || "Sem categoria") ?? 0) + l.valor));
  const categorias = [...porCategoria].sort((a, b) => b[1] - a[1]);
  const maior = Math.max(1, ...categorias.map(([, v]) => v));
  const linha = (nome: string, v: number, forte = false, menos = false) => (
    <tr className={`border-t border-line ${forte ? "font-semibold" : ""}`}>
      <td className="p-2">{nome}</td>
      <td className={`p-2 text-right tabular-nums ${menos ? "text-red-700" : ""}`}>{menos ? `− ${brl(v)}` : brl(v)}</td>
      <td className="p-2 text-right tabular-nums text-gray-500">{pct(v)}</td>
    </tr>
  );
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <section className="card grid content-start gap-3 p-5">
        <h2 className="font-semibold">Resultado do mês</h2>
        <table className="w-full text-sm">
          <tbody>
            {linha("Vendas no balcão (sem cancelamentos)", vendas)}
            {linha("Serviços da assistência", servicos)}
            {outras > 0 && linha("Outras receitas", outras)}
            {linha("Receita", receita, true)}
            {linha("Custo das peças e produtos vendidos", custo, false, true)}
            {linha("Lucro bruto", bruto, true)}
            {linha("Despesas", despesas, false, true)}
            <tr className="border-t-2 border-ink/20 text-base font-bold">
              <td className="p-2">Resultado</td>
              <td className={`p-2 text-right tabular-nums ${resultado >= 0 ? "text-emerald-700" : "text-red-700"}`}>{brl(resultado)}</td>
              <td className="p-2 text-right tabular-nums text-gray-500">{pct(resultado)}</td>
            </tr>
          </tbody>
        </table>
        <p className="text-xs text-gray-500">Só entra o que já foi pago ou recebido. O custo vem do preço de custo cadastrado em cada produto; produto sem custo conta como zero.</p>
      </section>
      <section className="card grid content-start gap-3 p-5">
        <h2 className="font-semibold">Despesas por categoria</h2>
        {categorias.length === 0 ? <p className="py-6 text-center text-sm text-gray-500">Nenhuma despesa paga no mês.</p> : (
          <ul className="grid gap-2">
            {categorias.map(([c, v]) => (
              <li key={c} className="grid grid-cols-[minmax(0,140px)_1fr_auto] items-center gap-3 text-sm">
                <span className="truncate text-gray-600" title={c}>{c}</span>
                <span className="h-2.5 rounded-full bg-gray-100"><span className="block h-full rounded-full bg-red-500" style={{ width: `${(v / maior) * 100}%` }} /></span>
                <span className="text-right font-semibold tabular-nums">{brl(v)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Fluxo({ lancamentos, mes }: { lancamentos: Lancamento[]; mes: string }) {
  const dias = new Date(Number(mes.slice(0, 4)), Number(mes.slice(5)), 0).getDate();
  const linhas = Array.from({ length: dias }, (_, i) => {
    const d = `${mes}-${String(i + 1).padStart(2, "0")}`;
    const doDia = lancamentos.filter((l) => ((l.pago ?? true) ? (l.pagoEm ?? l.data) : l.data) === d);
    const soma = (tipo: string, pago: boolean) => doDia.filter((l) => l.tipo === tipo && (l.pago ?? true) === pago).reduce((s, l) => s + l.valor, 0);
    return { d, entrou: soma("ENTRADA", true), saiu: soma("SAIDA", true), previstoEntrar: soma("ENTRADA", false), previstoSair: soma("SAIDA", false) };
  });
  let saldo = 0;
  const comSaldo = linhas.map((l) => ({ ...l, saldo: (saldo += l.entrou - l.saiu) }));
  const comMovimento = comSaldo.filter((l) => l.entrou || l.saiu || l.previstoEntrar || l.previstoSair);
  const max = Math.max(1, ...comSaldo.map((l) => Math.abs(l.saldo)));
  return (
    <section className="card grid gap-3 p-4">
      <div>
        <h2 className="font-semibold">Fluxo de caixa</h2>
        <p className="text-xs text-gray-500">Entradas e saídas pagas por dia e o saldo acumulado do mês. Contas em aberto aparecem como previstas no vencimento.</p>
      </div>
      <div className="flex h-32 items-end gap-0.5 border-b border-line" role="img" aria-label="Saldo acumulado por dia">
        {comSaldo.map((l) => (
          <span key={l.d} title={`${l.d.slice(8)}/${l.d.slice(5, 7)}: ${brl(l.saldo)}`} className={`flex-1 rounded-t ${l.saldo < 0 ? "bg-red-400" : "bg-blue-500"}`} style={{ height: `${Math.max(2, (Math.abs(l.saldo) / max) * 100)}%` }} />
        ))}
      </div>
      {comMovimento.length === 0 ? <p className="py-6 text-center text-sm text-gray-500">Sem movimento neste mês.</p> : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="text-left text-xs text-gray-500"><tr><th className="p-2 font-normal">Dia</th><th className="p-2 text-right font-normal">Entrou</th><th className="p-2 text-right font-normal">Saiu</th><th className="p-2 text-right font-normal">Previsto</th><th className="p-2 text-right font-normal">Saldo do mês</th></tr></thead>
            <tbody>
              {comMovimento.map((l) => (
                <tr key={l.d} className="border-t border-line">
                  <td className="p-2">{dataBr(l.d)}</td>
                  <td className="p-2 text-right tabular-nums text-emerald-700">{l.entrou ? brl(l.entrou) : "—"}</td>
                  <td className="p-2 text-right tabular-nums text-red-700">{l.saiu ? brl(l.saiu) : "—"}</td>
                  <td className="p-2 text-right text-xs tabular-nums text-gray-500">{l.previstoEntrar || l.previstoSair ? `+${brl(l.previstoEntrar)} / −${brl(l.previstoSair)}` : "—"}</td>
                  <td className={`p-2 text-right font-semibold tabular-nums ${l.saldo < 0 ? "text-red-700" : ""}`}>{brl(l.saldo)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function exportar(lancamentos: Lancamento[], mes: string) {
  const linhas = [["Data", "Tipo", "Descrição", "Categoria", "Forma", "Situação", "Valor"],
    ...lancamentos.map((l) => [l.data, l.tipo === "ENTRADA" ? "Entrada" : "Saída", l.descricao, l.categoria ?? ORIGEM[l.origem] ?? "", l.formaPagamento ?? "",
      (l.pago ?? true) ? "Pago" : "Em aberto", (l.tipo === "ENTRADA" ? l.valor : -l.valor).toFixed(2).replace(".", ",")])];
  const csv = linhas.map((x) => x.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(";")).join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([`﻿${csv}`], { type: "text/csv;charset=utf-8" }));
  a.download = `financeiro-${mes}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}

/** Recibos do mês: vendas do balcão e OS entregues, para abrir, imprimir ou mandar pelo WhatsApp. */
function Recibos({ mes }: { mes: string }) {
  const [lista, setLista] = useState<{ chave: string; quando: string; tipo: string; quem: string; valor: number; codigo: string; cancelada: boolean }[] | null>(null);
  const [erro, setErro] = useState("");
  const [busca, setBusca] = useState("");
  useEffect(() => {
    let vivo = true;
    const de = `${mes}-01`;
    const ate = new Date(Number(mes.slice(0, 4)), Number(mes.slice(5, 7)), 0).toLocaleDateString("sv-SE");
    setLista(null);
    Promise.all([api.vendas(de, ate), api.ordens()]).then(([vendas, ordens]) => {
      if (!vivo) return;
      const r = [
        ...vendas.filter((v) => v.codigoRecibo).map((v) => ({ chave: "v" + v.id, quando: v.criadaEm, tipo: `Venda #${v.id}`, quem: v.clienteNome ?? "Consumidor", valor: v.total, codigo: v.codigoRecibo!, cancelada: v.situacao === "CANCELADA" })),
        ...ordens.filter((o) => o.codigoRecibo && o.entregueEm && o.entregueEm.startsWith(mes)).map((o) => ({ chave: "o" + o.id, quando: o.entregueEm!, tipo: o.numero ?? `OS #${o.id}`, quem: o.cliente ?? "—", valor: o.total, codigo: o.codigoRecibo!, cancelada: false })),
      ].sort((a, b) => b.quando.localeCompare(a.quando));
      setLista(r);
    }).catch((x) => vivo && setErro(msgErro(x)));
    return () => {
      vivo = false;
    };
  }, [mes]);
  const termo = busca.trim().toLowerCase();
  const mostrados = (lista ?? []).filter((r) => !termo || r.tipo.toLowerCase().includes(termo) || r.quem.toLowerCase().includes(termo));
  return (
    <section className="card grid gap-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-semibold">Recibos do mês</h2>
          <p className="text-xs text-gray-500">Vendas do balcão e OS entregues. Abra para imprimir ou mande o link para o cliente.</p>
        </div>
        <input type="search" aria-label="Buscar recibo" placeholder="Buscar nº ou cliente" className="h-10 w-56 px-3 text-sm" value={busca} onChange={(e) => setBusca(e.target.value)} />
      </div>
      <Aviso texto={erro} />
      {!lista ? <p className="py-6 text-center text-sm text-gray-500">Carregando…</p> : mostrados.length === 0 ? (
        <p className="py-8 text-center text-sm text-gray-500">Nenhum recibo neste mês.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="text-left text-xs text-gray-500"><tr><th className="p-2 font-normal">Data</th><th className="p-2 font-normal">Origem</th><th className="p-2 font-normal">Cliente</th><th className="p-2 text-right font-normal">Valor</th><th className="p-2 font-normal" /></tr></thead>
            <tbody>
              {mostrados.map((r) => (
                <tr key={r.chave} className={`border-t border-line ${r.cancelada ? "text-gray-400" : ""}`}>
                  <td className="p-2">{new Date(r.quando.length > 10 ? r.quando : r.quando + "T12:00:00").toLocaleDateString("pt-BR")}</td>
                  <td className="p-2 font-semibold">{r.tipo}{r.cancelada && <span className="ml-2 rounded-full bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-700">cancelada</span>}</td>
                  <td className="p-2">{r.quem}</td>
                  <td className={`p-2 text-right tabular-nums ${r.cancelada ? "line-through" : ""}`}>{brl(r.valor)}</td>
                  <td className="p-2 text-right">
                    <span className="inline-flex gap-2">
                      <a className="btn btn-line !min-h-8 !px-3 !text-xs" href={`/recibo/${r.codigo}`} target="_blank" rel="noreferrer">Abrir</a>
                      <a className="btn btn-line !min-h-8 !px-3 !text-xs" target="_blank" rel="noreferrer"
                        href={`https://wa.me/?text=${encodeURIComponent(`Seu recibo: ${window.location.origin}/recibo/${r.codigo}`)}`}>WhatsApp</a>
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
