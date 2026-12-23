"use client";

import { Bot, ChartColumn, Filter, Landmark, ShoppingCart, UserPlus, Wrench } from "lucide-react";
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
  return (
    <div className="grid gap-4">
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

const ABAS = [
  { id: "vendas", nome: "Vendas", Icone: ShoppingCart },
  { id: "assistencia", nome: "Assistência", Icone: Wrench },
  { id: "financeiro", nome: "Financeiro", Icone: Landmark },
  { id: "funil", nome: "Funil", Icone: Filter },
  { id: "origem", nome: "Origem dos clientes", Icone: UserPlus },
  { id: "atendimento", nome: "Atendimento IA", Icone: Bot },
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
    </div>
  );
}
