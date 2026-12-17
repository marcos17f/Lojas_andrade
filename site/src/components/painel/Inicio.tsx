"use client";

import { useCallback } from "react";
import { dados as api } from "@/lib/dados";
import { brl, formatarData, hojeISO, mesAtual } from "@/lib/datas";
import { Carregando, Painel, useCarregar } from "./ui";

export function Inicio({ irPara }: { irPara: (aba: string) => void }) {
  const carregar = useCallback(async () => {
    const [lembretes, ordens, lanc] = await Promise.all([api.lembretes(), api.ordens(), api.lancamentos(mesAtual())]);
    const hoje = hojeISO();
    const vendasHoje = lanc.filter((l) => l.origem === "VENDA" && l.data === hoje).reduce((s, l) => s + l.valor, 0);
    return { lembretes, emAndamento: ordens.filter((o) => o.status !== "ENTREGUE").length, vendasHoje };
  }, []);
  const { dados, erro } = useCarregar(carregar);
  if (!dados) return <Carregando erro={erro} />;

  const cartoes = [
    { rotulo: "Garantias vencendo", valor: String(dados.lembretes.length), aba: "lembretes" },
    { rotulo: "Ordens em andamento", valor: String(dados.emAndamento), aba: "ordens" },
    { rotulo: "Vendido hoje", valor: brl(dados.vendasHoje), aba: "financeiro" },
  ];

  return (
    <div className="grid gap-4">
      <ul className="grid gap-4 sm:grid-cols-3">
        {cartoes.map((c) => (
          <li key={c.rotulo}>
            <button onClick={() => irPara(c.aba)} className="card w-full p-5 text-left">
              <p className="text-sm font-bold text-ink/60">{c.rotulo}</p>
              <p className="mt-2 font-display text-3xl font-extrabold tabular-nums">{c.valor}</p>
            </button>
          </li>
        ))}
      </ul>
      <Painel titulo="Avisar hoje" acao={<button className="btn btn-blue !min-h-10" onClick={() => irPara("lembretes")}>Ver lembretes</button>}>
        {dados.lembretes.length === 0 && <p className="text-ink/70">Nenhuma garantia perto de vencer. Tudo em dia.</p>}
        <ul className="grid gap-2">
          {dados.lembretes.slice(0, 5).map((l) => (
            <li key={l.garantiaId} className="flex flex-wrap justify-between gap-2 rounded-xl bg-sky p-3 text-sm">
              <span className="font-bold">{l.clienteNome}</span>
              <span>
                {l.descricao} · vence {formatarData(l.fim)}
              </span>
            </li>
          ))}
        </ul>
      </Painel>
    </div>
  );
}
