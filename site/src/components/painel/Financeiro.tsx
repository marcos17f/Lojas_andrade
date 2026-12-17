"use client";

import { useCallback, useState } from "react";
import { dados as api } from "@/lib/dados";
import { brl, formatarData, hojeISO, mesAtual } from "@/lib/datas";
import { Aviso, Campo, Carregando, Painel, inputCls, msgErro, useCarregar } from "./ui";

export function Financeiro() {
  const [mes, setMes] = useState(mesAtual());
  const carregar = useCallback(async () => {
    const [resumo, lancamentos] = await Promise.all([api.resumo(mes), api.lancamentos(mes)]);
    return { resumo, lancamentos };
  }, [mes]);
  const { dados, erro, recarregar } = useCarregar(carregar);
  const [tipo, setTipo] = useState<"ENTRADA" | "SAIDA">("SAIDA");
  const [descricao, setDescricao] = useState("");
  const [valor, setValor] = useState("");
  const [msg, setMsg] = useState("");

  async function lancar(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    try {
      await api.lancar({ tipo, descricao, valor: Number(valor.replace(",", ".")), data: hojeISO() });
      setDescricao("");
      setValor("");
      recarregar();
    } catch (x) {
      setMsg(msgErro(x));
    }
  }

  return (
    <div className="grid gap-4">
      <Painel
        titulo="Resumo do mês"
        acao={<input type="month" aria-label="Mês" value={mes} onChange={(e) => e.target.value && setMes(e.target.value)} className="min-h-11 rounded-xl border border-line bg-white px-3" />}
      >
        {!dados ? (
          <Carregando erro={erro} />
        ) : (
          <ul className="grid gap-3 sm:grid-cols-3">
            {[
              ["Entradas", dados.resumo.entradas],
              ["Saídas", dados.resumo.saidas],
              ["Saldo", dados.resumo.saldo],
            ].map(([r, v]) => (
              <li key={r as string} className="rounded-xl bg-sky p-4">
                <p className="text-sm font-bold text-ink/60">{r}</p>
                <p className="mt-1 font-display text-2xl font-extrabold tabular-nums">{brl(v as number)}</p>
              </li>
            ))}
          </ul>
        )}
      </Painel>
      <Painel titulo="Novo lançamento">
        <form onSubmit={lancar} className="grid gap-3 sm:grid-cols-3">
          <Campo rotulo="Tipo">
            <select className={inputCls} value={tipo} onChange={(e) => setTipo(e.target.value as "ENTRADA" | "SAIDA")}>
              <option value="SAIDA">Saída (despesa)</option>
              <option value="ENTRADA">Entrada</option>
            </select>
          </Campo>
          <Campo rotulo="Descrição">
            <input className={inputCls} value={descricao} onChange={(e) => setDescricao(e.target.value)} required />
          </Campo>
          <Campo rotulo="Valor (R$)">
            <input className={inputCls} inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} required />
          </Campo>
          <div className="sm:col-span-3">
            <Aviso texto={msg} />
          </div>
          <button className="btn btn-blue sm:col-span-3">Lançar</button>
        </form>
        <p className="text-sm text-ink/60">Vendas e ordens entregues entram sozinhas como entrada.</p>
      </Painel>
      <Painel titulo="Lançamentos">
        <ul className="grid gap-2">
          {dados?.lancamentos.map((l) => (
            <li key={l.id} className="flex items-center justify-between gap-3 rounded-xl border border-line p-3 text-sm">
              <span className="min-w-0 [overflow-wrap:anywhere]">
                {formatarData(l.data)} · {l.descricao}
              </span>
              <span className={`shrink-0 font-bold tabular-nums ${l.tipo === "ENTRADA" ? "text-emerald-800" : "text-red-800"}`}>
                {l.tipo === "ENTRADA" ? "+" : "−"} {brl(l.valor)}
              </span>
            </li>
          ))}
        </ul>
        {dados?.lancamentos.length === 0 && <p className="text-ink/70">Nada lançado neste mês.</p>}
      </Painel>
    </div>
  );
}
