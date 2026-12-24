"use client";

import { BookmarkPlus, CheckCircle2, CircleDollarSign, Copy, FileText, MessageCircle, Plus, Trash2, X } from "lucide-react";
import { useCallback, useState } from "react";
import { dados as api } from "@/lib/dados";
import { brl, hojeISO } from "@/lib/datas";
import { FORMAS_PAGAMENTO, type Cliente, type ModeloProposta, type Produto, type Proposta } from "@/lib/tipos";
import { ComoUsar } from "./Ajuda";
import { Aviso, Carregando, inputCls, msgErro, useCarregar } from "./ui";
import { FORMAS } from "./VendaRapida";

const dataBr = (d: string) => new Date(`${d.slice(0, 10)}T00:00:00`).toLocaleDateString("pt-BR");
const somarDias = (n: number) => new Date(Date.now() + n * 86400000).toLocaleDateString("sv-SE");

type Situacao = "aberta" | "visualizada" | "aceitaCliente" | "vencida" | "aceita" | "recusada";
function situacao(p: Proposta): Situacao {
  if (p.situacao === "ACEITA") return "aceita";
  if (p.situacao === "RECUSADA") return "recusada";
  if (p.aceitaClienteEm) return "aceitaCliente";
  if (p.validade && p.validade < hojeISO()) return "vencida";
  return p.visualizadaEm ? "visualizada" : "aberta";
}
const SITUACAO: Record<Situacao, [string, string]> = {
  aberta: ["Aberta", "bg-sky text-brand"], visualizada: ["Cliente visualizou", "bg-violet-50 text-violet-700"],
  aceitaCliente: ["Cliente aceitou · gerar pedido", "bg-emerald-100 text-emerald-800"], vencida: ["Vencida", "bg-amber/30 text-[#5b3d00]"],
  aceita: ["Aceita · virou pedido", "bg-emerald-50 text-emerald-700"], recusada: ["Recusada", "bg-gray-100 text-gray-500"],
};

const linkProposta = (p: Proposta) => (p.codigoPublico ? `${window.location.origin}/proposta/${p.codigoPublico}` : null);

function textoWhatsApp(p: Proposta, loja: string) {
  const linhas = p.itens.map((i) => `• ${i.qtd}× ${i.nome} — ${brl(i.qtd * i.precoUnit)}`).join("\n");
  const link = linkProposta(p);
  return `Olá${p.clienteNome ? `, ${p.clienteNome.split(" ")[0]}` : ""}! Segue a proposta ${p.numero} da ${loja}:\n\n*${p.titulo}*\n${linhas}\n\n*Total: ${brl(p.total)}*`
    + (p.validade ? `\nVálida até ${dataBr(p.validade)}.` : "") + (p.observacoes ? `\n\n${p.observacoes}` : "")
    + (link ? `\n\nPara aceitar, é só abrir: ${link}` : "\n\nQualquer dúvida é só responder por aqui.");
}

type Form = { id?: number; cliente: { id: number; nome: string } | null; titulo: string; validade: string; observacoes: string; itens: { produtoId: number; qtd: number }[] };

function Editor({ inicial, produtos, modelos, fechar, salvo, modeloSalvo }: {
  inicial: Form; produtos: Produto[]; modelos: ModeloProposta[]; fechar: () => void; salvo: () => void; modeloSalvo: () => void;
}) {
  const [f, setF] = useState(inicial);
  const [nomeModelo, setNomeModelo] = useState<string | null>(null);
  const [avisoModelo, setAvisoModelo] = useState("");
  const [busca, setBusca] = useState("");
  const [achados, setAchados] = useState<Cliente[]>([]);
  const [buscaProd, setBuscaProd] = useState("");
  const [erro, setErro] = useState("");
  const [salvando, setSalvando] = useState(false);
  const prod = (id: number) => produtos.find((p) => p.id === id);
  const total = f.itens.reduce((s, i) => s + (prod(i.produtoId)?.preco ?? 0) * i.qtd, 0);
  const termo = buscaProd.trim().toLowerCase();
  const sugestoes = termo ? produtos.filter((p) => p.ativo && p.nome.toLowerCase().includes(termo)).slice(0, 8) : [];

  function adicionar(id: number) {
    setF((x) => ({ ...x, itens: x.itens.some((i) => i.produtoId === id) ? x.itens.map((i) => (i.produtoId === id ? { ...i, qtd: i.qtd + 1 } : i)) : [...x.itens, { produtoId: id, qtd: 1 }] }));
    setBuscaProd("");
  }
  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (salvando) return;
    if (!f.cliente) return setErro("Escolha o cliente.");
    if (!f.itens.length) return setErro("Adicione pelo menos um produto.");
    setErro("");
    setSalvando(true);
    try {
      await api.salvarProposta({ id: f.id, clienteId: f.cliente.id, titulo: f.titulo.trim(), validade: f.validade || null, observacoes: f.observacoes.trim() || null, itens: f.itens });
      salvo();
    } catch (x) {
      setErro(msgErro(x));
    } finally {
      setSalvando(false);
    }
  }

  function usarModelo(id: string) {
    const m = modelos.find((x) => String(x.id) === id);
    if (!m) return;
    setF({ ...f, titulo: m.titulo, observacoes: m.observacoes ?? "", validade: somarDias(m.validadeDias), itens: m.itens.filter((i) => prod(i.produtoId)).map((i) => ({ ...i })) });
  }

  async function guardarModelo() {
    if (!nomeModelo?.trim()) return;
    if (!f.titulo.trim() || !f.itens.length) return setErro("Para salvar como modelo, preencha o título e pelo menos um item.");
    const dias = f.validade ? Math.max(0, Math.round((new Date(f.validade + "T12:00:00").getTime() - Date.now()) / 86400000)) : 7;
    try {
      await api.salvarModeloProposta({ nome: nomeModelo.trim(), titulo: f.titulo.trim(), observacoes: f.observacoes.trim() || null, validadeDias: Math.min(365, dias), itens: f.itens });
      setNomeModelo(null);
      setAvisoModelo("Modelo salvo.");
      modeloSalvo();
    } catch (x) {
      setErro(msgErro(x));
    }
  }

  const rot = "grid gap-1.5 text-xs font-semibold text-gray-600";
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/30 p-4" role="dialog" aria-modal aria-label={f.id ? "Editar proposta" : "Nova proposta"}>
      <form onSubmit={salvar} className="card grid max-h-[92vh] w-full max-w-2xl gap-4 overflow-y-auto p-5">
        <div className="flex items-start justify-between gap-2">
          <h2 className="text-lg font-semibold">{f.id ? "Editar proposta" : "Nova proposta"}</h2>
          <button type="button" aria-label="Fechar" className="text-gray-400 hover:text-gray-700" onClick={fechar}><X size={18} /></button>
        </div>
        {!f.id && modelos.length > 0 && (
          <label className={rot}>Começar de um modelo
            <select className={inputCls} defaultValue="" onChange={(e) => usarModelo(e.target.value)}>
              <option value="">— em branco —</option>
              {modelos.map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}
            </select>
          </label>
        )}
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
        <div className="grid gap-3 sm:grid-cols-[1fr_180px]">
          <label className={rot}><span>Título <span className="text-red-600">*</span></span><input className={inputCls} value={f.titulo} onChange={(e) => setF({ ...f, titulo: e.target.value })} required maxLength={120} placeholder="Ex.: Kit películas para a equipe" /></label>
          <label className={rot}>Válida até<input type="date" className={inputCls} value={f.validade} onChange={(e) => setF({ ...f, validade: e.target.value })} /></label>
        </div>
        <div className="grid gap-2">
          <p className="text-xs font-semibold text-gray-600">Itens <span className="text-red-600">*</span></p>
          <input type="search" className={inputCls} value={buscaProd} onChange={(e) => setBuscaProd(e.target.value)} placeholder="Buscar produto do catálogo para adicionar" aria-label="Buscar produto" />
          {sugestoes.length > 0 && (
            <ul className="grid rounded-xl border border-line text-sm">
              {sugestoes.map((p) => <li key={p.id}><button type="button" className="flex w-full justify-between gap-2 p-2.5 text-left hover:bg-gray-50" onClick={() => adicionar(p.id)}><span>{p.nome}</span><span className="tabular-nums text-gray-500">{brl(p.preco)}</span></button></li>)}
            </ul>
          )}
          {f.itens.length > 0 && (
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-gray-500"><tr><th className="p-1.5 font-normal">Produto</th><th className="p-1.5 font-normal">Qtd</th><th className="p-1.5 text-right font-normal">Total</th><th /></tr></thead>
              <tbody>
                {f.itens.map((i, k) => (
                  <tr key={i.produtoId} className="border-t border-line">
                    <td className="p-1.5">{prod(i.produtoId)?.nome ?? `Produto #${i.produtoId}`}<span className="block text-xs text-gray-500">{brl(prod(i.produtoId)?.preco ?? 0)} cada</span></td>
                    <td className="p-1.5"><input aria-label="Quantidade" className="h-9 w-16 px-2 text-sm" inputMode="numeric" value={i.qtd}
                      onChange={(e) => { const q = Math.max(1, Number(e.target.value.replace(/\D/g, "")) || 1); setF({ ...f, itens: f.itens.map((x, j) => (j === k ? { ...x, qtd: q } : x)) }); }} /></td>
                    <td className="p-1.5 text-right tabular-nums">{brl((prod(i.produtoId)?.preco ?? 0) * i.qtd)}</td>
                    <td className="p-1.5 text-right"><button type="button" aria-label="Tirar item" className="text-gray-400 hover:text-red-700" onClick={() => setF({ ...f, itens: f.itens.filter((_, j) => j !== k) })}><Trash2 size={14} /></button></td>
                  </tr>
                ))}
              </tbody>
              <tfoot><tr className="border-t border-line font-semibold"><td className="p-1.5" colSpan={2}>Total</td><td className="p-1.5 text-right tabular-nums">{brl(total)}</td><td /></tr></tfoot>
            </table>
          )}
          <p className="text-xs text-gray-500">Preços do catálogo. Ao aceitar, o pedido usa o preço do catálogo naquele dia.</p>
        </div>
        <label className={rot}>Observações (vão na mensagem ao cliente)<textarea className={`${inputCls} min-h-20 py-3`} value={f.observacoes} onChange={(e) => setF({ ...f, observacoes: e.target.value })} maxLength={1000} /></label>
        <Aviso texto={erro} />
        <Aviso tipo="ok" texto={avisoModelo} />
        {nomeModelo !== null && (
          <div className="flex flex-wrap items-end gap-2 rounded-xl bg-gray-50 p-3">
            <label className={`${rot} flex-1`}>Nome do modelo<input className={inputCls} value={nomeModelo} maxLength={80} autoFocus onChange={(e) => setNomeModelo(e.target.value)} placeholder="Ex.: Kit proteção iPhone" /></label>
            <button type="button" className="btn btn-blue" disabled={!nomeModelo.trim()} onClick={guardarModelo}>Salvar modelo</button>
            <button type="button" className="btn btn-line" onClick={() => setNomeModelo(null)}>Cancelar</button>
          </div>
        )}
        <div className="flex flex-wrap justify-between gap-2">
          <button type="button" className="btn btn-line" onClick={() => { setNomeModelo(f.titulo); setAvisoModelo(""); }}><BookmarkPlus size={15} aria-hidden /> Salvar como modelo</button>
          <span className="flex gap-2">
            <button type="button" className="btn btn-line" onClick={fechar}>Cancelar</button>
            <button className="btn btn-blue" disabled={salvando}>{salvando ? "Salvando…" : f.id ? "Salvar" : "Criar proposta"}</button>
          </span>
        </div>
      </form>
    </div>
  );
}

/** Janela "Aceita: gerar pedido": forma de pagamento e loja; o pedido baixa o estoque e entra no financeiro. */
function Converter({ p, lojas, fechar, pronto }: { p: Proposta; lojas: { id: number; nome: string }[]; fechar: () => void; pronto: () => void }) {
  const [forma, setForma] = useState("PIX");
  const [loja, setLoja] = useState<number | undefined>(lojas[0]?.id);
  const [erro, setErro] = useState("");
  const [salvando, setSalvando] = useState(false);
  async function confirmar() {
    setErro("");
    setSalvando(true);
    try {
      await api.converterProposta(p.id, { formaPagamento: forma, unidadeId: loja ?? null });
      pronto();
    } catch (x) {
      setErro(msgErro(x));
    } finally {
      setSalvando(false);
    }
  }
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/30 p-4" role="dialog" aria-modal aria-label="Gerar pedido da proposta">
      <div className="card grid w-full max-w-sm gap-4 p-5">
        <div><h2 className="text-lg font-semibold">Gerar pedido</h2><p className="text-xs text-gray-500">{p.numero} · {p.clienteNome} · {brl(p.total)}</p></div>
        <label className="grid gap-1.5 text-xs font-semibold text-gray-600">Forma de pagamento
          <select className={inputCls} value={forma} onChange={(e) => setForma(e.target.value)}>{FORMAS_PAGAMENTO.map((f) => <option key={f} value={f}>{FORMAS[f] ?? f}</option>)}</select>
        </label>
        {lojas.length > 0 && (
          <label className="grid gap-1.5 text-xs font-semibold text-gray-600">Loja (baixa no estoque)
            <select className={inputCls} value={loja} onChange={(e) => setLoja(Number(e.target.value))}>{lojas.map((l) => <option key={l.id} value={l.id}>{l.nome}</option>)}</select>
          </label>
        )}
        <Aviso texto={erro} />
        <div className="flex justify-end gap-2">
          <button className="btn btn-line" onClick={fechar}>Cancelar</button>
          <button className="btn btn-blue" disabled={salvando} onClick={confirmar}>{salvando ? "Gerando…" : "Gerar pedido"}</button>
        </div>
      </div>
    </div>
  );
}

/** Propostas: orçamento de venda para o cliente (itens do catálogo, validade, envio pelo WhatsApp); aceita, vira pedido de venda. */
export function Propostas() {
  const carregar = useCallback(async () => {
    const [lista, produtos, unidades, loja, modelos] = await Promise.all([api.propostas(), api.produtos(), api.unidades().catch(() => []), api.loja().catch(() => null),
      api.modelosProposta().catch(() => [] as ModeloProposta[])]);
    return { lista, produtos, modelos, lojas: unidades.flatMap((u) => (u.id != null && u.ativa ? [{ id: u.id, nome: u.nome }] : [])), nomeLoja: loja?.nome ?? "loja" };
  }, []);
  const { dados, erro, recarregar } = useCarregar(carregar);
  const [editor, setEditor] = useState<Form | null>(null);
  const [converter, setConverter] = useState<Proposta | null>(null);
  const [busca, setBusca] = useState("");
  const [filtro, setFiltro] = useState<"" | Situacao>("");
  const [verModelos, setVerModelos] = useState(false);
  const [falha, setFalha] = useState("");
  const [ok, setOk] = useState("");

  if (!dados) return <Carregando erro={erro} />;
  const nova = () => setEditor({ cliente: null, titulo: "", validade: somarDias(7), observacoes: "", itens: [] });
  const editar = (p: Proposta) => setEditor({ id: p.id, cliente: { id: p.clienteId, nome: p.clienteNome ?? `Cliente #${p.clienteId}` }, titulo: p.titulo, validade: p.validade ?? "",
    observacoes: p.observacoes ?? "", itens: p.itens.map((i) => ({ produtoId: i.produtoId, qtd: i.qtd })) });
  async function acao(f: () => Promise<unknown>, msg = "") {
    setFalha("");
    setOk("");
    try {
      await f();
      setOk(msg);
      recarregar();
    } catch (x) {
      setFalha(msgErro(x));
    }
  }

  const termo = busca.trim().toLowerCase();
  const lista = dados.lista.filter((p) => !filtro || situacao(p) === filtro)
    .filter((p) => !termo || p.titulo.toLowerCase().includes(termo) || (p.clienteNome ?? "").toLowerCase().includes(termo) || p.numero.toLowerCase().includes(termo));
  const abertas = dados.lista.filter((p) => ["aberta", "visualizada", "aceitaCliente"].includes(situacao(p)));
  const aceitas = dados.lista.filter((p) => p.situacao === "ACEITA");
  const cartoes = [
    { id: "aberta" as const, nome: "Abertas", v: String(dados.lista.filter((p) => situacao(p) === "aberta").length), Icone: FileText, cor: "bg-sky text-brand" },
    { id: "aceitaCliente" as const, nome: "Cliente aceitou", v: String(dados.lista.filter((p) => situacao(p) === "aceitaCliente").length), Icone: CheckCircle2, cor: "bg-emerald-100 text-emerald-800" },
    { id: "aceita" as const, nome: "Aceitas", v: String(aceitas.length), Icone: CheckCircle2, cor: "bg-emerald-50 text-emerald-700" },
  ];

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span aria-hidden className="grid size-11 place-items-center rounded-xl bg-sky text-brand"><FileText size={20} /></span>
          <div>
            <h1 className="text-3xl font-semibold leading-tight">Propostas</h1>
            <p className="text-sm text-gray-500">Orçamentos de venda para o cliente. Mande pelo WhatsApp; aceita, vira pedido de venda.</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <ComoUsar aba="propostas" acao={nova} />
          <button className="btn btn-line" aria-pressed={verModelos} onClick={() => setVerModelos(!verModelos)}><Copy size={15} aria-hidden /> Modelos ({dados.modelos.length})</button>
          <button className="btn btn-blue" onClick={nova}><Plus size={16} aria-hidden /> Nova proposta</button>
        </div>
      </div>
      {verModelos && (
        <section className="card grid gap-2 p-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-semibold">Modelos de proposta</h2>
            <p className="text-xs text-gray-500">Crie no editor da proposta, em &ldquo;Salvar como modelo&rdquo;.</p>
          </div>
          {dados.modelos.length === 0 ? <p className="py-4 text-center text-sm text-gray-500">Nenhum modelo ainda.</p> : (
            <ul className="grid gap-2">
              {dados.modelos.map((m) => (
                <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line p-3 text-sm">
                  <span><b>{m.nome}</b><span className="block text-xs text-gray-500">{m.titulo} · {m.itens.length} item(ns) · válida por {m.validadeDias} dia(s)</span></span>
                  <span className="flex gap-2">
                    <button className="btn btn-line !min-h-8 !px-3 !text-xs" onClick={() => setEditor({ cliente: null, titulo: m.titulo, validade: somarDias(m.validadeDias), observacoes: m.observacoes ?? "", itens: m.itens.map((i) => ({ ...i })) })}>Usar</button>
                    <button className="btn btn-line !min-h-8 !px-3 !text-xs !text-red-700" onClick={() => acao(() => api.excluirModeloProposta(m.id), "Modelo excluído.")}>Excluir</button>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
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
          <span className="grid"><span className="text-xs text-gray-500">Em aberto</span><span className="text-xl font-bold tabular-nums">{brl(abertas.reduce((s, p) => s + p.total, 0))}</span></span>
        </li>
      </ul>
      <div className="card flex flex-wrap items-center gap-2 p-3">
        <input type="search" aria-label="Buscar propostas" placeholder="Buscar nº, título ou cliente" className="h-10 w-64 px-3 text-sm" value={busca} onChange={(e) => setBusca(e.target.value)} />
        <select aria-label="Situação" className="h-10 text-sm" value={filtro} onChange={(e) => setFiltro(e.target.value as typeof filtro)}>
          <option value="">Todas as situações</option>{(Object.keys(SITUACAO) as Situacao[]).map((s) => <option key={s} value={s}>{SITUACAO[s][0]}</option>)}
        </select>
      </div>
      <Aviso texto={falha} />
      <Aviso tipo="ok" texto={ok} />
      <section className="card grid gap-3 p-4">
        <div className="flex items-center justify-between gap-2"><h2 className="font-semibold">Lista de propostas</h2><span className="text-sm text-gray-500">{lista.length} proposta{lista.length === 1 ? "" : "s"}</span></div>
        {lista.length === 0 ? (
          <div className="grid justify-items-center gap-2 py-10 text-center">
            <p className="font-semibold">Nenhuma proposta por aqui</p>
            <p className="text-sm text-gray-500">Monte um orçamento com produtos do catálogo e mande para o cliente pelo WhatsApp.</p>
            <button className="btn btn-blue" onClick={nova}><Plus size={16} aria-hidden /> Nova proposta</button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-sm">
              <thead className="text-left text-xs text-gray-500"><tr><th className="p-2 font-normal">Proposta</th><th className="p-2 font-normal">Cliente</th><th className="p-2 font-normal">Validade</th><th className="p-2 font-normal">Situação</th><th className="p-2 text-right font-normal">Total</th><th className="p-2" /></tr></thead>
              <tbody>
                {lista.map((p) => {
                  const s = situacao(p);
                  const [nome, cor] = SITUACAO[s];
                  const aberta = p.situacao === "ABERTA";
                  return (
                    <tr key={p.id} className={`border-t border-line ${aberta ? "cursor-pointer hover:bg-gray-50" : ""}`} onClick={() => aberta && editar(p)}>
                      <td className="p-2"><b>{p.titulo}</b><span className="block text-xs text-gray-500">{p.numero} · {p.itens.length} item(ns)</span></td>
                      <td className="p-2">{p.clienteNome ?? "—"}</td>
                      <td className="p-2 text-gray-600">{p.validade ? dataBr(p.validade) : "—"}</td>
                      <td className="p-2"><span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${cor}`}>{nome}</span>{p.vendaId && <span className="block text-xs text-gray-500">Pedido #{p.vendaId}</span>}</td>
                      <td className="p-2 text-right font-semibold tabular-nums">{brl(p.total)}</td>
                      <td className="p-2" onClick={(e) => e.stopPropagation()}>
                        {aberta && (
                          <div className="flex justify-end gap-1">
                            {p.clienteWhatsapp && (
                              <a className="btn btn-line !min-h-8 !px-2 !text-xs" target="_blank" rel="noreferrer" title="Enviar pelo WhatsApp"
                                href={`https://wa.me/${p.clienteWhatsapp.startsWith("55") ? p.clienteWhatsapp : `55${p.clienteWhatsapp}`}?text=${encodeURIComponent(textoWhatsApp(p, dados.nomeLoja))}`}>
                                <MessageCircle size={13} className="text-emerald-600" aria-hidden /> Enviar
                              </a>
                            )}
                            {linkProposta(p) && (
                              <button className="btn btn-line !min-h-8 !px-2 !text-xs" title="Copiar o link do cliente"
                                onClick={() => { navigator.clipboard?.writeText(linkProposta(p)!).then(() => setOk(`Link da ${p.numero} copiado.`)).catch(() => setFalha("Não deu para copiar o link.")); }}>Copiar link</button>
                            )}
                            <button className="btn btn-blue !min-h-8 !px-2 !text-xs" onClick={() => setConverter(p)}><CheckCircle2 size={13} aria-hidden /> Aceita: gerar pedido</button>
                            <button className="btn btn-line !min-h-8 !px-2 !text-xs" onClick={() => acao(() => api.recusarProposta(p.id), `${p.numero} marcada como recusada.`)}>Recusada</button>
                            <button aria-label={`Excluir ${p.numero}`} className="rounded p-1 text-gray-400 hover:bg-red-50 hover:text-red-700" onClick={() => acao(() => api.excluirProposta(p.id))}><Trash2 size={15} /></button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
      {editor && <Editor key={editor.id ?? "nova"} inicial={editor} produtos={dados.produtos} modelos={dados.modelos} modeloSalvo={recarregar} fechar={() => setEditor(null)} salvo={() => { setEditor(null); recarregar(); }} />}
      {converter && <Converter p={converter} lojas={dados.lojas} fechar={() => setConverter(null)} pronto={() => { setOk(`${converter.numero} aceita: o pedido foi gerado em Pedidos de venda.`); setConverter(null); recarregar(); }} />}
    </div>
  );
}
