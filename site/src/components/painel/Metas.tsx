"use client";

import { Pencil, Target, Trash2, X } from "lucide-react";
import { useCallback, useState } from "react";
import { dados as api } from "@/lib/dados";
import { brl, mesAtual } from "@/lib/datas";
import type { IndicadorMeta, Meta } from "@/lib/tipos";
import { ComoUsar } from "./Ajuda";
import { Aviso, Carregando, inputCls, msgErro, useCarregar } from "./ui";

const INDICADORES: Record<IndicadorMeta, { nome: string; sub: string; formato: (v: number) => string; unidade: string }> = {
  FATURAMENTO: { nome: "Faturamento total", sub: "Tudo o que entrou no Financeiro (pago)", formato: brl, unidade: "R$" },
  VENDAS_VALOR: { nome: "Vendas no balcão", sub: "Valor dos pedidos de venda", formato: brl, unidade: "R$" },
  VENDAS_QTD: { nome: "Número de vendas", sub: "Quantidade de pedidos de venda", formato: (v) => String(Math.round(v)), unidade: "pedidos" },
  OS_FATURAMENTO: { nome: "Faturamento da assistência", sub: "Ordens de serviço entregues", formato: brl, unidade: "R$" },
  APROVACAO: { nome: "Aprovação de orçamentos", sub: "Orçamentos aprovados ÷ enviados", formato: (v) => `${Math.round(v)}%`, unidade: "%" },
};
const ORDEM = Object.keys(INDICADORES) as IndicadorMeta[];
const ultimoDia = (mes: string) => new Date(Number(mes.slice(0, 4)), Number(mes.slice(5)), 0).getDate();

/** Metas: o alvo do mês por indicador e quanto já foi feito, com o ritmo esperado até o fim do mês. Só o dono. */
export function Metas() {
  const [mes, setMes] = useState(mesAtual());
  const carregar = useCallback(async () => {
    const [metas, resumo, vendas, ind] = await Promise.all([
      api.metas(mes), api.resumo(mes), api.vendas(`${mes}-01`, `${mes}-${ultimoDia(mes)}`), api.indicadores(mes),
    ]);
    const atual: Record<IndicadorMeta, number> = {
      FATURAMENTO: resumo.entradas,
      VENDAS_VALOR: vendas.reduce((s, v) => s + v.total, 0),
      VENDAS_QTD: vendas.length,
      OS_FATURAMENTO: ind.faturamentoOs,
      APROVACAO: ind.taxaAprovacao,
    };
    return { metas, atual };
  }, [mes]);
  const { dados, erro, recarregar } = useCarregar(carregar);
  const [editor, setEditor] = useState<{ indicador: IndicadorMeta; alvo: string } | null>(null);
  const [falha, setFalha] = useState("");
  const [salvando, setSalvando] = useState(false);

  const hoje = new Date();
  const mesCorrente = mesAtual() === mes;
  // fração do mês já passada: mede se o resultado está no ritmo da meta
  const decorrido = mes < mesAtual() ? 1 : mesCorrente ? hoje.getDate() / ultimoDia(mes) : 0;

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (!editor || salvando) return;
    const alvo = Number(editor.alvo.replace(/\./g, "").replace(",", "."));
    if (!(alvo > 0)) return setFalha("Informe um alvo maior que zero.");
    setFalha("");
    setSalvando(true);
    try {
      await api.definirMeta({ mes, indicador: editor.indicador, alvo });
      setEditor(null);
      recarregar();
    } catch (x) {
      setFalha(msgErro(x));
    } finally {
      setSalvando(false);
    }
  }
  async function excluir(m: Meta) {
    setFalha("");
    try {
      await api.excluirMeta(m.id);
      recarregar();
    } catch (x) {
      setFalha(msgErro(x));
    }
  }

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span aria-hidden className="grid size-11 place-items-center rounded-xl bg-sky text-brand"><Target size={20} /></span>
          <div>
            <h1 className="text-3xl font-semibold leading-tight">Metas</h1>
            <p className="text-sm text-gray-500">O alvo do mês e quanto a loja já fez, com os números reais de vendas, OS e financeiro.</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input type="month" aria-label="Mês" value={mes} onChange={(e) => e.target.value && setMes(e.target.value)} className="h-10 px-3 text-sm" />
          <ComoUsar aba="metas" />
        </div>
      </div>
      <Aviso texto={falha} />
      {!dados ? <Carregando erro={erro} /> : (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {ORDEM.map((ind) => {
            const cfg = INDICADORES[ind];
            const meta = dados.metas.find((m) => m.indicador === ind);
            const feito = dados.atual[ind];
            const pct = meta ? Math.min(100, (feito / meta.alvo) * 100) : 0;
            const ritmoOk = !meta || ind === "APROVACAO" || decorrido === 0 || feito >= meta.alvo * decorrido;
            return (
              <li key={ind} className="card grid content-start gap-3 p-5">
                <div className="flex items-start justify-between gap-2">
                  <div><h2 className="font-semibold">{cfg.nome}</h2><p className="text-xs text-gray-500">{cfg.sub}</p></div>
                  <div className="flex gap-1">
                    <button aria-label={`Definir meta: ${cfg.nome}`} className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700" onClick={() => setEditor({ indicador: ind, alvo: meta ? String(meta.alvo).replace(".", ",") : "" })}><Pencil size={15} /></button>
                    {meta && <button aria-label={`Tirar meta: ${cfg.nome}`} className="rounded p-1 text-gray-400 hover:bg-red-50 hover:text-red-700" onClick={() => excluir(meta)}><Trash2 size={15} /></button>}
                  </div>
                </div>
                <p className="text-2xl font-bold tabular-nums">{cfg.formato(feito)}</p>
                {meta ? (
                  <>
                    <div className="h-2.5 rounded-full bg-gray-100" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} aria-label={`${cfg.nome}: ${Math.round(pct)}% da meta`}>
                      <div className={`h-full rounded-full ${pct >= 100 ? "bg-emerald-500" : ritmoOk ? "bg-blue-600" : "bg-amber-500"}`} style={{ width: `${pct}%` }} />
                    </div>
                    <p className="flex justify-between text-xs text-gray-500">
                      <span>{Math.round(pct)}% de {cfg.formato(meta.alvo)}</span>
                      <span className={pct >= 100 ? "font-semibold text-emerald-700" : ritmoOk ? "" : "font-semibold text-amber-700"}>
                        {pct >= 100 ? "Meta batida" : ind === "APROVACAO" || !mesCorrente ? "" : ritmoOk ? "No ritmo" : `Faltam ${cfg.formato(meta.alvo - feito)}`}
                      </span>
                    </p>
                  </>
                ) : (
                  <button className="btn btn-line !min-h-9 justify-self-start !text-sm" onClick={() => setEditor({ indicador: ind, alvo: "" })}>Definir meta</button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {editor && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/30 p-4" role="dialog" aria-modal aria-label="Definir meta">
          <form onSubmit={salvar} className="card grid w-full max-w-sm gap-4 p-5">
            <div className="flex items-start justify-between gap-2">
              <div><h2 className="text-lg font-semibold">{INDICADORES[editor.indicador].nome}</h2><p className="text-xs text-gray-500">Meta de {mes.slice(5)}/{mes.slice(0, 4)}</p></div>
              <button type="button" aria-label="Fechar" className="text-gray-400 hover:text-gray-700" onClick={() => setEditor(null)}><X size={18} /></button>
            </div>
            <label className="grid gap-1.5 text-xs font-semibold text-gray-600">Alvo ({INDICADORES[editor.indicador].unidade})
              <input className={inputCls} inputMode="decimal" value={editor.alvo} onChange={(e) => setEditor({ ...editor, alvo: e.target.value })} required autoFocus />
            </label>
            <div className="flex justify-end gap-2">
              <button type="button" className="btn btn-line" onClick={() => setEditor(null)}>Cancelar</button>
              <button className="btn btn-blue" disabled={salvando}>{salvando ? "Salvando…" : "Salvar meta"}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
