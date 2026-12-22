"use client";

import { CircleDollarSign, Package, Plus, Receipt, RefreshCw, ShoppingCart, TrendingUp } from "lucide-react";
import { Fragment, useCallback, useEffect, useState } from "react";
import { dados as api } from "@/lib/dados";
import { brl } from "@/lib/datas";
import type { VendaResumo } from "@/lib/tipos";
import { ComoUsar } from "./Ajuda";
import { Carregando, useCarregar } from "./ui";
import { FORMAS, VendaRapida } from "./VendaRapida";

const POR_PAGINA = 20;
const dia = (d: Date) => d.toISOString().slice(0, 10);

/** Pedidos de venda: as vendas do balcão no período (indicadores, filtros, lista com recibo) e o "Novo pedido" (venda rápida). */
export function Pedidos() {
  const [de, setDe] = useState(() => dia(new Date(Date.now() - 30 * 86400000)));
  const [ate, setAte] = useState(() => dia(new Date()));
  const carregar = useCallback(() => api.vendas(de, ate), [de, ate]);
  const { dados: vendas, erro, recarregar } = useCarregar(carregar);
  const [novo, setNovo] = useState(false);
  const [busca, setBusca] = useState("");
  const [forma, setForma] = useState("");
  const [aberta, setAberta] = useState<number | null>(null);
  const [pagina, setPagina] = useState(1);

  useEffect(() => {
    setPagina(1);
  }, [busca, forma, de, ate]);

  if (novo) {
    return (
      <div className="grid gap-4">
        <nav className="flex items-center justify-between gap-2 text-sm text-gray-500">
          <span><button className="font-semibold text-brand" onClick={() => { setNovo(false); recarregar(); }}>Pedidos de venda</button> › Novo pedido</span>
          <button className="btn btn-line !min-h-9" onClick={() => { setNovo(false); recarregar(); }}>Voltar para a lista</button>
        </nav>
        <VendaRapida />
      </div>
    );
  }
  if (!vendas) return <Carregando erro={erro} />;

  const termo = busca.trim().toLowerCase();
  const filtradas = vendas
    .filter((v) => !forma || v.formaPagamento === forma)
    .filter((v) => !termo || String(v.id) === termo.replace("#", "") || (v.clienteNome ?? "").toLowerCase().includes(termo) || v.itens.some((i) => i.nome.toLowerCase().includes(termo)));
  const paginas = Math.max(1, Math.ceil(filtradas.length / POR_PAGINA));
  const pag = filtradas.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA);
  const valor = filtradas.reduce((s, v) => s + v.total, 0);
  const pecas = filtradas.reduce((s, v) => s + v.itens.reduce((a, i) => a + i.qtd, 0), 0);
  const formas = [...new Set(vendas.map((v) => v.formaPagamento))];
  const nomeForma = (f: string) => FORMAS[f] ?? f;
  const resumoItens = (v: VendaResumo) => v.itens.map((i) => `${i.qtd}× ${i.nome}`).join(", ");

  function exportar() {
    const linhas = [["Nº", "Data", "Cliente", "Itens", "Pagamento", "Total"],
      ...filtradas.map((v) => [v.id, new Date(v.criadaEm).toLocaleString("pt-BR"), v.clienteNome ?? "Consumidor", resumoItens(v), nomeForma(v.formaPagamento), v.total.toFixed(2).replace(".", ",")])];
    const csv = linhas.map((x) => x.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(";")).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([`﻿${csv}`], { type: "text/csv;charset=utf-8" }));
    a.download = `pedidos-${de}-a-${ate}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  const cartoes = [
    { nome: "Pedidos no período", n: String(filtradas.length), Icone: Receipt, cor: "bg-sky text-brand" },
    { nome: "Itens vendidos", n: String(pecas), Icone: Package, cor: "bg-emerald-50 text-emerald-700" },
    { nome: "Ticket médio", n: brl(filtradas.length ? valor / filtradas.length : 0), Icone: TrendingUp, cor: "bg-amber/30 text-[#5b3d00]" },
    { nome: "Valor vendido", n: brl(valor), Icone: CircleDollarSign, cor: "bg-violet-50 text-violet-700" },
  ];

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span aria-hidden className="grid size-11 place-items-center rounded-xl bg-sky text-brand"><ShoppingCart size={20} /></span>
          <div>
            <h1 className="text-3xl font-semibold leading-tight">Pedidos de venda</h1>
            <p className="text-sm text-gray-500">Registre as vendas do balcão, acompanhe o período e imprima ou envie o recibo.</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="btn btn-line" onClick={recarregar}><RefreshCw size={15} aria-hidden /> Atualizar</button>
          <ComoUsar aba="venda" acao={() => setNovo(true)} />
          <button className="btn btn-line" onClick={exportar}>⇩ Exportar</button>
          <button className="btn btn-blue" onClick={() => setNovo(true)}><Plus size={16} aria-hidden /> Novo pedido</button>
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

      <div className="card flex flex-wrap items-center gap-2 p-3">
        <input type="search" aria-label="Buscar pedidos" placeholder="Buscar nº, cliente ou item" className="h-10 w-64 px-3 text-sm" value={busca} onChange={(e) => setBusca(e.target.value)} />
        <select aria-label="Forma de pagamento" className="h-10 text-sm" value={forma} onChange={(e) => setForma(e.target.value)}>
          <option value="">Todas as formas</option>
          {formas.map((f) => <option key={f} value={f}>{nomeForma(f)}</option>)}
        </select>
        <label className="flex items-center gap-1 text-xs text-gray-500">De <input type="date" aria-label="Pedidos desde" className="h-10 px-2 text-sm" value={de} max={ate} onChange={(e) => e.target.value && setDe(e.target.value)} /></label>
        <label className="flex items-center gap-1 text-xs text-gray-500">até <input type="date" aria-label="Pedidos até" className="h-10 px-2 text-sm" value={ate} min={de} onChange={(e) => e.target.value && setAte(e.target.value)} /></label>
      </div>

      <section className="card grid gap-3 p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-semibold">Pedidos</h2>
          <span className="text-sm text-gray-500">{filtradas.length} pedido{filtradas.length === 1 ? "" : "s"}</span>
        </div>
        {filtradas.length === 0 ? (
          <div className="grid justify-items-center gap-2 py-10 text-center">
            <p className="font-semibold">Nenhum pedido no período</p>
            <p className="text-sm text-gray-500">Registre uma venda ou mude as datas do filtro.</p>
            <button className="btn btn-blue" onClick={() => setNovo(true)}><Plus size={16} aria-hidden /> Novo pedido</button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead className="text-left text-xs text-gray-500">
                <tr><th className="p-2 font-normal">Nº</th><th className="p-2 font-normal">Data</th><th className="p-2 font-normal">Cliente</th><th className="p-2 font-normal">Itens</th><th className="p-2 font-normal">Pagamento</th><th className="p-2 font-normal">Situação</th><th className="p-2 text-right font-normal">Total</th></tr>
              </thead>
              <tbody>
                {pag.map((v) => (
                  <Fragment key={v.id}>
                    <tr className="cursor-pointer border-t border-line hover:bg-gray-50" onClick={() => setAberta(aberta === v.id ? null : v.id)} aria-expanded={aberta === v.id}>
                      <td className="p-2 font-semibold">#{v.id}</td>
                      <td className="p-2 text-gray-600">{new Date(v.criadaEm).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}</td>
                      <td className="p-2">{v.clienteNome ?? <span className="text-gray-500">Consumidor</span>}</td>
                      <td className="max-w-[260px] truncate p-2 text-gray-600" title={resumoItens(v)}>{resumoItens(v)}</td>
                      <td className="p-2 text-gray-600">{nomeForma(v.formaPagamento)}</td>
                      <td className="p-2"><span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">Atendido</span></td>
                      <td className="p-2 text-right font-semibold tabular-nums">{brl(v.total)}</td>
                    </tr>
                    {aberta === v.id && (
                      <tr className="bg-gray-50">
                        <td colSpan={7} className="p-3">
                          <ul className="grid gap-1">
                            {v.itens.map((i, k) => <li key={k} className="flex justify-between gap-3"><span>{i.qtd}× {i.nome}</span><span className="tabular-nums">{brl(i.qtd * i.precoUnit)}</span></li>)}
                          </ul>
                          {v.codigoRecibo && (
                            <div className="mt-3 flex flex-wrap gap-2">
                              <a className="btn btn-line !min-h-9" href={`/recibo/${v.codigoRecibo}`} target="_blank" rel="noreferrer">Recibo (imprimir)</a>
                              <a className="btn btn-line !min-h-9" target="_blank" rel="noreferrer"
                                href={`https://wa.me/?text=${encodeURIComponent(`Seu recibo: ${window.location.origin}/recibo/${v.codigoRecibo}`)}`}>Enviar recibo no WhatsApp</a>
                            </div>
                          )}
                        </td>
                      </tr>
                    )}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="flex items-center justify-end gap-2 text-sm">
          <button className="btn btn-line !min-h-9" disabled={pagina <= 1} onClick={() => setPagina(pagina - 1)}>Anterior</button>
          <span className="tabular-nums text-gray-500">{pagina} / {paginas}</span>
          <button className="btn btn-line !min-h-9" disabled={pagina >= paginas} onClick={() => setPagina(pagina + 1)}>Próxima</button>
        </div>
      </section>
    </div>
  );
}
