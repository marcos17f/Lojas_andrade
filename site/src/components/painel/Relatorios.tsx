"use client";

import { ArrowLeftRight, Bot, ChartColumn, CircleX, Filter, Landmark, ListChecks, ShoppingCart, Store, UserPlus, Users, Wrench } from "lucide-react";
import { useCallback, useState } from "react";
import { dados as api } from "@/lib/dados";
import { brl, mesAtual } from "@/lib/datas";
import { NOME_STATUS, STATUS_ORDEM } from "@/lib/tipos";
import { ComoUsar } from "./Ajuda";
import { Carregando, useCarregar } from "./ui";
import { FORMAS } from "./VendaRapida";

const NOME_MES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
function mesesAte(mes: string, n: number): string[] {
  const [a, m] = mes.split("-").map(Number);
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(a, m - 1 - (n - 1 - i), 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  });
}
const rotuloMes = (m: string) => `${NOME_MES[Number(m.slice(5)) - 1]}/${m.slice(2, 4)}`;
const ultimoDia = (mes: string) => new Date(Number(mes.slice(0, 4)), Number(mes.slice(5)), 0).getDate();

/** Barras horizontais simples: rótulo, barra proporcional ao maior valor e o valor formatado. */
function Barras({ itens, formato = (v: number) => String(v), cor = "bg-blue-600" }: { itens: { rotulo: string; valor: number }[]; formato?: (v: number) => string; cor?: string }) {
  const max = Math.max(1, ...itens.map((i) => i.valor));
  if (!itens.length) return <p className="py-6 text-center text-sm text-gray-500">Sem dados no período.</p>;
  return (
    <ul className="grid gap-2">
      {itens.map((i) => (
        <li key={i.rotulo} className="grid grid-cols-[minmax(0,140px)_1fr_auto] items-center gap-3 text-sm">
          <span className="truncate text-gray-600" title={i.rotulo}>{i.rotulo}</span>
          <span className="h-2.5 rounded-full bg-gray-100"><span className={`block h-full rounded-full ${cor}`} style={{ width: `${(i.valor / max) * 100}%` }} /></span>
          <span className="text-right font-semibold tabular-nums">{formato(i.valor)}</span>
        </li>
      ))}
    </ul>
  );
}

const doMes = (iso: string | null | undefined, mes: string) => !!iso && iso.slice(0, 7) === mes;
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);
function contar<T>(lista: T[], chave: (x: T) => string, valor: (x: T) => number = () => 1) {
  const m = new Map<string, number>();
  lista.forEach((x) => m.set(chave(x), (m.get(chave(x)) ?? 0) + valor(x)));
  return [...m].sort((a, b) => b[1] - a[1]).map(([rotulo, v]) => ({ rotulo, valor: v }));
}

/** Baixa um CSV (Excel abre com acento por causa do BOM). */
export function baixarCsv(nome: string, linhas: (string | number)[][]) {
  const csv = linhas.map((l) => l.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(";")).join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([`\ufeff${csv}`], { type: "text/csv;charset=utf-8" }));
  a.download = nome;
  a.click();
  URL.revokeObjectURL(a.href);
}

function Cartao({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return <section className="card grid content-start gap-3 p-5"><h2 className="font-semibold">{titulo}</h2>{children}</section>;
}
function Numero({ rotulo, valor, nota }: { rotulo: string; valor: string; nota?: string }) {
  return (
    <li className="card grid gap-0.5 p-4">
      <span className="text-xs text-gray-500">{rotulo}</span>
      <span className="text-xl font-bold tabular-nums">{valor}</span>
      {nota && <span className="text-xs text-gray-500">{nota}</span>}
    </li>
  );
}

function Vendas({ mes }: { mes: string }) {
  const carregar = useCallback(() => api.vendas(`${mes}-01`, `${mes}-${ultimoDia(mes)}`), [mes]);
  const { dados, erro } = useCarregar(carregar);
  if (!dados) return <Carregando erro={erro} />;
  const total = dados.reduce((s, v) => s + v.total, 0);
  const porDia = new Map<string, number>();
  const porForma = new Map<string, number>();
  const porProduto = new Map<string, { qtd: number; valor: number }>();
  dados.forEach((v) => {
    const d = v.criadaEm.slice(8, 10);
    porDia.set(d, (porDia.get(d) ?? 0) + v.total);
    porForma.set(FORMAS[v.formaPagamento] ?? v.formaPagamento, (porForma.get(FORMAS[v.formaPagamento] ?? v.formaPagamento) ?? 0) + v.total);
    v.itens.forEach((i) => {
      const p = porProduto.get(i.nome) ?? { qtd: 0, valor: 0 };
      porProduto.set(i.nome, { qtd: p.qtd + i.qtd, valor: p.valor + i.qtd * i.precoUnit });
    });
  });
  const exportar = () => baixarCsv(`vendas-${mes}.csv`, [["Data", "Cliente", "Forma", "Situação", "Total", "Itens"],
    ...dados.map((v) => [v.criadaEm.slice(0, 16).replace("T", " "), v.clienteNome ?? "", FORMAS[v.formaPagamento] ?? v.formaPagamento, v.situacao === "CANCELADA" ? "Cancelada" : "Concluída",
      v.total.toFixed(2).replace(".", ","), v.itens.map((i) => `${i.qtd}x ${i.nome}`).join(", ")])]);
  return (
    <div className="grid gap-4">
      <div className="flex justify-end"><button className="btn btn-line" onClick={exportar} disabled={!dados.length}>⇩ Exportar vendas do mês</button></div>
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Numero rotulo="Vendido no mês" valor={brl(total)} />
        <Numero rotulo="Pedidos" valor={String(dados.length)} />
        <Numero rotulo="Ticket médio" valor={brl(dados.length ? total / dados.length : 0)} />
        <Numero rotulo="Itens vendidos" valor={String([...porProduto.values()].reduce((s, p) => s + p.qtd, 0))} />
      </ul>
      <div className="grid gap-4 lg:grid-cols-2">
        <Cartao titulo="Vendas por dia"><Barras itens={[...porDia].sort().map(([d, v]) => ({ rotulo: `Dia ${d}`, valor: v }))} formato={brl} /></Cartao>
        <Cartao titulo="Por forma de pagamento"><Barras itens={[...porForma].sort((a, b) => b[1] - a[1]).map(([f, v]) => ({ rotulo: f, valor: v }))} formato={brl} cor="bg-emerald-500" /></Cartao>
        <Cartao titulo="Produtos mais vendidos (quantidade)">
          <Barras itens={[...porProduto].sort((a, b) => b[1].qtd - a[1].qtd).slice(0, 10).map(([n, p]) => ({ rotulo: n, valor: p.qtd }))} cor="bg-violet-500" />
        </Cartao>
        <Cartao titulo="Produtos que mais faturaram">
          <Barras itens={[...porProduto].sort((a, b) => b[1].valor - a[1].valor).slice(0, 10).map(([n, p]) => ({ rotulo: n, valor: p.valor }))} formato={brl} cor="bg-amber-500" />
        </Cartao>
      </div>
    </div>
  );
}

function Assistencia({ mes }: { mes: string }) {
  const carregar = useCallback(() => api.indicadores(mes), [mes]);
  const { dados: d, erro } = useCarregar(carregar);
  if (!d) return <Carregando erro={erro} />;
  return (
    <div className="grid gap-4">
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Numero rotulo="Faturamento das OS" valor={brl(d.faturamentoOs)} />
        <Numero rotulo="Ticket médio" valor={brl(d.ticketMedio)} />
        <Numero rotulo="Aprovação de orçamentos" valor={`${Math.round(d.taxaAprovacao)}%`} nota={`${d.aprovados} de ${d.orcamentosEnviados} enviados`} />
        <Numero rotulo="Aparelhos esquecidos" valor={String(d.esquecidos)} nota="prontos e não retirados" />
      </ul>
      <Cartao titulo="Ordens por situação">
        <Barras itens={STATUS_ORDEM.map((s) => ({ rotulo: NOME_STATUS[s], valor: d.porSituacao[s] ?? 0 }))} />
      </Cartao>
    </div>
  );
}

function Financeiro({ mes }: { mes: string }) {
  const meses = mesesAte(mes, 6);
  const carregar = useCallback(() => Promise.all(mesesAte(mes, 6).map((m) => api.resumo(m))), [mes]);
  const { dados, erro } = useCarregar(carregar);
  if (!dados) return <Carregando erro={erro} />;
  const max = Math.max(1, ...dados.flatMap((r) => [r.entradas, r.saidas]));
  const atual = dados[dados.length - 1];
  return (
    <div className="grid gap-4">
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Numero rotulo="Recebido no mês" valor={brl(atual.entradas)} />
        <Numero rotulo="Pago no mês" valor={brl(atual.saidas)} />
        <Numero rotulo="Saldo do mês" valor={brl(atual.saldo)} />
        <Numero rotulo="Margem" valor={atual.entradas ? `${Math.round((atual.saldo / atual.entradas) * 100)}%` : "—"} />
      </ul>
      <Cartao titulo="Entradas × saídas (últimos 6 meses)">
        <div className="flex h-56 items-end gap-3 border-b border-line pb-1" role="img" aria-label="Gráfico de entradas e saídas por mês">
          {dados.map((r, i) => (
            <div key={meses[i]} className="grid flex-1 justify-items-center gap-1">
              <div className="flex h-48 items-end gap-1">
                <span className="w-4 rounded-t bg-emerald-500" style={{ height: `${(r.entradas / max) * 100}%` }} title={`Entradas ${brl(r.entradas)}`} />
                <span className="w-4 rounded-t bg-red-400" style={{ height: `${(r.saidas / max) * 100}%` }} title={`Saídas ${brl(r.saidas)}`} />
              </div>
              <span className="text-xs text-gray-500">{rotuloMes(meses[i])}</span>
            </div>
          ))}
        </div>
        <p className="flex gap-4 text-xs text-gray-500"><span><span className="mr-1 inline-block size-2 rounded-full bg-emerald-500" />Entradas</span><span><span className="mr-1 inline-block size-2 rounded-full bg-red-400" />Saídas</span></p>
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-gray-500"><tr><th className="p-1 font-normal">Mês</th><th className="p-1 text-right font-normal">Entradas</th><th className="p-1 text-right font-normal">Saídas</th><th className="p-1 text-right font-normal">Saldo</th></tr></thead>
          <tbody>{dados.map((r, i) => (
            <tr key={meses[i]} className="border-t border-line"><td className="p-1">{rotuloMes(meses[i])}</td><td className="p-1 text-right tabular-nums">{brl(r.entradas)}</td><td className="p-1 text-right tabular-nums">{brl(r.saidas)}</td><td className={`p-1 text-right font-semibold tabular-nums ${r.saldo < 0 ? "text-red-700" : ""}`}>{brl(r.saldo)}</td></tr>
          ))}</tbody>
        </table>
      </Cartao>
    </div>
  );
}

/** Funil do CRM agora: quantas oportunidades e quanto valor em cada etapa, e a conversão entre etapas. */
function Funil() {
  const carregar = useCallback(() => api.quadro(), []);
  const { dados: q, erro } = useCarregar(carregar);
  if (!q) return <Carregando erro={erro} />;
  const etapas = q.colunas.map((c) => ({ nome: c.nome, n: c.cards.length, valor: c.cards.reduce((s, k) => s + (k.valor ?? 0), 0) }));
  const total = etapas.reduce((s, e) => s + e.n, 0);
  const max = Math.max(1, ...etapas.map((e) => e.n));
  return (
    <div className="grid gap-4">
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <Numero rotulo="Oportunidades no funil" valor={String(total)} />
        <Numero rotulo="Valor em negociação" valor={brl(etapas.reduce((s, e) => s + e.valor, 0))} />
        <Numero rotulo="Etapas" valor={String(etapas.length)} nota={q.funil} />
      </ul>
      <Cartao titulo="Funil por etapa">
        {total === 0 ? <p className="py-6 text-center text-sm text-gray-500">Nenhuma oportunidade no funil.</p> : (
          <ul className="grid gap-2">
            {etapas.map((e, i) => (
              <li key={e.nome} className="grid gap-1">
                <div className="flex justify-between text-sm"><span className="font-semibold">{e.nome}</span><span className="tabular-nums text-gray-600">{e.n} · {brl(e.valor)}</span></div>
                <div className="h-6 rounded-lg bg-gray-100"><div className="flex h-full items-center rounded-lg bg-blue-600 px-2 text-xs font-semibold text-white" style={{ width: `${Math.max(4, (e.n / max) * 100)}%` }}>{Math.round((e.n / total) * 100)}%</div></div>
                {i > 0 && etapas[i - 1].n > 0 && <p className="text-xs text-gray-500">{Math.round((e.n / etapas[i - 1].n) * 100)}% em relação à etapa anterior</p>}
              </li>
            ))}
          </ul>
        )}
      </Cartao>
    </div>
  );
}

/** De onde vêm os clientes: origem cadastrada (WhatsApp, Instagram, indicação...) no mês escolhido e no total. */
function Origem({ mes }: { mes: string }) {
  const carregar = useCallback(() => api.clientes(""), []);
  const { dados, erro } = useCarregar(carregar);
  if (!dados) return <Carregando erro={erro} />;
  const conta = (lista: typeof dados) => {
    const m = new Map<string, number>();
    lista.forEach((c) => m.set(c.origem || "Não informada", (m.get(c.origem || "Não informada") ?? 0) + 1));
    return [...m].sort((a, b) => b[1] - a[1]).map(([rotulo, valor]) => ({ rotulo, valor }));
  };
  const doMes = dados.filter((c) => c.criadoEm?.startsWith(mes));
  return (
    <div className="grid gap-4">
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <Numero rotulo="Clientes novos no mês" valor={String(doMes.length)} />
        <Numero rotulo="Clientes cadastrados" valor={String(dados.length)} />
        <Numero rotulo="Sem origem informada" valor={String(dados.filter((c) => !c.origem).length)} nota="preencha no cadastro do cliente" />
      </ul>
      <div className="grid gap-4 lg:grid-cols-2">
        <Cartao titulo="Origem dos clientes novos no mês"><Barras itens={conta(doMes)} cor="bg-emerald-500" /></Cartao>
        <Cartao titulo="Origem de todos os clientes"><Barras itens={conta(dados)} cor="bg-violet-500" /></Cartao>
      </div>
    </div>
  );
}

function Atendimento() {
  const [dias, setDias] = useState(30);
  const carregar = useCallback(() => api.metricas(dias), [dias]);
  const { dados: m, erro } = useCarregar(carregar);
  return (
    <div className="grid gap-4">
      <div className="flex justify-end">
        <select aria-label="Período" className="h-10 text-sm" value={dias} onChange={(e) => setDias(Number(e.target.value))}>
          <option value={7}>Últimos 7 dias</option><option value={30}>Últimos 30 dias</option><option value={90}>Últimos 90 dias</option>
        </select>
      </div>
      {!m ? <Carregando erro={erro} /> : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <Numero rotulo="Conversas atendidas pela IA" valor={String(m.conversas)} nota={`${m.respondidas} respondidas`} />
          <Numero rotulo="Viraram agendamento" valor={`${m.percentualAgendamento}%`} nota={`${m.agendamentos} de ${m.conversas}`} />
          <Numero rotulo="Pediram a equipe" valor={`${m.taxaPassagem}%`} nota={`${m.passagensParaEquipe} conversa(s)`} />
        </ul>
      )}
    </div>
  );
}

/** Comparativo: o mês escolhido contra o anterior. */
function Comparativo({ mes }: { mes: string }) {
  const [antes] = mesesAte(mes, 2);
  const carregar = useCallback(async () => {
    const [vendas, ordens] = await Promise.all([api.vendas(`${antes}-01`, `${mes}-${ultimoDia(mes)}`), api.ordens()]);
    return { vendas: vendas.filter((v) => v.situacao !== "CANCELADA"), ordens };
  }, [mes, antes]);
  const { dados, erro } = useCarregar(carregar);
  if (!dados) return <Carregando erro={erro} />;
  const num = (m: string) => {
    const v = dados.vendas.filter((x) => doMes(x.criadaEm, m));
    const os = dados.ordens.filter((o) => o.status === "ENTREGUE" && doMes(o.entregueEm, m));
    const vendido = v.reduce((s, x) => s + x.total, 0);
    const assist = os.reduce((s, o) => s + o.total, 0);
    return { vendido, pedidos: v.length, ticket: v.length ? vendido / v.length : 0, os: os.length, assist, total: vendido + assist,
      abertas: dados.ordens.filter((o) => doMes(o.abertaEm, m)).length };
  };
  const a = num(mes);
  const b = num(antes);
  const linhas: [string, number, number, boolean][] = [
    ["Faturamento total (vendas + OS)", a.total, b.total, true], ["Vendas no balcão", a.vendido, b.vendido, true], ["Pedidos de venda", a.pedidos, b.pedidos, false],
    ["Ticket médio", a.ticket, b.ticket, true], ["OS abertas", a.abertas, b.abertas, false], ["OS entregues", a.os, b.os, false], ["Faturamento da assistência", a.assist, b.assist, true],
  ];
  return (
    <Cartao titulo={`${rotuloMes(mes)} comparado a ${rotuloMes(antes)}`}>
      <table className="w-full text-sm">
        <thead className="text-left text-xs text-gray-500"><tr><th className="p-2 font-normal">Indicador</th><th className="p-2 text-right font-normal">{rotuloMes(mes)}</th><th className="p-2 text-right font-normal">{rotuloMes(antes)}</th><th className="p-2 text-right font-normal">Variação</th></tr></thead>
        <tbody>
          {linhas.map(([nome, x, y, dinheiro]) => {
            const d = y ? Math.round(((x - y) / y) * 100) : null;
            return (
              <tr key={nome} className="border-t border-line">
                <td className="p-2">{nome}</td>
                <td className="p-2 text-right font-semibold tabular-nums">{dinheiro ? brl(x) : x}</td>
                <td className="p-2 text-right tabular-nums text-gray-500">{dinheiro ? brl(y) : y}</td>
                <td className={`p-2 text-right font-semibold tabular-nums ${d == null ? "text-gray-400" : d >= 0 ? "text-emerald-700" : "text-red-700"}`}>{d == null ? "—" : `${d >= 0 ? "+" : ""}${d}%`}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </Cartao>
  );
}

/** Receita por canal: balcão × assistência nos últimos 6 meses e por loja no mês. */
function ReceitaCanal({ mes }: { mes: string }) {
  const meses = mesesAte(mes, 6);
  const carregar = useCallback(async () => {
    const [vendas, ordens, unidades] = await Promise.all([api.vendas(`${meses[0]}-01`, `${mes}-${ultimoDia(mes)}`), api.ordens(), api.unidades().catch(() => [])]);
    return { vendas: vendas.filter((v) => v.situacao !== "CANCELADA"), ordens: ordens.filter((o) => o.status === "ENTREGUE"), unidades };
  }, [mes]);
  const { dados, erro } = useCarregar(carregar);
  if (!dados) return <Carregando erro={erro} />;
  const loja = (id?: number | null) => dados.unidades.find((u) => u.id === id)?.nome ?? "Sem loja definida";
  const vMes = dados.vendas.filter((v) => doMes(v.criadaEm, mes));
  const oMes = dados.ordens.filter((o) => doMes(o.entregueEm, mes));
  const balcao = vMes.reduce((s, v) => s + v.total, 0);
  const assist = oMes.reduce((s, o) => s + o.total, 0);
  return (
    <div className="grid gap-4">
      <ul className="grid gap-3 sm:grid-cols-3">
        <Numero rotulo="Balcão (vendas)" valor={brl(balcao)} nota={`${pct(balcao, balcao + assist)}% do mês`} />
        <Numero rotulo="Assistência (OS entregues)" valor={brl(assist)} nota={`${pct(assist, balcao + assist)}% do mês`} />
        <Numero rotulo="Total do mês" valor={brl(balcao + assist)} />
      </ul>
      <div className="grid gap-4 lg:grid-cols-2">
        <Cartao titulo="Por loja no mês">
          <Barras itens={contar([...vMes.map((v) => ({ l: loja(v.unidadeId), t: v.total })), ...oMes.map((o) => ({ l: loja(o.unidadeId), t: o.total }))], (x) => x.l, (x) => x.t)} formato={brl} />
        </Cartao>
        <Cartao titulo="Últimos 6 meses">
          <ul className="grid gap-2 text-sm">
            {meses.map((m) => {
              const b = dados.vendas.filter((v) => doMes(v.criadaEm, m)).reduce((s, v) => s + v.total, 0);
              const o = dados.ordens.filter((x) => doMes(x.entregueEm, m)).reduce((s, x) => s + x.total, 0);
              return (
                <li key={m} className="grid grid-cols-[50px_1fr_auto] items-center gap-3">
                  <span className="text-gray-600">{rotuloMes(m)}</span>
                  <span className="flex h-2.5 overflow-hidden rounded-full bg-gray-100" title={`Balcão ${brl(b)} · Assistência ${brl(o)}`}>
                    <span className="bg-blue-600" style={{ width: `${pct(b, b + o)}%` }} /><span className="bg-emerald-500" style={{ width: `${pct(o, b + o)}%` }} />
                  </span>
                  <span className="font-semibold tabular-nums">{brl(b + o)}</span>
                </li>
              );
            })}
          </ul>
          <p className="flex gap-4 text-xs text-gray-500"><span><span className="inline-block size-2 rounded-full bg-blue-600" /> Balcão</span><span><span className="inline-block size-2 rounded-full bg-emerald-500" /> Assistência</span></p>
        </Cartao>
      </div>
    </div>
  );
}

/** Perdas: vendas canceladas e orçamentos recusados no mês, com os motivos. */
function Perdas({ mes }: { mes: string }) {
  const carregar = useCallback(async () => {
    const [vendas, ordens] = await Promise.all([api.vendas(`${mes}-01`, `${mes}-${ultimoDia(mes)}`), api.ordens()]);
    return { canceladas: vendas.filter((v) => v.situacao === "CANCELADA"), recusadas: ordens.filter((o) => o.status === "RECUSADO" && doMes(o.decididaEm ?? o.situacaoDesde, mes)) };
  }, [mes]);
  const { dados, erro } = useCarregar(carregar);
  if (!dados) return <Carregando erro={erro} />;
  const perdido = dados.canceladas.reduce((s, v) => s + v.total, 0);
  return (
    <div className="grid gap-4">
      <ul className="grid gap-3 sm:grid-cols-3">
        <Numero rotulo="Vendas canceladas" valor={String(dados.canceladas.length)} nota={brl(perdido)} />
        <Numero rotulo="Orçamentos recusados" valor={String(dados.recusadas.length)} nota={brl(dados.recusadas.reduce((s, o) => s + o.total, 0))} />
        <Numero rotulo="Total perdido" valor={brl(perdido + dados.recusadas.reduce((s, o) => s + o.total, 0))} />
      </ul>
      <div className="grid gap-4 lg:grid-cols-2">
        <Cartao titulo="Motivos de cancelamento"><Barras itens={contar(dados.canceladas, (v) => v.motivoCancelamento?.trim() || "Sem motivo")} cor="bg-red-500" /></Cartao>
        <Cartao titulo="Orçamentos recusados">
          {dados.recusadas.length === 0 ? <p className="py-6 text-center text-sm text-gray-500">Nenhum no mês.</p> : (
            <ul className="grid gap-1.5 text-sm">
              {dados.recusadas.map((o) => <li key={o.id} className="flex justify-between gap-2"><span className="truncate">{o.numero} · {o.cliente} · {o.aparelho}</span><b className="tabular-nums">{brl(o.total)}</b></li>)}
            </ul>
          )}
        </Cartao>
      </div>
    </div>
  );
}

/** Tarefas e Equipe: o que cada pessoa fez no mês (tarefas e OS entregues). */
function Equipe({ mes, soTarefas }: { mes: string; soTarefas?: boolean }) {
  const carregar = useCallback(async () => {
    const [abertas, feitas, ordens] = await Promise.all([api.tarefas(false), api.tarefas(true), soTarefas ? Promise.resolve([]) : api.ordens()]);
    return { abertas: abertas.filter((t) => !t.concluida), feitas: feitas.filter((t) => t.concluida && doMes(t.concluidaEm, mes)), ordens: ordens.filter((o) => o.status === "ENTREGUE" && doMes(o.entregueEm, mes)) };
  }, [mes, soTarefas]);
  const { dados, erro } = useCarregar(carregar);
  if (!dados) return <Carregando erro={erro} />;
  const hoje = new Date().toLocaleDateString("sv-SE");
  const atrasadas = dados.abertas.filter((t) => t.prazo && t.prazo.slice(0, 10) < hoje);
  const quem = (r: string | null | undefined) => r || "Sem responsável";
  if (soTarefas) return (
    <div className="grid gap-4">
      <ul className="grid gap-3 sm:grid-cols-3">
        <Numero rotulo="Concluídas no mês" valor={String(dados.feitas.length)} />
        <Numero rotulo="Em aberto" valor={String(dados.abertas.length)} />
        <Numero rotulo="Atrasadas" valor={String(atrasadas.length)} nota={`${pct(atrasadas.length, dados.abertas.length)}% das abertas`} />
      </ul>
      <div className="grid gap-4 lg:grid-cols-2">
        <Cartao titulo="Concluídas por tipo"><Barras itens={contar(dados.feitas, (t) => t.tipo)} /></Cartao>
        <Cartao titulo="Atrasadas por responsável"><Barras itens={contar(atrasadas, (t) => quem(t.responsavel))} cor="bg-red-500" /></Cartao>
      </div>
    </div>
  );
  const pessoas = [...new Set([...dados.feitas.map((t) => quem(t.responsavel)), ...dados.ordens.map((o) => quem(o.tecnico)), ...dados.abertas.map((t) => quem(t.responsavel))])];
  const linhas = pessoas.map((p) => ({
    p, feitas: dados.feitas.filter((t) => quem(t.responsavel) === p).length, abertas: dados.abertas.filter((t) => quem(t.responsavel) === p).length,
    atrasadas: atrasadas.filter((t) => quem(t.responsavel) === p).length, os: dados.ordens.filter((o) => quem(o.tecnico) === p),
  })).sort((a, b) => b.os.length + b.feitas - (a.os.length + a.feitas));
  return (
    <Cartao titulo="Desempenho da equipe no mês">
      {linhas.length === 0 ? <p className="py-6 text-center text-sm text-gray-500">Sem dados no período.</p> : (
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-gray-500"><tr><th className="p-2 font-normal">Pessoa</th><th className="p-2 text-right font-normal">OS entregues</th><th className="p-2 text-right font-normal">Faturado em OS</th><th className="p-2 text-right font-normal">Tarefas feitas</th><th className="p-2 text-right font-normal">Em aberto</th><th className="p-2 text-right font-normal">Atrasadas</th></tr></thead>
          <tbody>
            {linhas.map((l) => (
              <tr key={l.p} className="border-t border-line">
                <td className="p-2 font-semibold">{l.p}</td>
                <td className="p-2 text-right tabular-nums">{l.os.length}</td>
                <td className="p-2 text-right tabular-nums">{brl(l.os.reduce((s, o) => s + o.total, 0))}</td>
                <td className="p-2 text-right tabular-nums">{l.feitas}</td>
                <td className="p-2 text-right tabular-nums">{l.abertas}</td>
                <td className={`p-2 text-right tabular-nums ${l.atrasadas ? "font-semibold text-red-700" : ""}`}>{l.atrasadas}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Cartao>
  );
}

const ABAS = [
  { id: "vendas", nome: "Vendas", Icone: ShoppingCart },
  { id: "assistencia", nome: "Assistência", Icone: Wrench },
  { id: "financeiro", nome: "Financeiro", Icone: Landmark },
  { id: "funil", nome: "Funil", Icone: Filter },
  { id: "origem", nome: "Origem dos clientes", Icone: UserPlus },
  { id: "atendimento", nome: "Atendimento IA", Icone: Bot },
  { id: "comparativo", nome: "Comparativo", Icone: ArrowLeftRight },
  { id: "canal", nome: "Receita por canal", Icone: Store },
  { id: "perdas", nome: "Perdas", Icone: CircleX },
  { id: "tarefas", nome: "Tarefas", Icone: ListChecks },
  { id: "equipe", nome: "Equipe", Icone: Users },
] as const;

/** Relatórios: vendas, assistência, financeiro (6 meses) e atendimento da IA, a partir dos dados que o painel já guarda. Só o dono. */
export function Relatorios() {
  const [aba, setAba] = useState<(typeof ABAS)[number]["id"]>("vendas");
  const [mes, setMes] = useState(mesAtual());
  return (
    <div className="grid gap-4">
      <div className="card grid gap-3 p-5 pb-0">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span aria-hidden className="grid size-11 place-items-center rounded-xl bg-sky text-brand"><ChartColumn size={20} /></span>
            <div>
              <h1 className="text-3xl font-semibold leading-tight">Relatórios</h1>
              <p className="text-sm text-gray-500">Como a loja está indo: vendas, assistência, dinheiro e atendimento.</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {aba !== "atendimento" && aba !== "funil" && <input type="month" aria-label="Mês" value={mes} onChange={(e) => e.target.value && setMes(e.target.value)} className="h-10 px-3 text-sm" />}
            <ComoUsar aba="relatorios" />
          </div>
        </div>
        <nav className="flex flex-wrap gap-4" aria-label="Relatórios">
          {ABAS.map((a) => (
            <button key={a.id} aria-current={aba === a.id} onClick={() => setAba(a.id)}
              className={`flex items-center gap-1.5 border-b-2 pb-3 text-sm font-semibold ${aba === a.id ? "border-brand text-brand" : "border-transparent text-gray-500 hover:text-gray-800"}`}>
              <a.Icone size={15} aria-hidden /> {a.nome}
            </button>
          ))}
        </nav>
      </div>
      {aba === "vendas" && <Vendas key={mes} mes={mes} />}
      {aba === "assistencia" && <Assistencia key={mes} mes={mes} />}
      {aba === "financeiro" && <Financeiro key={mes} mes={mes} />}
      {aba === "funil" && <Funil />}
      {aba === "origem" && <Origem key={mes} mes={mes} />}
      {aba === "atendimento" && <Atendimento />}
      {aba === "comparativo" && <Comparativo key={mes} mes={mes} />}
      {aba === "canal" && <ReceitaCanal key={mes} mes={mes} />}
      {aba === "perdas" && <Perdas key={mes} mes={mes} />}
      {aba === "tarefas" && <Equipe key={`t${mes}`} mes={mes} soTarefas />}
      {aba === "equipe" && <Equipe key={mes} mes={mes} />}
    </div>
  );
}
