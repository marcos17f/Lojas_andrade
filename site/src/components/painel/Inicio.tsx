"use client";

import { useCallback } from "react";
import { dados as api } from "@/lib/dados";
import { brl, formatarData, hojeISO, mesAtual } from "@/lib/datas";
import { Carregando, Kpi, Painel, Titulo, useCarregar } from "./ui";

export function Inicio({ irPara }: { irPara: (aba: string) => void }) {
  const carregar = useCallback(async () => {
    const [lembretes, ordens, lanc] = await Promise.all([api.lembretes(), api.ordens(), api.lancamentos(mesAtual())]);
    const hoje = hojeISO();
    const vendasHoje = lanc.filter((l) => (l.origem === "VENDA" || l.origem === "ORDEM") && l.data === hoje).reduce((s, l) => s + l.valor, 0);
    return { lembretes, emAndamento: ordens.filter((o) => o.status !== "ENTREGUE").length, vendasHoje };
  }, []);
  const { dados, erro } = useCarregar(carregar);
  if (!dados) return <Carregando erro={erro} />;

  return (
    <div className="grid gap-4">
      <Titulo sub="Resumo da loja">Início</Titulo>
      <ul className="grid gap-4 sm:grid-cols-3">
        <li><Kpi rotulo="Garantias vencendo" valor={String(dados.lembretes.length)} nota="clientes a avisar" tom="bg-amber/20" onClick={() => irPara("lembretes")} /></li>
        <li><Kpi rotulo="Ordens em andamento" valor={String(dados.emAndamento)} nota="aparelhos na bancada" tom="bg-sky" onClick={() => irPara("ordens")} /></li>
        <li><Kpi rotulo="Vendido hoje" valor={brl(dados.vendasHoje)} nota="vendas rápidas e ordens" onClick={() => irPara("financeiro")} /></li>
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
