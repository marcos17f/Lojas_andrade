"use client";

import { CalendarDays, CircleDollarSign, Clock, MessageCircle, RefreshCw, Target, TrendingUp, Users, Wallet } from "lucide-react";
import { useCallback, useState } from "react";
import { dados as api } from "@/lib/dados";
import { brl, formatarData, mesAtual } from "@/lib/datas";
import type { CardKanban, IndicadoresAssistencia, Lancamento, Lembrete, Metricas, Ordem, Quadro, Usuario } from "@/lib/tipos";
import { ComoUsar } from "./Ajuda";
import { Carregando, useCarregar } from "./ui";

type Aba = "comercial" | "financeiro" | "whatsapp" | "base" | "pessoal";
const ABAS: { id: Aba; nome: string }[] = [
  { id: "comercial", nome: "Comercial" },
  { id: "financeiro", nome: "Financeiro" },
  { id: "whatsapp", nome: "WhatsApp" },
  { id: "base", nome: "Base e rotina" },
  { id: "pessoal", nome: "Meu dia" },
];
const DIA = 86_400_000;
// colunas do funil que contam como venda fechada ou perdida
const GANHO = /retirado|venda fechada|vendido|ganho|p[oó]s-venda/i;
const PERDA = /n[aã]o fechado|perdid/i;

type Dados = {
  quadro: Quadro | null;
  ordens: Ordem[];
  lanc: Lancamento[];
  lembretes: Lembrete[];
  metricas: Metricas | null;
  assist: IndicadoresAssistencia | null;
  clientes: number;
  eu: Usuario | null;
};

function Cartao({ titulo, valor, nota, rodape, Icone, cor = "bg-sky text-brand", onClick }: {
  titulo: string; valor: string; nota: string; rodape?: string; Icone: React.ComponentType<{ size?: number }>; cor?: string; onClick?: () => void;
}) {
  return (
    <li className="card flex flex-col gap-1 p-4">
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-bold text-gray-500">{titulo}</span>
        <span aria-hidden className={`grid size-8 place-items-center rounded-lg ${cor}`}><Icone size={16} /></span>
      </div>
      <span className="text-2xl font-bold tabular-nums">{valor}</span>
      <span className="text-xs text-gray-500">{nota}</span>
      {rodape && (
        <button className="mt-2 flex items-center justify-between border-t border-line pt-2 text-left text-xs text-gray-500" onClick={onClick} disabled={!onClick}>
          {rodape} {onClick && <span aria-hidden>↗</span>}
        </button>
      )}
    </li>
  );
}

function Bloco({ titulo, sub, acao, children }: { titulo: string; sub?: string; acao?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="card grid content-start gap-3 p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-bold">{titulo}</h3>
          {sub && <p className="text-xs text-gray-500">{sub}</p>}
        </div>
        {acao}
      </div>
      {children}
    </section>
  );
}

const Vazio = ({ texto }: { texto: string }) => <p className="py-4 text-center text-sm text-gray-500">{texto}</p>;

/** Gráfico de barras por dia (entradas/saídas ou mensagens). */
function BarrasPorDia({ series, dias }: { series: { nome: string; cor: string; valores: number[] }[]; dias: string[] }) {
  const max = Math.max(1, ...series.flatMap((s) => s.valores));
  return (
    <div className="grid gap-2">
      <div className="flex h-40 items-end gap-1" role="img" aria-label={series.map((s) => `${s.nome}: ${s.valores.reduce((t, v) => t + v, 0)}`).join("; ")}>
        {dias.map((d, i) => (
          <div key={d} className="flex h-full flex-1 items-end justify-center gap-0.5" title={`${d}: ${series.map((s) => `${s.nome} ${s.valores[i]}`).join(" · ")}`}>
            {series.map((s) => <span key={s.nome} className={`w-full max-w-3 rounded-t ${s.cor}`} style={{ height: `${(s.valores[i] / max) * 100}%`, minHeight: s.valores[i] ? 3 : 0 }} />)}
          </div>
        ))}
      </div>
      <div className="flex justify-between text-[10px] text-gray-500"><span>{dias[0]}</span><span>{dias[Math.floor(dias.length / 2)]}</span><span>{dias[dias.length - 1]}</span></div>
      <div className="flex flex-wrap gap-3 text-xs">{series.map((s) => <span key={s.nome} className="flex items-center gap-1"><span className={`size-2.5 rounded-full ${s.cor}`} />{s.nome}</span>)}</div>
    </div>
  );
}

function diasDoMes(): string[] {
  const hoje = new Date();
  return Array.from({ length: hoje.getDate() }, (_, i) => `${String(i + 1).padStart(2, "0")}/${String(hoje.getMonth() + 1).padStart(2, "0")}`);
}
const diaDe = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

/** Dashboard em abas (Comercial, Financeiro, WhatsApp, Base e rotina, Meu dia), com os dados da loja. */
export function Inicio({ irPara }: { irPara: (aba: string) => void }) {
  const carregar = useCallback(async (): Promise<Dados> => {
    const [quadro, ordens, lanc, lembretes, metricas, assist, clientes, eu] = await Promise.all([
      api.quadro().catch(() => null),
      api.ordens().catch(() => [] as Ordem[]),
      api.lancamentos(mesAtual()).catch(() => [] as Lancamento[]),
      api.lembretes().catch(() => [] as Lembrete[]),
      api.metricas(30).catch(() => null),
      api.indicadores(mesAtual()).catch(() => null),
      api.clientes("").then((c) => c.length).catch(() => 0),
      api.eu().catch(() => null),
    ]);
    return { quadro, ordens, lanc, lembretes, metricas, assist, clientes, eu };
  }, []);
  const { dados, erro, recarregar } = useCarregar(carregar);
  const [aba, setAba] = useState<Aba>("comercial");

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span aria-hidden className="grid size-11 place-items-center rounded-xl bg-sky text-brand"><TrendingUp size={20} /></span>
          <div>
            <h1 className="text-3xl font-bold leading-tight">Dashboard</h1>
            <p className="text-sm text-gray-500">Resultados, oportunidades e próximos passos.</p>
          </div>
        </div>
        <div className="flex gap-2">
          <ComoUsar aba="inicio" />
          <button className="btn btn-line !min-h-10 !text-sm" onClick={recarregar}><RefreshCw size={14} className="mr-1 inline" /> Atualizar</button>
        </div>
      </div>
      <nav role="tablist" aria-label="Painéis do dashboard" className="flex gap-5 overflow-x-auto border-b border-line">
        {ABAS.map((a) => (
          <button key={a.id} role="tab" aria-selected={aba === a.id} onClick={() => setAba(a.id)}
            className={`-mb-px whitespace-nowrap border-b-2 px-1 pb-2 text-sm font-bold ${aba === a.id ? "border-brand text-brand" : "border-transparent text-gray-500"}`}>{a.nome}</button>
        ))}
      </nav>
      {!dados ? <Carregando erro={erro} /> : (
        <>
          {aba === "comercial" && <Comercial d={dados} irPara={irPara} />}
          {aba === "financeiro" && <Financeiro d={dados} irPara={irPara} />}
          {aba === "whatsapp" && <Whats d={dados} irPara={irPara} />}
          {aba === "base" && <Base d={dados} irPara={irPara} />}
          {aba === "pessoal" && <MeuDia d={dados} irPara={irPara} />}
        </>
      )}
    </div>
  );
}

function cardsDe(q: Quadro | null) {
  const colunas = q?.colunas ?? [];
  const todos: (CardKanban & { coluna: string })[] = colunas.flatMap((c) => c.cards.map((k) => ({ ...k, coluna: c.nome })));
  const ganhos = todos.filter((c) => GANHO.test(c.coluna));
  const perdidos = todos.filter((c) => PERDA.test(c.coluna));
  const abertos = todos.filter((c) => !GANHO.test(c.coluna) && !PERDA.test(c.coluna));
  return { colunas, todos, ganhos, perdidos, abertos };
}

function Comercial({ d, irPara }: { d: Dados; irPara: (a: string) => void }) {
  const { colunas, ganhos, perdidos, abertos } = cardsDe(d.quadro);
  const entradas = d.lanc.filter((l) => l.tipo === "ENTRADA" && (l.origem === "VENDA" || l.origem === "ORDEM"));
  const ganho = entradas.reduce((t, l) => t + l.valor, 0);
  const fechados = ganhos.length + perdidos.length;
  const previsao = abertos.reduce((t, c) => t + (c.valor ?? 0), 0);
  const dias = diasDoMes();
  const porDia = dias.map((dd) => entradas.filter((l) => diaDe(l.data) === dd).reduce((t, l) => t + l.valor, 0));
  const porResp = new Map<string, number>();
  for (const c of ganhos) porResp.set(c.responsavel ?? "Agente de IA", (porResp.get(c.responsavel ?? "Agente de IA") ?? 0) + (c.valor ?? 0));
  const prioridades = abertos.filter((c) => c.aguardandoHumano || c.naoLida);
  const hojeIso = new Date().toISOString().slice(0, 10);
  const agendaHoje = d.ordens.filter((o) => o.dataPrevista === hojeIso && o.status !== "ENTREGUE");
  return (
    <div className="grid gap-4">
      <div>
        <h2 className="text-lg font-bold">Desempenho comercial</h2>
        <p className="text-xs text-gray-500">Resultados e oportunidades do mês · horário de Brasília</p>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Cartao titulo="Valor ganho" valor={brl(ganho)} nota={`${entradas.length} venda(s) e OS no mês`} rodape="Abrir financeiro" onClick={() => irPara("financeiro")} Icone={CircleDollarSign} cor="bg-emerald-100 text-emerald-700" />
        <Cartao titulo="Conversão dos fechamentos" valor={fechados ? `${Math.round((ganhos.length * 100) / fechados)}%` : "—"} nota={`${fechados} negócio(s) encerrado(s)`} rodape={`${perdidos.length} perdido(s)`} Icone={TrendingUp} />
        <Cartao titulo="Previsão ponderada" valor={brl(previsao)} nota={`${abertos.length} oportunidade(s) em aberto`} rodape="Abrir CRM" onClick={() => irPara("atendimentos")} Icone={Target} cor="bg-sky text-brand" />
        <Cartao titulo="OS em aberto" valor={String(d.ordens.filter((o) => !["ENTREGUE", "RECUSADO"].includes(o.status)).length)} nota={`${d.assist?.taxaAprovacao ?? 0}% dos orçamentos aprovados`} rodape="Abrir ordens" onClick={() => irPara("ordens")} Icone={Clock} cor="bg-amber/30 text-[#5b3d00]" />
      </ul>
      <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
        <Bloco titulo="Evolução das vendas" sub="Valor ganho por dia no mês">
          {ganho ? <BarrasPorDia dias={dias} series={[{ nome: "Ganhos", cor: "bg-brand", valores: porDia }]} /> : <Vazio texto="Nenhum fechamento neste período." />}
        </Bloco>
        <Bloco titulo="Meta comercial" sub="Negócios ganhos">
          <Vazio texto="Nenhuma meta configurada para o período." />
        </Bloco>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Bloco titulo="Carteira por etapa" sub="Oportunidades abertas · posição atual" acao={<button className="text-xs font-bold text-brand" onClick={() => irPara("atendimentos")}>Abrir CRM</button>}>
          {abertos.length === 0 ? <Vazio texto="Sem registros neste recorte." /> : (
            <ul className="grid gap-1.5">
              {colunas.filter((c) => !GANHO.test(c.nome) && !PERDA.test(c.nome) && c.cards.length).map((c) => (
                <li key={c.id} className="flex justify-between gap-2 text-sm"><span>{c.nome}</span><span className="tabular-nums text-gray-500">{c.cards.length} · {brl(c.cards.reduce((t, k) => t + (k.valor ?? 0), 0))}</span></li>
              ))}
            </ul>
          )}
        </Bloco>
        <Bloco titulo="Agenda de hoje" sub={new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" })} acao={<button className="text-xs font-bold text-brand" onClick={() => irPara("ordens")}>Abrir ordens</button>}>
          {agendaHoje.length === 0 ? <Vazio texto="Nenhuma OS prevista para hoje." /> : agendaHoje.map((o) => <p key={o.id} className="text-sm">{o.numero} · {o.cliente} · {o.aparelho}</p>)}
        </Bloco>
        <Bloco titulo="Prioridades comerciais" sub="Pendências da carteira aberta">
          {prioridades.length === 0 ? <Vazio texto="Nenhuma pendência prioritária na carteira." /> : (
            <ul className="grid gap-1.5">{prioridades.slice(0, 8).map((c) => <li key={c.id} className="flex justify-between gap-2 text-sm"><span>{c.nome}</span><span className="text-xs text-gray-500">{c.aguardandoHumano ? "aguardando a equipe" : "mensagem nova"}</span></li>)}</ul>
          )}
        </Bloco>
        <Bloco titulo="Ranking de vendas" sub="Valor ganho por responsável no período">
          {porResp.size === 0 ? <Vazio texto="Nenhuma venda ganha com responsável neste período." /> : (
            <ul className="grid gap-1.5">{[...porResp.entries()].sort((a, b) => b[1] - a[1]).map(([n, v]) => <li key={n} className="flex justify-between text-sm"><span>{n}</span><span className="tabular-nums">{brl(v)}</span></li>)}</ul>
          )}
        </Bloco>
        <Bloco titulo="Motivos de perda" sub="Negócios perdidos no período">
          {perdidos.length === 0 ? <Vazio texto="Nenhum negócio perdido neste período." /> : <p className="text-sm">{perdidos.length} negócio(s) em “Não fechado”.</p>}
        </Bloco>
        <Bloco titulo="Assistência técnica" sub="Ordens de serviço do mês">
          {d.assist ? (
            <ul className="grid grid-cols-2 gap-2 text-sm">
              <li>Orçamentos enviados: <b>{d.assist.orcamentosEnviados}</b></li>
              <li>Aprovados: <b>{d.assist.aprovados}</b> ({d.assist.taxaAprovacao}%)</li>
              <li>Faturamento OS: <b>{brl(d.assist.faturamentoOs)}</b></li>
              <li>Ticket médio: <b>{brl(d.assist.ticketMedio)}</b></li>
              <li>Esquecidos: <b>{d.assist.esquecidos}</b></li>
              <li>Tarefas: <b>{d.assist.tarefas.length}</b></li>
            </ul>
          ) : <Vazio texto="Disponível para o dono da loja." />}
        </Bloco>
      </div>
    </div>
  );
}

function Financeiro({ d, irPara }: { d: Dados; irPara: (a: string) => void }) {
  const entradas = d.lanc.filter((l) => l.tipo === "ENTRADA");
  const saidas = d.lanc.filter((l) => l.tipo === "SAIDA");
  const recebido = entradas.reduce((t, l) => t + l.valor, 0);
  const pago = saidas.reduce((t, l) => t + l.valor, 0);
  const aReceber = d.ordens.filter((o) => o.status === "PRONTO").reduce((t, o) => t + o.total, 0);
  const dias = diasDoMes();
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold">Resumo financeiro</h2>
          <p className="text-xs text-gray-500">Contas, recebimentos e caixa do mês</p>
        </div>
        <button className="btn btn-line !min-h-10 !text-sm" onClick={() => irPara("financeiro")}>Abrir Financeiro</button>
      </div>
      <ul className="grid gap-3 sm:grid-cols-3 xl:grid-cols-6">
        <Cartao titulo="A receber" valor={brl(aReceber)} nota="OS prontas, ainda não retiradas" Icone={Wallet} />
        <Cartao titulo="A pagar" valor={brl(0)} nota="contas a pagar ainda não cadastradas" Icone={Wallet} cor="bg-red-100 text-red-700" />
        <Cartao titulo="Recebido" valor={brl(recebido)} nota="Entradas no mês" Icone={CircleDollarSign} cor="bg-emerald-100 text-emerald-700" />
        <Cartao titulo="Pago" valor={brl(pago)} nota="Saídas no mês" Icone={CircleDollarSign} cor="bg-red-100 text-red-700" />
        <Cartao titulo="Resultado" valor={brl(recebido - pago)} nota="Recebido menos pago" Icone={TrendingUp} />
        <Cartao titulo="Vencidas a receber" valor={brl(0)} nota="0 contas em atraso" Icone={Clock} cor="bg-amber/30 text-[#5b3d00]" />
      </ul>
      <Bloco titulo="Fluxo de caixa" sub="Entradas e saídas por dia no mês">
        {d.lanc.length === 0 ? <Vazio texto="Fluxo ainda sem movimentos. Os lançamentos aparecerão aqui." /> : (
          <BarrasPorDia dias={dias} series={[
            { nome: "Entradas", cor: "bg-emerald-500", valores: dias.map((dd) => entradas.filter((l) => diaDe(l.data) === dd).reduce((t, l) => t + l.valor, 0)) },
            { nome: "Saídas", cor: "bg-red-500", valores: dias.map((dd) => saidas.filter((l) => diaDe(l.data) === dd).reduce((t, l) => t + l.valor, 0)) },
          ]} />
        )}
      </Bloco>
      <Bloco titulo="Últimos lançamentos" sub="Movimentos do mês" acao={<button className="text-xs font-bold text-brand" onClick={() => irPara("financeiro")}>Ver todos</button>}>
        {d.lanc.length === 0 ? <Vazio texto="Nenhum lançamento neste período." /> : (
          <ul className="grid gap-1.5">{[...d.lanc].reverse().slice(0, 8).map((l) => (
            <li key={l.id} className="flex justify-between gap-2 text-sm"><span>{formatarData(l.data)} · {l.descricao}</span><span className={`tabular-nums ${l.tipo === "SAIDA" ? "text-red-600" : "text-emerald-700"}`}>{l.tipo === "SAIDA" ? "−" : "+"}{brl(l.valor)}</span></li>
          ))}</ul>
        )}
      </Bloco>
    </div>
  );
}

function Whats({ d, irPara }: { d: Dados; irPara: (a: string) => void }) {
  const m = d.metricas;
  const { todos } = cardsDe(d.quadro);
  const ultimos7 = Array.from({ length: 7 }, (_, i) => new Date(Date.now() - (6 - i) * DIA).toISOString().slice(0, 10));
  const porDia = ultimos7.map((dia) => todos.filter((c) => c.atualizadoEm.slice(0, 10) === dia).length);
  const aguardando = todos.filter((c) => c.naoLida).length;
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold">Painel do atendimento</h2>
          <p className="text-xs text-gray-500">Últimos 30 dias · WhatsApp da loja</p>
        </div>
        <button className="btn btn-line !min-h-10 !text-sm" onClick={() => irPara("chat")}>Abrir WhatsApp</button>
      </div>
      <ul className="grid gap-3 sm:grid-cols-3 xl:grid-cols-5">
        <Cartao titulo="Conversas atendidas" valor={String(m?.conversas ?? todos.length)} nota="no período" Icone={MessageCircle} />
        <Cartao titulo="Clientes respondidos" valor={m ? `${m.respondidas}` : "—"} nota={m ? `${m.respondidas} de ${m.conversas}` : "disponível para o dono"} Icone={Users} />
        <Cartao titulo="1ª resposta (média)" valor={m && m.tempoMedioPrimeiraRespostaSeg ? `${Math.round(m.tempoMedioPrimeiraRespostaSeg)} s` : "—"} nota="tempo até a primeira resposta" Icone={Clock} />
        <Cartao titulo="Agendamentos pela IA" valor={String(m?.agendamentos ?? 0)} nota={`${m?.percentualAgendamento ?? 0}% das conversas`} Icone={CalendarDays} cor="bg-emerald-100 text-emerald-700" />
        <Cartao titulo="Aguardando agora" valor={String(aguardando)} nota="conversas com mensagem nova" Icone={MessageCircle} cor="bg-amber/30 text-[#5b3d00]" />
      </ul>
      <Bloco titulo="Conversas por dia" sub="Conversas com movimento nos últimos 7 dias">
        <BarrasPorDia dias={ultimos7.map(diaDe)} series={[{ nome: "Conversas", cor: "bg-brand", valores: porDia }]} />
      </Bloco>
      <Bloco titulo="Atendimento por dia">
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-gray-500"><tr><th className="py-1 font-normal">Dia</th><th className="py-1 text-right font-normal">Conversas</th></tr></thead>
          <tbody>{ultimos7.map((dia, i) => <tr key={dia} className="border-t border-line"><td className="py-1.5">{diaDe(dia)}</td><td className="py-1.5 text-right tabular-nums">{porDia[i]}</td></tr>)}</tbody>
        </table>
      </Bloco>
    </div>
  );
}

function Base({ d, irPara }: { d: Dados; irPara: (a: string) => void }) {
  const { colunas, abertos, todos } = cardsDe(d.quadro);
  const novos30 = todos.filter((c) => Date.now() - new Date(c.atualizadoEm).getTime() < 30 * DIA).length;
  const semResp = abertos.filter((c) => !c.responsavel).length;
  const esfriando = abertos.filter((c) => Date.now() - new Date(c.atualizadoEm).getTime() > 14 * DIA).length;
  return (
    <div className="grid gap-4">
      <div>
        <h2 className="text-lg font-bold">Base e rotina</h2>
        <p className="text-xs text-gray-500">Como está a base de leads e clientes e o ritmo da equipe</p>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Cartao titulo="Leads no funil" valor={String(abertos.length)} nota="ativos em negociação" rodape="Posição atual" Icone={Users} />
        <Cartao titulo="Leads com movimento" valor={String(novos30)} nota="nos últimos 30 dias" Icone={TrendingUp} />
        <Cartao titulo="Clientes" valor={String(d.clientes)} nota="Carteira de clientes" rodape="Abrir clientes" onClick={() => irPara("clientes")} Icone={Users} cor="bg-emerald-100 text-emerald-700" />
        <Cartao titulo="Garantias a avisar" valor={String(d.lembretes.length)} nota="vencendo em breve" rodape="Abrir tarefas" onClick={() => irPara("lembretes")} Icone={CalendarDays} cor="bg-amber/30 text-[#5b3d00]" />
      </ul>
      <div className="grid gap-4 lg:grid-cols-2">
        <Bloco titulo="Leads por etapa" sub="Leads ativos no funil · posição atual" acao={<button className="text-xs font-bold text-brand" onClick={() => irPara("atendimentos")}>Ver leads</button>}>
          {abertos.length === 0 ? <Vazio texto="Nenhum lead ativo no funil." /> : (
            <ul className="grid gap-1.5">{colunas.filter((c) => !GANHO.test(c.nome) && !PERDA.test(c.nome) && c.cards.length).map((c) => {
              const pct = Math.round((c.cards.length * 100) / abertos.length);
              return <li key={c.id} className="grid gap-1 text-sm"><span className="flex justify-between"><span>{c.nome}</span><span className="tabular-nums text-gray-500">{c.cards.length}</span></span><span className="h-1.5 rounded-full bg-black/5"><span className="block h-1.5 rounded-full bg-brand" style={{ width: `${pct}%` }} /></span></li>;
            })}</ul>
          )}
        </Bloco>
        <Bloco titulo="Pontos de atenção" sub="Posição atual da base">
          <ul className="grid gap-2 text-sm">
            <li className="flex justify-between"><span>Leads sem responsável<br /><span className="text-xs text-gray-500">A IA atende, mas ninguém da equipe assumiu</span></span><b className="tabular-nums">{semResp}</b></li>
            <li className="flex justify-between"><span>Leads esfriando<br /><span className="text-xs text-gray-500">Sem contato há mais de 14 dias</span></span><b className="tabular-nums">{esfriando}</b></li>
            <li className="flex justify-between"><span>Aguardando a equipe<br /><span className="text-xs text-gray-500">A agente pediu apoio</span></span><b className="tabular-nums">{abertos.filter((c) => c.aguardandoHumano).length}</b></li>
          </ul>
        </Bloco>
        <Bloco titulo="Rotina da equipe" sub="Tarefas e garantias a avisar" acao={<button className="text-xs font-bold text-brand" onClick={() => irPara("lembretes")}>Abrir tarefas</button>}>
          {d.lembretes.length === 0 ? <Vazio texto="Nenhuma tarefa da equipe neste período." /> : (
            <ul className="grid gap-1.5">{d.lembretes.slice(0, 6).map((l) => <li key={l.garantiaId} className="flex justify-between gap-2 text-sm"><span>Avisar {l.clienteNome}</span><span className="text-xs text-gray-500">{l.descricao}</span></li>)}</ul>
          )}
        </Bloco>
        <Bloco titulo={`Aniversariantes de ${new Date().toLocaleDateString("pt-BR", { month: "long" })}`} sub="Clientes com data de nascimento">
          <Vazio texto="O cadastro de clientes ainda não guarda a data de nascimento." />
        </Bloco>
      </div>
    </div>
  );
}

function MeuDia({ d, irPara }: { d: Dados; irPara: (a: string) => void }) {
  const { abertos, todos } = cardsDe(d.quadro);
  const h = new Date().getHours();
  const saudacao = h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
  const nome = d.eu?.nome.split(" ")[0] ?? "";
  const aguardando = todos.filter((c) => c.naoLida);
  const parados = abertos.filter((c) => Date.now() - new Date(c.atualizadoEm).getTime() > 7 * DIA);
  const tarefas = d.assist?.tarefas ?? [];
  return (
    <div className="grid gap-4">
      <div>
        <h2 className="text-2xl font-bold">{saudacao}, {nome}</h2>
        <p className="text-sm text-gray-500">{new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" })}</p>
        <p className="mt-1 text-sm text-gray-500">{aguardando.length + tarefas.length + d.lembretes.length === 0 ? "Nada pendente por enquanto. Bom momento para avançar as oportunidades." : "Veja o que precisa da sua atenção hoje."}</p>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <Cartao titulo="Tarefas de hoje" valor={String(tarefas.length + d.lembretes.length)} nota={tarefas.length ? `${tarefas.length} OS pedem atenção` : "Nada atrasado"} Icone={CalendarDays} />
        <Cartao titulo="Leads (7 dias)" valor={String(todos.filter((c) => Date.now() - new Date(c.atualizadoEm).getTime() < 7 * DIA).length)} nota="com movimento na semana" Icone={Users} />
        <Cartao titulo="Minhas oportunidades" valor={brl(abertos.reduce((t, c) => t + (c.valor ?? 0), 0))} nota={`${abertos.length} em aberto`} Icone={Target} />
        <Cartao titulo="Meta do mês" valor="—" nota="Sem meta definida" Icone={TrendingUp} />
        <Cartao titulo="WhatsApp aguardando" valor={String(aguardando.length)} nota={aguardando.length ? "conversas com mensagem nova" : "Nenhuma conversa aguardando"} Icone={MessageCircle} cor="bg-emerald-100 text-emerald-700" />
      </ul>
      <div className="grid gap-4 lg:grid-cols-2">
        <Bloco titulo="Para hoje" acao={<button className="text-xs font-bold text-brand" onClick={() => irPara("ordens")}>Abrir ordens</button>}>
          {tarefas.length === 0 ? <Vazio texto="Nada pendente para hoje." /> : (
            <ul className="grid gap-1.5">{tarefas.slice(0, 8).map((t) => <li key={t.ordemId} className="flex justify-between gap-2 text-sm"><span className="font-bold">{t.numero}</span><span className="text-gray-500">{t.texto}</span></li>)}</ul>
          )}
        </Bloco>
        <Bloco titulo="Garantias para avisar" acao={<button className="text-xs font-bold text-brand" onClick={() => irPara("lembretes")}>Ver tarefas</button>}>
          {d.lembretes.length === 0 ? <Vazio texto="Nenhuma garantia perto de vencer." /> : (
            <ul className="grid gap-1.5">{d.lembretes.slice(0, 6).map((l) => <li key={l.garantiaId} className="flex justify-between gap-2 text-sm"><span>{l.clienteNome}</span><span className="text-gray-500">vence {formatarData(l.fim)}</span></li>)}</ul>
          )}
        </Bloco>
        <Bloco titulo="Oportunidades paradas há 7+ dias" acao={<button className="text-xs font-bold text-brand" onClick={() => irPara("atendimentos")}>Abrir CRM</button>}>
          {parados.length === 0 ? <Vazio texto="Nenhuma oportunidade parada." /> : (
            <ul className="grid gap-1.5">{parados.slice(0, 6).map((c) => <li key={c.id} className="text-sm">{c.nome} · <span className="text-gray-500">{c.coluna}</span></li>)}</ul>
          )}
        </Bloco>
        <Bloco titulo="Conversas aguardando você" acao={<button className="text-xs font-bold text-brand" onClick={() => irPara("chat")}>Abrir WhatsApp</button>}>
          {aguardando.length === 0 ? <Vazio texto="Nenhuma conversa aguardando sua resposta." /> : (
            <ul className="grid gap-1.5">{aguardando.slice(0, 6).map((c) => <li key={c.id} className="text-sm">{c.nome}</li>)}</ul>
          )}
        </Bloco>
      </div>
    </div>
  );
}
