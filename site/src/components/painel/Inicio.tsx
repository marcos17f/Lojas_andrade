"use client";

import { CalendarDays, CircleDollarSign, Clock, Filter, MessageCircle, RefreshCw, Target, TrendingUp, Users, Wallet } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { dados as api } from "@/lib/dados";
import { brl, formatarData, hojeISO, iso, mesAtual } from "@/lib/datas";
import { NOMES_PRESET, anterior, br, dentro, diasDe, intervalo, type Intervalo, type Preset } from "@/lib/periodos";
import type { CardKanban, Cliente, IndicadoresAssistencia, Lancamento, Lembrete, Meta, Metricas, Ordem, PainelWhatsapp, Quadro, Resumo, Tarefa, Usuario } from "@/lib/tipos";
import { ComoUsar } from "./Ajuda";
import { Carregando, msgErro, useCarregar } from "./ui";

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

/** O que não depende do período: carregado uma vez para todas as abas. */
type Base = {
  quadro: Quadro | null;
  ordens: Ordem[];
  lembretes: Lembrete[];
  metricas: Metricas | null;
  assist: IndicadoresAssistencia | null;
  clientes: Cliente[];
  tarefas: Tarefa[];
  feitas: Tarefa[];
  metas: Meta[];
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
const Link = ({ texto, ir }: { texto: string; ir: () => void }) => <button className="text-xs font-bold text-brand" onClick={ir}>{texto}</button>;

/** Variação contra o período anterior ("+3 vs. período anterior"). */
function comparado(atual: number, antes: number): string {
  if (atual === antes) return "Igual ao período anterior";
  const d = atual - antes;
  return `${d > 0 ? "+" : ""}${d} vs. período anterior`;
}

/** Gráfico de barras por dia; com mais de 62 dias soma por mês. */
function BarrasPorDia({ series, dias }: { series: { nome: string; cor: string; valores: number[] }[]; dias: string[] }) {
  let rotulos = dias.map((d) => `${d.slice(8, 10)}/${d.slice(5, 7)}`);
  let ss = series;
  if (dias.length > 62) {
    const meses = [...new Set(dias.map((d) => d.slice(0, 7)))];
    rotulos = meses.map((m) => `${m.slice(5, 7)}/${m.slice(2, 4)}`);
    ss = series.map((s) => ({ ...s, valores: meses.map((m) => dias.reduce((t, d, i) => t + (d.startsWith(m) ? s.valores[i] : 0), 0)) }));
  }
  const max = Math.max(1, ...ss.flatMap((s) => s.valores));
  return (
    <div className="grid gap-2">
      <div className="flex h-40 items-end gap-1" role="img" aria-label={ss.map((s) => `${s.nome}: ${s.valores.reduce((t, v) => t + v, 0)}`).join("; ")}>
        {rotulos.map((d, i) => (
          <div key={d + i} className="flex h-full flex-1 items-end justify-center gap-0.5" title={`${d}: ${ss.map((s) => `${s.nome} ${s.valores[i]}`).join(" · ")}`}>
            {ss.map((s) => <span key={s.nome} className={`w-full max-w-3 rounded-t ${s.cor}`} style={{ height: `${(s.valores[i] / max) * 100}%`, minHeight: s.valores[i] ? 3 : 0 }} />)}
          </div>
        ))}
      </div>
      <div className="flex justify-between text-[10px] text-gray-500"><span>{rotulos[0]}</span><span>{rotulos[Math.floor(rotulos.length / 2)]}</span><span>{rotulos[rotulos.length - 1]}</span></div>
      <div className="flex flex-wrap gap-3 text-xs">{ss.map((s) => <span key={s.nome} className="flex items-center gap-1"><span className={`size-2.5 rounded-full ${s.cor}`} />{s.nome}</span>)}</div>
    </div>
  );
}

/** Período da aba: atalhos, "Personalizado" com De/Até e a linha "datas · Horário de Brasília". */
function usePeriodo(inicial: Preset) {
  const [preset, setPreset] = useState<Preset>(inicial);
  const [custom, setCustom] = useState<Intervalo>(() => intervalo("mes"));
  const [rascunho, setRascunho] = useState<Intervalo>(custom);
  const i = intervalo(preset, custom);
  return { preset, setPreset, custom, setCustom, rascunho, setRascunho, i };
}

function SeletorPeriodo({ p, opcoes, rotulo, extra, filtros, recarregar }: {
  p: ReturnType<typeof usePeriodo>; opcoes: Preset[]; rotulo: string; extra?: string; filtros?: () => void; recarregar?: () => void;
}) {
  return (
    <div className="grid justify-items-end gap-2">
      <div className="flex flex-wrap items-center justify-end gap-2">
        {filtros && <button className="btn btn-line !min-h-10 !text-sm" onClick={filtros}><Filter size={14} className="mr-1 inline" aria-hidden /> Filtros</button>}
        <CalendarDays size={16} className="text-gray-400" aria-hidden />
        <select aria-label={rotulo} className="h-10 rounded-xl text-sm" value={p.preset} onChange={(e) => p.setPreset(e.target.value as Preset)}>
          {opcoes.map((o) => <option key={o} value={o}>{NOMES_PRESET[o]}</option>)}
        </select>
        {recarregar && <button className="btn btn-line !min-h-10 !px-3" aria-label="Atualizar indicadores" onClick={recarregar}><RefreshCw size={14} /></button>}
      </div>
      {p.preset === "custom" && (
        <form className="flex flex-wrap items-end justify-end gap-2" onSubmit={(e) => { e.preventDefault(); if (p.rascunho.de <= p.rascunho.ate) p.setCustom(p.rascunho); }}>
          <label className="grid gap-1 text-xs font-semibold text-gray-600">De<input type="date" className="h-10 rounded-xl text-sm" value={p.rascunho.de} onChange={(e) => p.setRascunho({ ...p.rascunho, de: e.target.value })} required /></label>
          <label className="grid gap-1 text-xs font-semibold text-gray-600">Até<input type="date" className="h-10 rounded-xl text-sm" value={p.rascunho.ate} min={p.rascunho.de} onChange={(e) => p.setRascunho({ ...p.rascunho, ate: e.target.value })} required /></label>
          <button className="btn btn-blue !min-h-10 !text-sm">Aplicar</button>
        </form>
      )}
      <p className="text-xs text-gray-500">{br(p.i.de)} a {br(p.i.ate)}{extra ? ` · ${extra}` : ""} · Horário de Brasília</p>
    </div>
  );
}

function Cabecalho({ titulo, sub, children }: { titulo: string; sub: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 className="text-lg font-bold">{titulo}</h2>
        <p className="text-xs text-gray-500">{sub}</p>
      </div>
      {children}
    </div>
  );
}

/** Carrega os dados de uma aba sempre que o período muda. */
function usePorPeriodo<T>(fn: (i: Intervalo) => Promise<T>, i: Intervalo) {
  const [dados, setDados] = useState<T | null>(null);
  const [erro, setErro] = useState("");
  const [n, setN] = useState(0);
  useEffect(() => {
    let vivo = true;
    setDados(null);
    fn(i).then((d) => vivo && setDados(d)).catch((x) => vivo && setErro(msgErro(x)));
    return () => {
      vivo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i.de, i.ate, n]);
  return { dados, erro, recarregar: () => setN((x) => x + 1) };
}

/** Dashboard em abas (Comercial, Financeiro, WhatsApp, Base e rotina, Meu dia), com período e filtros em cada aba. */
export function Inicio({ irPara }: { irPara: (aba: string) => void }) {
  const carregar = useCallback(async (): Promise<Base> => {
    const [quadro, ordens, lembretes, metricas, assist, clientes, tarefas, feitas, metas, eu] = await Promise.all([
      api.quadro().catch(() => null),
      api.ordens().catch(() => [] as Ordem[]),
      api.lembretes().catch(() => [] as Lembrete[]),
      api.metricas(30).catch(() => null),
      api.indicadores(mesAtual()).catch(() => null),
      api.clientes("").catch(() => [] as Cliente[]),
      api.tarefas(false).catch(() => [] as Tarefa[]),
      api.tarefas(true).catch(() => [] as Tarefa[]),
      api.metas(mesAtual()).catch(() => [] as Meta[]),
      api.eu().catch(() => null),
    ]);
    return { quadro, ordens, lembretes, metricas, assist, clientes, tarefas, feitas, metas, eu };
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
          {aba === "comercial" && <Comercial b={dados} irPara={irPara} />}
          {aba === "financeiro" && <Financeiro irPara={irPara} />}
          {aba === "whatsapp" && <Whats b={dados} irPara={irPara} />}
          {aba === "base" && <BaseRotina b={dados} irPara={irPara} />}
          {aba === "pessoal" && <MeuDia b={dados} irPara={irPara} />}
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

/** Meta de faturamento do mês (a do primeiro mês do período). */
function metaFaturamento(metas: Meta[]) {
  return metas.find((m) => m.indicador === "FATURAMENTO") ?? metas.find((m) => m.indicador === "VENDAS_VALOR") ?? null;
}

function Comercial({ b, irPara }: { b: Base; irPara: (a: string) => void }) {
  const p = usePeriodo("mes");
  const [verFiltros, setVerFiltros] = useState(false);
  const [resp, setResp] = useState("");
  const { dados: lanc, erro, recarregar } = usePorPeriodo((i) => api.lancamentosPeriodo(i.de, i.ate), p.i);
  const base = cardsDe(b.quadro);
  const porResp = (c: { responsavel: string | null }) => !resp || (c.responsavel ?? "Agente de IA") === resp;
  const ganhos = base.ganhos.filter((c) => dentro(c.atualizadoEm, p.i)).filter(porResp);
  const perdidos = base.perdidos.filter((c) => dentro(c.atualizadoEm, p.i)).filter(porResp);
  const abertos = base.abertos.filter(porResp);
  const responsaveis = [...new Set(base.todos.map((c) => c.responsavel ?? "Agente de IA"))].sort();
  const entradas = (lanc ?? []).filter((l) => l.tipo === "ENTRADA" && (l.origem === "VENDA" || l.origem === "ORDEM"));
  const ganho = entradas.reduce((t, l) => t + l.valor, 0);
  const fechados = ganhos.length + perdidos.length;
  const previsao = abertos.reduce((t, c) => t + (c.valor ?? 0), 0);
  const dias = diasDe(p.i);
  const porDia = dias.map((dd) => entradas.filter((l) => l.data === dd).reduce((t, l) => t + l.valor, 0));
  const ranking = new Map<string, number>();
  for (const c of ganhos) ranking.set(c.responsavel ?? "Agente de IA", (ranking.get(c.responsavel ?? "Agente de IA") ?? 0) + (c.valor ?? 0));
  const prioridades = abertos.filter((c) => c.aguardandoHumano || c.naoLida);
  const hojeIso = hojeISO();
  const agendaHoje = b.ordens.filter((o) => o.dataPrevista === hojeIso && o.status !== "ENTREGUE");
  const meta = metaFaturamento(b.metas);
  const mesInteiro = p.i.de.slice(0, 7) === mesAtual() && p.i.ate.slice(0, 7) === mesAtual();
  return (
    <div className="grid gap-4">
      <Cabecalho titulo="Desempenho comercial" sub="Resultados e oportunidades do período">
        <SeletorPeriodo p={p} rotulo="Período comercial" opcoes={["hoje", "semana", "7d", "mes", "30d", "trimestre", "ano", "custom"]}
          extra="Funis e etapas ativos" filtros={() => setVerFiltros(!verFiltros)} recarregar={recarregar} />
      </Cabecalho>
      {verFiltros && (
        <div className="card flex flex-wrap items-end gap-3 p-4">
          <p className="flex w-full items-center gap-2 text-sm font-semibold"><Filter size={14} aria-hidden /> Filtros executivos</p>
          <label className="grid gap-1 text-xs font-semibold text-gray-600">Responsável
            <select className="h-10 rounded-xl text-sm" value={resp} onChange={(e) => setResp(e.target.value)}>
              <option value="">Todos</option>{responsaveis.map((r) => <option key={r}>{r}</option>)}
            </select>
          </label>
          <label className="grid gap-1 text-xs font-semibold text-gray-600">Funil
            <select className="h-10 rounded-xl text-sm" disabled><option>{b.quadro?.funil ?? "Funil principal"}</option></select>
          </label>
          {resp && <button className="btn btn-line !min-h-10 !text-sm" onClick={() => setResp("")}>Limpar</button>}
          <p className="w-full text-xs text-gray-500">O responsável filtra os cards do CRM. O valor ganho vem do caixa (vendas e OS) e não muda com o filtro.</p>
        </div>
      )}
      {!lanc ? <Carregando erro={erro} /> : (
        <>
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Cartao titulo="Valor ganho" valor={brl(ganho)} nota={`${entradas.length} venda(s) e OS no período`} rodape="Abrir financeiro" onClick={() => irPara("financeiro")} Icone={CircleDollarSign} cor="bg-emerald-100 text-emerald-700" />
            <Cartao titulo="Conversão dos fechamentos" valor={fechados ? `${Math.round((ganhos.length * 100) / fechados)}%` : "—"} nota={`${fechados} negócio(s) encerrado(s)`} rodape={`${perdidos.length} perdido(s) no período`} Icone={TrendingUp} />
            <Cartao titulo="Previsão ponderada" valor={brl(previsao)} nota={`${abertos.length} oportunidade(s) em aberto`} rodape="Abrir CRM" onClick={() => irPara("atendimentos")} Icone={Target} cor="bg-sky text-brand" />
            <Cartao titulo="OS em aberto" valor={String(b.ordens.filter((o) => !["ENTREGUE", "RECUSADO"].includes(o.status)).length)} nota={`${b.assist?.taxaAprovacao ?? 0}% dos orçamentos aprovados no mês`} rodape="Abrir ordens" onClick={() => irPara("ordens")} Icone={Clock} cor="bg-amber/30 text-[#5b3d00]" />
          </ul>
          <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
            <Bloco titulo="Evolução das vendas" sub="Valor ganho no período" acao={<Link texto="Abrir CRM" ir={() => irPara("atendimentos")} />}>
              {ganho ? <BarrasPorDia dias={dias} series={[{ nome: "Ganhos", cor: "bg-brand", valores: porDia }]} /> : <Vazio texto="Nenhum fechamento neste período." />}
            </Bloco>
            <Bloco titulo="Meta comercial" sub="Faturamento do mês" acao={<Link texto={meta ? "Ver metas" : "Configurar meta"} ir={() => irPara("metas")} />}>
              {!meta ? <Vazio texto="Nenhuma meta configurada para o mês." /> : !mesInteiro ? (
                <p className="text-sm text-gray-500">Meta do mês: <b>{brl(meta.alvo)}</b>. Escolha &ldquo;Este mês&rdquo; para ver o andamento.</p>
              ) : (
                <div className="grid gap-2">
                  <p className="text-2xl font-bold tabular-nums">{Math.min(100, Math.round((ganho * 100) / Math.max(1, meta.alvo)))}%</p>
                  <div className="h-2 rounded-full bg-black/5"><div className="h-2 rounded-full bg-emerald-500" style={{ width: `${Math.min(100, (ganho * 100) / Math.max(1, meta.alvo))}%` }} /></div>
                  <p className="text-xs text-gray-500">{brl(ganho)} de {brl(meta.alvo)}</p>
                </div>
              )}
            </Bloco>
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <Bloco titulo="Carteira por etapa" sub="Oportunidades abertas · posição atual" acao={<Link texto="Abrir CRM" ir={() => irPara("atendimentos")} />}>
              {abertos.length === 0 ? <Vazio texto="Sem registros neste recorte." /> : (
                <ul className="grid gap-1.5">
                  {base.colunas.filter((c) => !GANHO.test(c.nome) && !PERDA.test(c.nome)).map((c) => ({ c, cards: c.cards.filter(porResp) })).filter((x) => x.cards.length).map(({ c, cards }) => (
                    <li key={c.id} className="flex justify-between gap-2 text-sm"><span>{c.nome}</span><span className="tabular-nums text-gray-500">{cards.length} · {brl(cards.reduce((t, k) => t + (k.valor ?? 0), 0))}</span></li>
                  ))}
                </ul>
              )}
            </Bloco>
            <Bloco titulo="Agenda de hoje" sub={new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" })} acao={<Link texto="Abrir agenda" ir={() => irPara("lembretes")} />}>
              {agendaHoje.length === 0 && b.tarefas.filter((t) => t.prazo === hojeIso).length === 0 ? <Vazio texto="Nenhuma tarefa ou OS prevista para hoje." /> : (
                <ul className="grid gap-1.5 text-sm">
                  {b.tarefas.filter((t) => t.prazo === hojeIso).map((t) => <li key={"t" + t.id}>{t.titulo}{t.clienteNome ? ` · ${t.clienteNome}` : ""}</li>)}
                  {agendaHoje.map((o) => <li key={o.id}>{o.numero} · {o.cliente} · {o.aparelho}</li>)}
                </ul>
              )}
            </Bloco>
            <Bloco titulo="Prioridades comerciais" sub="Pendências da carteira aberta">
              {prioridades.length === 0 ? <Vazio texto="Nenhuma pendência prioritária na carteira." /> : (
                <ul className="grid gap-1.5">{prioridades.slice(0, 8).map((c) => <li key={c.id} className="flex justify-between gap-2 text-sm"><span>{c.nome}</span><span className="text-xs text-gray-500">{c.aguardandoHumano ? "aguardando a equipe" : "mensagem nova"}</span></li>)}</ul>
              )}
            </Bloco>
            <Bloco titulo="Ranking de vendas" sub="Valor ganho por responsável no período">
              {ranking.size === 0 ? <Vazio texto="Nenhuma venda ganha com responsável neste período." /> : (
                <ul className="grid gap-1.5">{[...ranking.entries()].sort((a, c) => c[1] - a[1]).map(([n, v]) => <li key={n} className="flex justify-between text-sm"><span>{n}</span><span className="tabular-nums">{brl(v)}</span></li>)}</ul>
              )}
            </Bloco>
            <Bloco titulo="Motivos de perda" sub="Negócios perdidos no período">
              {perdidos.length === 0 ? <Vazio texto="Nenhum negócio perdido neste período." /> : <p className="text-sm">{perdidos.length} negócio(s) em &ldquo;Não fechado&rdquo;.</p>}
            </Bloco>
            <Bloco titulo="Assistência técnica" sub="Ordens de serviço do mês" acao={<Link texto="Abrir ordens" ir={() => irPara("ordens")} />}>
              {b.assist ? (
                <ul className="grid grid-cols-2 gap-2 text-sm">
                  <li>Orçamentos enviados: <b>{b.assist.orcamentosEnviados}</b></li>
                  <li>Aprovados: <b>{b.assist.aprovados}</b> ({b.assist.taxaAprovacao}%)</li>
                  <li>Faturamento OS: <b>{brl(b.assist.faturamentoOs)}</b></li>
                  <li>Ticket médio: <b>{brl(b.assist.ticketMedio)}</b></li>
                  <li>Esquecidos: <b>{b.assist.esquecidos}</b></li>
                  <li>Tarefas: <b>{b.assist.tarefas.length}</b></li>
                </ul>
              ) : <Vazio texto="Disponível para o dono da loja." />}
            </Bloco>
          </div>
        </>
      )}
    </div>
  );
}

function Financeiro({ irPara }: { irPara: (a: string) => void }) {
  const p = usePeriodo("mes");
  // "Este mês" vai até o último dia: contas a pagar e a receber vencem até o fim do mês
  const periodo: Intervalo = p.preset === "mes" ? { de: p.i.de, ate: iso(new Date(Number(p.i.de.slice(0, 4)), Number(p.i.de.slice(5, 7)), 0)) } : p.i;
  const { dados, erro, recarregar } = usePorPeriodo(async (x) => {
    const [resumo, lanc] = await Promise.all([api.resumoPeriodo(x.de, x.ate), api.lancamentosPeriodo(x.de, x.ate)]);
    return { resumo, lanc } as { resumo: Resumo; lanc: Lancamento[] };
  }, periodo);
  const r = dados?.resumo;
  const lanc = dados?.lanc ?? [];
  const pago = (l: Lancamento) => l.pago ?? true;
  const dias = diasDe(periodo);
  const abertos = lanc.filter((l) => !pago(l)).sort((a, c) => a.data.localeCompare(c.data));
  const hoje = hojeISO();
  return (
    <div className="grid gap-4">
      <Cabecalho titulo="Resumo financeiro" sub="Contas, recebimentos e caixa do período">
        <div className="grid justify-items-end gap-2">
          <div className="flex flex-wrap items-center justify-end gap-2">
            <CalendarDays size={16} className="text-gray-400" aria-hidden />
            <select aria-label="Período financeiro" className="h-10 rounded-xl text-sm" value={p.preset} onChange={(e) => p.setPreset(e.target.value as Preset)}>
              {(["mes", "mesPassado", "proximoMes", "ano"] as Preset[]).map((o) => <option key={o} value={o}>{NOMES_PRESET[o]}</option>)}
            </select>
            <button className="btn btn-line !min-h-10 !px-3" aria-label="Atualizar resumo financeiro" onClick={recarregar}><RefreshCw size={14} /></button>
            <button className="btn btn-line !min-h-10 !text-sm" onClick={() => irPara("financeiro")}>Abrir Financeiro</button>
          </div>
          <p className="text-xs text-gray-500">{br(periodo.de)} a {br(periodo.ate)} · Horário de Brasília</p>
        </div>
      </Cabecalho>
      {!r ? <Carregando erro={erro} /> : (
        <>
          <ul className="grid gap-3 sm:grid-cols-3 xl:grid-cols-6">
            <Cartao titulo="A receber" valor={brl(r.aReceber ?? 0)} nota={`${lanc.filter((l) => l.tipo === "ENTRADA" && !pago(l)).length} conta(s) vencem no período`} Icone={Wallet} rodape="Contas a receber" onClick={() => irPara("financeiro")} />
            <Cartao titulo="A pagar" valor={brl(r.aPagar ?? 0)} nota={`${lanc.filter((l) => l.tipo === "SAIDA" && !pago(l)).length} conta(s) vencem no período`} Icone={Wallet} cor="bg-red-100 text-red-700" rodape="Contas a pagar" onClick={() => irPara("financeiro")} />
            <Cartao titulo="Recebido" valor={brl(r.entradas)} nota="Entradas baixadas no período" Icone={CircleDollarSign} cor="bg-emerald-100 text-emerald-700" />
            <Cartao titulo="Pago" valor={brl(r.saidas)} nota="Saídas baixadas no período" Icone={CircleDollarSign} cor="bg-red-100 text-red-700" />
            <Cartao titulo="Resultado" valor={brl(r.saldo)} nota="Recebido menos pago" Icone={TrendingUp} />
            <Cartao titulo="Contas vencidas" valor={String(r.atrasadas ?? 0)} nota="em aberto com vencimento antes de hoje (todas)" Icone={Clock} cor="bg-amber/30 text-[#5b3d00]" />
          </ul>
          <Bloco titulo="Fluxo de caixa" sub="Entradas e saídas pelo vencimento no período (pagas e em aberto)">
            {lanc.length === 0 ? <Vazio texto="Fluxo ainda sem movimentos. Os lançamentos aparecerão aqui." /> : (
              <BarrasPorDia dias={dias} series={[
                { nome: "Entradas", cor: "bg-emerald-500", valores: dias.map((dd) => lanc.filter((l) => l.tipo === "ENTRADA" && l.data === dd).reduce((t, l) => t + l.valor, 0)) },
                { nome: "Saídas", cor: "bg-red-500", valores: dias.map((dd) => lanc.filter((l) => l.tipo === "SAIDA" && l.data === dd).reduce((t, l) => t + l.valor, 0)) },
              ]} />
            )}
          </Bloco>
          <div className="grid gap-4 lg:grid-cols-2">
            <Bloco titulo="Próximos vencimentos" sub="Contas em aberto no período" acao={<Link texto="Ver todas" ir={() => irPara("financeiro")} />}>
              {abertos.length === 0 ? <Vazio texto="Nenhuma conta em aberto vence neste período." /> : (
                <ul className="grid gap-1.5">{abertos.slice(0, 8).map((l) => (
                  <li key={l.id} className="flex justify-between gap-2 text-sm">
                    <span>{formatarData(l.data)} · {l.descricao}{l.data < hoje && <span className="ml-1 text-xs font-semibold text-red-600">vencida</span>}</span>
                    <span className={`tabular-nums ${l.tipo === "SAIDA" ? "text-red-600" : "text-emerald-700"}`}>{l.tipo === "SAIDA" ? "−" : "+"}{brl(l.valor)}</span>
                  </li>
                ))}</ul>
              )}
            </Bloco>
            <Bloco titulo="Últimos lançamentos" sub="Movimentos do período" acao={<Link texto="Ver todos" ir={() => irPara("financeiro")} />}>
              {lanc.length === 0 ? <Vazio texto="Nenhum lançamento neste período." /> : (
                <ul className="grid gap-1.5">{lanc.slice(0, 8).map((l) => (
                  <li key={l.id} className="flex justify-between gap-2 text-sm"><span>{formatarData(l.data)} · {l.descricao}</span><span className={`tabular-nums ${l.tipo === "SAIDA" ? "text-red-600" : "text-emerald-700"}`}>{l.tipo === "SAIDA" ? "−" : "+"}{brl(l.valor)}</span></li>
                ))}</ul>
              )}
            </Bloco>
          </div>
        </>
      )}
    </div>
  );
}

function Whats({ b, irPara }: { b: Base; irPara: (a: string) => void }) {
  const p = usePeriodo("7d");
  const { dados: w, erro, recarregar } = usePorPeriodo<PainelWhatsapp>((i) => api.painelWhatsapp(i.de, i.ate), p.i);
  const m = b.metricas;
  const dias = w?.porDia.map((d) => d.dia) ?? [];
  const tempo = (s: number | null) => s == null ? "—" : s < 60 ? `${s} s` : s < 3600 ? `${Math.round(s / 60)} min` : `${(s / 3600).toFixed(1)} h`;
  return (
    <div className="grid gap-4">
      <Cabecalho titulo="Painel do atendimento" sub="Conversas do WhatsApp da loja, sem os testes do simulador">
        <div className="grid justify-items-end gap-2">
          <button className="btn btn-line !min-h-10 !text-sm" onClick={() => irPara("chat")}>Abrir WhatsApp</button>
          <SeletorPeriodo p={p} rotulo="Período do atendimento" opcoes={["7d", "15d", "30d", "mes", "mesPassado", "custom"]} recarregar={recarregar} />
        </div>
      </Cabecalho>
      {!w ? <Carregando erro={erro} /> : (
        <>
          <ul className="grid gap-3 sm:grid-cols-3 xl:grid-cols-6">
            <Cartao titulo="Conversas atendidas" valor={String(w.conversas)} nota="com mensagem no período" Icone={MessageCircle} />
            <Cartao titulo="Mensagens recebidas" valor={String(w.recebidas)} nota="dos clientes" Icone={MessageCircle} cor="bg-emerald-100 text-emerald-700" />
            <Cartao titulo="Mensagens enviadas" valor={String(w.enviadas)} nota="pela agente e pela equipe" Icone={MessageCircle} />
            <Cartao titulo="Clientes respondidos" valor={w.clientesQueEscreveram ? `${Math.round((w.respondidas * 100) / w.clientesQueEscreveram)}%` : "—"} nota={`${w.respondidas} de ${w.clientesQueEscreveram}`} Icone={Users} />
            <Cartao titulo="1ª resposta (média)" valor={tempo(w.primeiraRespostaMediaSeg)} nota="da mensagem do cliente à resposta" Icone={Clock} />
            <Cartao titulo="Aguardando resposta" valor={String(w.aguardando)} nota="clientes sem resposta no período" Icone={Clock} cor="bg-amber/30 text-[#5b3d00]" rodape="Abrir WhatsApp" onClick={() => irPara("chat")} />
          </ul>
          <div className="grid gap-4 lg:grid-cols-2">
            <Bloco titulo="Mensagens por dia" sub="Recebidas dos clientes e enviadas pela loja">
              <BarrasPorDia dias={dias} series={[
                { nome: "Recebidas", cor: "bg-emerald-500", valores: w.porDia.map((d) => d.recebidas) },
                { nome: "Enviadas", cor: "bg-brand", valores: w.porDia.map((d) => d.enviadas) },
              ]} />
            </Bloco>
            <Bloco titulo="Conversas por dia" sub="Conversas com mensagens no dia">
              <BarrasPorDia dias={dias} series={[{ nome: "Conversas", cor: "bg-violet-500", valores: w.porDia.map((d) => d.conversas) }]} />
            </Bloco>
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <Bloco titulo="Atendimento por dia">
              <div className="max-h-80 overflow-y-auto">
                <table className="w-full text-sm">
                  <thead className="sticky top-0 bg-white text-left text-xs text-gray-500"><tr><th className="py-1 font-normal">Dia</th><th className="py-1 text-right font-normal">Conversas</th><th className="py-1 text-right font-normal">Recebidas</th><th className="py-1 text-right font-normal">Enviadas</th></tr></thead>
                  <tbody>{[...w.porDia].reverse().map((d) => (
                    <tr key={d.dia} className="border-t border-line"><td className="py-1.5">{br(d.dia).slice(0, 5)}</td><td className="py-1.5 text-right tabular-nums">{d.conversas}</td><td className="py-1.5 text-right tabular-nums">{d.recebidas}</td><td className="py-1.5 text-right tabular-nums">{d.enviadas}</td></tr>
                  ))}</tbody>
                </table>
              </div>
            </Bloco>
            <Bloco titulo="Agente de IA" sub="Últimos 30 dias" acao={<Link texto="Abrir automações" ir={() => irPara("agente")} />}>
              {!m ? <Vazio texto="Disponível para o dono da loja." /> : (
                <ul className="grid grid-cols-2 gap-2 text-sm">
                  <li>Conversas: <b>{m.conversas}</b></li>
                  <li>Agendamentos: <b>{m.agendamentos}</b> ({m.percentualAgendamento}%)</li>
                  <li>Passou para a equipe: <b>{m.passagensParaEquipe}</b></li>
                  <li>Custo da IA: <b>US$ {Number(m.custoTotalUsd ?? 0).toFixed(2)}</b></li>
                </ul>
              )}
            </Bloco>
          </div>
        </>
      )}
    </div>
  );
}

function BaseRotina({ b, irPara }: { b: Base; irPara: (a: string) => void }) {
  const p = usePeriodo("mes");
  const ant = anterior(p.i);
  const { abertos, colunas, todos } = cardsDe(b.quadro);
  const hoje = hojeISO();
  const so = b.clientes.filter((c) => c.tipo !== "FORNECEDOR");
  const novos = so.filter((c) => dentro(c.criadoEm, p.i)).length;
  const novosAntes = so.filter((c) => dentro(c.criadoEm, ant)).length;
  const movimento = todos.filter((c) => dentro(c.atualizadoEm, p.i)).length;
  const movimentoAntes = todos.filter((c) => dentro(c.atualizadoEm, ant)).length;
  const retornos = so.filter((c) => c.proximoContato && c.proximoContato < hoje);
  const semResp = abertos.filter((c) => !c.responsavel).length;
  const esfriando = abertos.filter((c) => Date.now() - new Date(c.atualizadoEm).getTime() > 14 * DIA).length;
  const concluidas = b.feitas.filter((t) => dentro(t.concluidaEm, p.i)).length;
  const concluidasAntes = b.feitas.filter((t) => dentro(t.concluidaEm, ant)).length;
  const atrasadas = b.tarefas.filter((t) => t.prazo && t.prazo < hoje).length;
  const paraHoje = b.tarefas.filter((t) => t.prazo === hoje).length;
  const mes = new Date().getMonth() + 1;
  const aniversariantes = so.filter((c) => c.nascimento && Number(c.nascimento.slice(5, 7)) === mes).sort((a, c) => (a.nascimento ?? "").slice(8).localeCompare((c.nascimento ?? "").slice(8)));
  const origens = new Map<string, number>();
  for (const c of so.filter((x) => dentro(x.criadoEm, p.i))) origens.set(c.origem || "Não informada", (origens.get(c.origem || "Não informada") ?? 0) + 1);
  const atencao = [
    { n: retornos.length, t: "Retornos vencidos", s: "Clientes com próximo contato antes de hoje" },
    { n: semResp, t: "Leads sem responsável", s: "A IA atende, mas ninguém da equipe assumiu" },
    { n: esfriando, t: "Leads esfriando", s: "Sem contato há mais de 14 dias" },
    { n: abertos.filter((c) => c.aguardandoHumano).length, t: "Aguardando a equipe", s: "A agente pediu apoio" },
    { n: b.lembretes.length, t: "Garantias a avisar", s: "Vencendo em breve" },
  ];
  return (
    <div className="grid gap-4">
      <Cabecalho titulo="Base e rotina" sub="Como está a base de leads e clientes e o ritmo da equipe">
        <SeletorPeriodo p={p} rotulo="Período da base" opcoes={["semana", "7d", "mes", "30d", "trimestre", "ano"]} extra={`comparado com ${br(ant.de)} a ${br(ant.ate)}`} />
      </Cabecalho>
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Cartao titulo="Leads no funil" valor={String(abertos.length)} nota="ativos em negociação" rodape="Posição atual" Icone={Users} />
        <Cartao titulo="Leads com movimento" valor={String(movimento)} nota="conversas no período" rodape={comparado(movimento, movimentoAntes)} Icone={TrendingUp} />
        <Cartao titulo="Clientes" valor={String(so.length)} nota="Carteira de clientes" rodape="Abrir clientes" onClick={() => irPara("clientes")} Icone={Users} cor="bg-emerald-100 text-emerald-700" />
        <Cartao titulo="Novos clientes" valor={String(novos)} nota="Cadastrados no período" rodape={comparado(novos, novosAntes)} Icone={Users} cor="bg-emerald-100 text-emerald-700" />
      </ul>
      <div className="grid gap-4 lg:grid-cols-2">
        <Bloco titulo="Leads por etapa" sub="Leads ativos no funil · posição atual" acao={<Link texto="Ver leads" ir={() => irPara("atendimentos")} />}>
          {abertos.length === 0 ? <Vazio texto="Nenhum lead ativo no funil." /> : (
            <ul className="grid gap-1.5">{colunas.filter((c) => !GANHO.test(c.nome) && !PERDA.test(c.nome) && c.cards.length).map((c) => {
              const pct = Math.round((c.cards.length * 100) / abertos.length);
              return <li key={c.id} className="grid gap-1 text-sm"><span className="flex justify-between"><span>{c.nome}</span><span className="tabular-nums text-gray-500">{c.cards.length}</span></span><span className="h-1.5 rounded-full bg-black/5"><span className="block h-1.5 rounded-full bg-brand" style={{ width: `${pct}%` }} /></span></li>;
            })}</ul>
          )}
        </Bloco>
        <Bloco titulo="Origem dos novos clientes" sub={`${novos} cliente(s) novo(s) no período`}>
          {origens.size === 0 ? <Vazio texto="Nenhum cliente novo no período." /> : (
            <ul className="grid gap-1.5">{[...origens.entries()].sort((a, c) => c[1] - a[1]).map(([o, n]) => <li key={o} className="flex justify-between text-sm"><span>{o}</span><span className="tabular-nums text-gray-500">{n}</span></li>)}</ul>
          )}
        </Bloco>
        <Bloco titulo="Pontos de atenção" sub="Posição atual da base">
          {atencao.every((a) => a.n === 0) && <p className="text-sm font-semibold text-emerald-700">Tudo em dia</p>}
          <ul className="grid gap-2 text-sm">
            {atencao.map((a) => <li key={a.t} className="flex justify-between gap-2"><span>{a.t}<br /><span className="text-xs text-gray-500">{a.s}</span></span><b className="tabular-nums">{a.n}</b></li>)}
          </ul>
        </Bloco>
        <Bloco titulo="Rotina da equipe" sub={`${concluidas} tarefa(s) concluída(s) no período`} acao={<Link texto="Abrir tarefas" ir={() => irPara("lembretes")} />}>
          <ul className="grid grid-cols-2 gap-3 text-sm">
            <li className="grid"><span className="text-xs text-gray-500">Tarefas concluídas</span><b className="text-xl tabular-nums">{concluidas}</b><span className="text-xs text-gray-500">{comparado(concluidas, concluidasAntes)}</span></li>
            <li className="grid"><span className="text-xs text-gray-500">Tarefas atrasadas</span><b className="text-xl tabular-nums">{atrasadas}</b><span className="text-xs text-gray-500">Posição atual</span></li>
            <li className="grid"><span className="text-xs text-gray-500">Para hoje</span><b className="text-xl tabular-nums">{paraHoje}</b><span className="text-xs text-gray-500">{b.tarefas.length} em aberto no total</span></li>
            <li className="grid"><span className="text-xs text-gray-500">Garantias a avisar</span><b className="text-xl tabular-nums">{b.lembretes.length}</b><span className="text-xs text-gray-500">vencendo em breve</span></li>
          </ul>
        </Bloco>
        <Bloco titulo={`Aniversariantes de ${new Date().toLocaleDateString("pt-BR", { month: "long" })}`} sub="Clientes com data de nascimento" acao={<Link texto="Abrir clientes" ir={() => irPara("clientes")} />}>
          {aniversariantes.length === 0 ? <Vazio texto="Nenhum aniversariante neste mês." /> : (
            <ul className="grid gap-1.5">{aniversariantes.slice(0, 10).map((c) => <li key={c.id} className="flex justify-between text-sm"><span>{c.nome}</span><span className="text-gray-500">dia {c.nascimento!.slice(8, 10)}</span></li>)}</ul>
          )}
        </Bloco>
      </div>
    </div>
  );
}

function MeuDia({ b, irPara }: { b: Base; irPara: (a: string) => void }) {
  const { abertos, todos } = cardsDe(b.quadro);
  const h = new Date().getHours();
  const saudacao = h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
  const nome = b.eu?.nome.split(" ")[0] ?? "";
  const hoje = hojeISO();
  const em7 = new Date(Date.now() + 7 * DIA).toISOString().slice(0, 10);
  const aguardando = todos.filter((c) => c.naoLida);
  const parados = abertos.filter((c) => Date.now() - new Date(c.atualizadoEm).getTime() > 7 * DIA);
  const tarefasHoje = b.tarefas.filter((t) => t.prazo === hoje);
  const atrasadas = b.tarefas.filter((t) => t.prazo && t.prazo < hoje);
  const proximas = [
    ...b.tarefas.filter((t) => t.prazo && t.prazo > hoje && t.prazo <= em7).map((t) => ({ id: "t" + t.id, data: t.prazo!, texto: t.titulo + (t.clienteNome ? ` · ${t.clienteNome}` : "") })),
    ...b.ordens.filter((o) => o.dataPrevista && o.dataPrevista > hoje && o.dataPrevista <= em7 && o.status !== "ENTREGUE").map((o) => ({ id: "o" + o.id, data: o.dataPrevista!, texto: `${o.numero} · ${o.cliente} (prazo da OS)` })),
  ].sort((a, c) => a.data.localeCompare(c.data));
  const semPrimeiroContato = abertos.filter((c) => c.naoLida && !c.responsavel && Date.now() - new Date(c.atualizadoEm).getTime() < 7 * DIA);
  const meta = metaFaturamento(b.metas);
  const { dados: resumo } = usePorPeriodo((i) => api.resumoPeriodo(i.de, i.ate), intervalo("mes"));
  const osPendentes = b.assist?.tarefas ?? [];
  const nada = aguardando.length + tarefasHoje.length + atrasadas.length + osPendentes.length === 0;
  return (
    <div className="grid gap-4">
      <div>
        <h2 className="text-2xl font-bold">{saudacao}, {nome}</h2>
        <p className="text-sm capitalize text-gray-500">{new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" })}</p>
        <p className="mt-1 text-sm text-gray-500">{nada ? "Nada pendente por enquanto. Bom momento para avançar as oportunidades." : "Veja o que precisa da sua atenção hoje."}</p>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <Cartao titulo="Tarefas de hoje" valor={String(tarefasHoje.length)} nota={atrasadas.length ? `${atrasadas.length} atrasada(s)` : "Nada atrasado"} Icone={CalendarDays} rodape="Abrir tarefas" onClick={() => irPara("lembretes")} />
        <Cartao titulo="Leads novos (7 dias)" valor={String(todos.filter((c) => Date.now() - new Date(c.atualizadoEm).getTime() < 7 * DIA).length)} nota={semPrimeiroContato.length ? `${semPrimeiroContato.length} sem contato da equipe` : "Todos já atendidos"} Icone={Users} />
        <Cartao titulo="Oportunidades em aberto" valor={brl(abertos.reduce((t, c) => t + (c.valor ?? 0), 0))} nota={`${abertos.length} em aberto`} Icone={Target} rodape="Abrir CRM" onClick={() => irPara("atendimentos")} />
        <Cartao titulo="Meta do mês" valor={meta && resumo ? `${Math.min(100, Math.round((resumo.entradas * 100) / Math.max(1, meta.alvo)))}%` : "—"} nota={meta ? `${brl(resumo?.entradas ?? 0)} de ${brl(meta.alvo)}` : "Sem meta definida"} Icone={TrendingUp} rodape={meta ? "Ver metas" : "Definir meta"} onClick={() => irPara("metas")} />
        <Cartao titulo="WhatsApp aguardando" valor={String(aguardando.length)} nota={aguardando.length ? "conversas com mensagem nova" : "Nenhuma conversa aguardando"} Icone={MessageCircle} cor="bg-emerald-100 text-emerald-700" rodape="Abrir WhatsApp" onClick={() => irPara("chat")} />
      </ul>
      <div className="grid gap-4 lg:grid-cols-2">
        <Bloco titulo="Para hoje" acao={<Link texto="Abrir tarefas" ir={() => irPara("lembretes")} />}>
          {tarefasHoje.length + atrasadas.length + osPendentes.length === 0 ? <Vazio texto="Nada pendente para hoje." /> : (
            <ul className="grid gap-1.5 text-sm">
              {atrasadas.map((t) => <li key={"a" + t.id} className="flex justify-between gap-2"><span>{t.titulo}</span><span className="text-xs font-semibold text-red-600">atrasada · {formatarData(t.prazo!)}</span></li>)}
              {tarefasHoje.map((t) => <li key={"h" + t.id} className="flex justify-between gap-2"><span>{t.titulo}</span><span className="text-xs text-gray-500">{t.prioridade}</span></li>)}
              {osPendentes.slice(0, 6).map((t) => <li key={"o" + t.ordemId} className="flex justify-between gap-2"><span className="font-bold">{t.numero}</span><span className="text-gray-500">{t.texto}</span></li>)}
            </ul>
          )}
        </Bloco>
        <Bloco titulo="Próximos compromissos" sub="Tarefas e prazos de OS nos próximos 7 dias" acao={<Link texto="Ver agenda" ir={() => irPara("lembretes")} />}>
          {proximas.length === 0 ? <Vazio texto="Nenhum compromisso nos próximos 7 dias." /> : (
            <ul className="grid gap-1.5">{proximas.slice(0, 8).map((x) => <li key={x.id} className="flex justify-between gap-2 text-sm"><span>{x.texto}</span><span className="text-gray-500">{formatarData(x.data)}</span></li>)}</ul>
          )}
        </Bloco>
        <Bloco titulo="Leads aguardando a equipe" sub="Mensagem nova e ninguém da equipe assumiu" acao={<Link texto="Ver leads" ir={() => irPara("atendimentos")} />}>
          {semPrimeiroContato.length === 0 ? <Vazio texto="Todos os leads já receberam atenção da equipe." /> : (
            <ul className="grid gap-1.5">{semPrimeiroContato.slice(0, 6).map((c) => <li key={c.id} className="text-sm">{c.nome} · <span className="text-gray-500">{c.coluna}</span></li>)}</ul>
          )}
        </Bloco>
        <Bloco titulo="Oportunidades paradas há 7+ dias" acao={<Link texto="Abrir CRM" ir={() => irPara("atendimentos")} />}>
          {parados.length === 0 ? <Vazio texto="Nenhuma oportunidade parada." /> : (
            <ul className="grid gap-1.5">{parados.slice(0, 6).map((c) => <li key={c.id} className="text-sm">{c.nome} · <span className="text-gray-500">{c.coluna}</span></li>)}</ul>
          )}
        </Bloco>
        <Bloco titulo="Conversas aguardando você" acao={<Link texto="Abrir WhatsApp" ir={() => irPara("chat")} />}>
          {aguardando.length === 0 ? <Vazio texto="Nenhuma conversa aguardando sua resposta." /> : (
            <ul className="grid gap-1.5">{aguardando.slice(0, 6).map((c) => <li key={c.id} className="text-sm">{c.nome}</li>)}</ul>
          )}
        </Bloco>
        <Bloco titulo="Garantias para avisar" acao={<Link texto="Ver tarefas" ir={() => irPara("lembretes")} />}>
          {b.lembretes.length === 0 ? <Vazio texto="Nenhuma garantia perto de vencer." /> : (
            <ul className="grid gap-1.5">{b.lembretes.slice(0, 6).map((l) => <li key={l.garantiaId} className="flex justify-between gap-2 text-sm"><span>{l.clienteNome}</span><span className="text-gray-500">vence {formatarData(l.fim)}</span></li>)}</ul>
          )}
        </Bloco>
      </div>
    </div>
  );
}
