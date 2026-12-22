"use client";

import { useCallback } from "react";
import { dados as api } from "@/lib/dados";
import { brl, formatarData, hojeISO, mesAtual } from "@/lib/datas";
import { NOME_STATUS, STATUS_ORDEM } from "@/lib/tipos";
import { Carregando, Kpi, Painel, Titulo, useCarregar } from "./ui";

export function Inicio({ irPara }: { irPara: (aba: string) => void }) {
  const carregar = useCallback(async () => {
    const [lembretes, ordens, lanc] = await Promise.all([api.lembretes(), api.ordens(), api.lancamentos(mesAtual())]);
    const hoje = hojeISO();
    const vendasHoje = lanc.filter((l) => (l.origem === "VENDA" || l.origem === "ORDEM") && l.data === hoje).reduce((s, l) => s + l.valor, 0);
    // indicadores da assistência: só o dono vê (para os outros perfis a API recusa e o bloco some)
    const assist = await api.indicadores(mesAtual()).catch(() => null);
    return { lembretes, emAndamento: ordens.filter((o) => o.status !== "ENTREGUE" && o.status !== "RECUSADO").length, vendasHoje, assist };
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
      {dados.assist && (
        <>
          <ul className="grid gap-4 sm:grid-cols-4">
            <li><Kpi rotulo="Orçamentos aprovados" valor={`${dados.assist.taxaAprovacao.toLocaleString("pt-BR")}%`} nota={`${dados.assist.aprovados} de ${dados.assist.orcamentosEnviados} enviados no mês`} tom="bg-sky" onClick={() => irPara("ordens")} /></li>
            <li><Kpi rotulo="Faturamento do mês" valor={brl(dados.assist.faturamentoOs + dados.assist.faturamentoVendas)} nota={`OS ${brl(dados.assist.faturamentoOs)} · vendas ${brl(dados.assist.faturamentoVendas)}`} onClick={() => irPara("financeiro")} /></li>
            <li><Kpi rotulo="Ticket médio" valor={brl(dados.assist.ticketMedio)} nota="por OS entregue ou venda" /></li>
            <li><Kpi rotulo="Aparelhos esquecidos" valor={String(dados.assist.esquecidos)} nota="prontos há 3 dias ou mais" tom={dados.assist.esquecidos ? "bg-amber/20" : "bg-white"} onClick={() => irPara("ordens")} /></li>
          </ul>
          <Painel titulo="OS por situação">
            <ul className="flex flex-wrap gap-2">
              {STATUS_ORDEM.map((s) => (
                <li key={s} className="rounded-full bg-black/5 px-3 py-1 text-sm">{NOME_STATUS[s]}: <b className="tabular-nums">{dados.assist!.porSituacao[s] ?? 0}</b></li>
              ))}
            </ul>
          </Painel>
          <Painel titulo="Tarefas" acao={<button className="btn btn-blue !min-h-10" onClick={() => irPara("ordens")}>Ver ordens</button>}>
            {dados.assist.tarefas.length === 0 && <p className="text-ink/70">Nenhuma OS parada. Tudo andando.</p>}
            <ul className="grid gap-2">
              {dados.assist.tarefas.slice(0, 8).map((t) => (
                <li key={t.ordemId} className="flex flex-wrap justify-between gap-2 rounded-xl bg-sky p-3 text-sm">
                  <span className="font-bold">{t.numero}</span>
                  <span>{t.texto}</span>
                </li>
              ))}
            </ul>
          </Painel>
        </>
      )}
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
