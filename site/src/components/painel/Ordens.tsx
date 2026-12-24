"use client";

import { useCallback, useEffect, useState } from "react";
import { dados as api } from "@/lib/dados";
import { brl } from "@/lib/datas";
import { NOME_STATUS, type Aparelho, type Cliente, type Ordem, type StatusOrdem, type UnidadeLoja } from "@/lib/tipos";
import { ComoUsar } from "./Ajuda";
import { OrdemPagina } from "./OrdemPagina";
import { Aviso, Campo, Carregando, Painel, Titulo, inputCls, msgErro, useCarregar } from "./ui";

function NovaOrdem({ depois }: { depois: (id: number) => void }) {
  const [q, setQ] = useState("");
  const [achados, setAchados] = useState<Cliente[]>([]);
  const [cliente, setCliente] = useState<Cliente | null>(null);
  const [aparelhos, setAparelhos] = useState<Aparelho[]>([]);
  const [aparelhoId, setAparelhoId] = useState(0);
  const [marca, setMarca] = useState("");
  const [modelo, setModelo] = useState("");
  const [defeito, setDefeito] = useState("");
  const [erro, setErro] = useState("");
  const [unidades, setUnidades] = useState<UnidadeLoja[]>([]);
  const [unidadeId, setUnidadeId] = useState<number | null>(null);
  useEffect(() => {
    api.unidades().then((u) => {
      const ativas = u.filter((x) => x.ativa);
      setUnidades(ativas);
      setUnidadeId(ativas[0]?.id ?? null);
    }).catch(() => undefined);
  }, []);

  async function escolher(c: Cliente) {
    setCliente(c);
    setAchados([]);
    setErro("");
    try {
      const a = await api.aparelhos(c.id);
      setAparelhos(a);
      setAparelhoId(a[0]?.id ?? 0);
    } catch (x) {
      setErro(msgErro(x));
    }
  }

  async function abrir(e: React.FormEvent) {
    e.preventDefault();
    setErro("");
    try {
      let id = aparelhoId;
      if (!id) id = (await api.criarAparelho(cliente!.id, { marca, modelo })).id;
      const nova = await api.abrirOrdem({ clienteId: cliente!.id, aparelhoId: id, defeito, unidadeId });
      setCliente(null);
      setQ("");
      setDefeito("");
      setMarca("");
      setModelo("");
      depois(nova.id);
    } catch (x) {
      setErro(msgErro(x));
    }
  }

  return (
    <Painel titulo="Nova ordem de serviço">
      <Campo rotulo="Cliente">
        <input
          className={inputCls}
          value={cliente ? cliente.nome : q}
          placeholder="Buscar por nome ou telefone (cadastre em Clientes)"
          onChange={async (e) => {
            setCliente(null);
            setQ(e.target.value);
            setAchados(e.target.value.trim().length >= 2 ? await api.clientes(e.target.value).catch(() => []) : []);
          }}
        />
      </Campo>
      {!cliente && achados.length > 0 && (
        <ul className="grid gap-1">
          {achados.slice(0, 5).map((c) => (
            <li key={c.id}>
              <button type="button" className="min-h-11 w-full rounded-lg bg-sky px-3 text-left text-sm" onClick={() => escolher(c)}>
                {c.nome}
              </button>
            </li>
          ))}
        </ul>
      )}
      {cliente && (
        <form onSubmit={abrir} className="grid gap-3">
          <Campo rotulo="Aparelho">
            <select className={inputCls} value={aparelhoId} onChange={(e) => setAparelhoId(Number(e.target.value))}>
              {aparelhos.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.marca} {a.modelo}
                </option>
              ))}
              <option value={0}>Outro aparelho (novo)</option>
            </select>
          </Campo>
          {aparelhoId === 0 && (
            <div className="grid gap-3 sm:grid-cols-2">
              <Campo rotulo="Marca">
                <input className={inputCls} value={marca} onChange={(e) => setMarca(e.target.value)} required />
              </Campo>
              <Campo rotulo="Modelo">
                <input className={inputCls} value={modelo} onChange={(e) => setModelo(e.target.value)} required />
              </Campo>
            </div>
          )}
          {unidades.length > 1 && (
            <Campo rotulo="Loja">
              <select className={inputCls} value={unidadeId ?? ""} onChange={(e) => setUnidadeId(Number(e.target.value))}>
                {unidades.map((u) => <option key={u.id} value={u.id}>{u.nome}</option>)}
              </select>
            </Campo>
          )}
          <Campo rotulo="Defeito relatado">
            <textarea className={`${inputCls} min-h-24 py-3`} value={defeito} onChange={(e) => setDefeito(e.target.value)} required />
          </Campo>
          <Aviso texto={erro} />
          <button className="btn btn-blue">Abrir ordem</button>
        </form>
      )}
    </Painel>
  );
}

const COLUNAS: StatusOrdem[] = ["RECEBIDO", "ORCAMENTO", "AGUARDANDO_APROVACAO", "APROVADO", "EM_CONSERTO", "PRONTO", "ENTREGUE", "RECUSADO"];
const ABERTAS: StatusOrdem[] = ["RECEBIDO", "ORCAMENTO", "AGUARDANDO_APROVACAO", "APROVADO", "EM_CONSERTO", "PRONTO"];
const COR_BARRA: Record<StatusOrdem, string> = {
  RECEBIDO: "bg-slate-400",
  ORCAMENTO: "bg-amber",
  AGUARDANDO_APROVACAO: "bg-orange-500",
  APROVADO: "bg-brand",
  RECUSADO: "bg-red-600",
  EM_CONSERTO: "bg-violet-600",
  PRONTO: "bg-emerald-500",
  ENTREGUE: "bg-emerald-700",
};
const DIA = 86_400_000;
const OK_KEY = "os-retirada-ok";

function diasDesde(iso?: string | null): number {
  if (!iso) return 0;
  return Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / DIA));
}
const hoje0 = () => new Date(new Date().toDateString()).getTime();
const dia = (iso?: string | null) => (iso ? new Date(`${iso.slice(0, 10)}T00:00:00`).getTime() : null);
const mesAtualNome = () => new Date().toLocaleDateString("pt-BR", { month: "long" });

/** Números do topo e da "Visão geral para decidir", calculados das OS da lista. */
function indicadores(ordens: Ordem[]) {
  const h = hoje0();
  const abertas = ordens.filter((o) => ABERTAS.includes(o.status));
  const prev = (o: Ordem) => dia(o.dataPrevista);
  const atrasadas = abertas.filter((o) => o.status !== "PRONTO" && prev(o) !== null && prev(o)! < h);
  const vencem48 = abertas.filter((o) => o.status !== "PRONTO" && prev(o) !== null && prev(o)! >= h && prev(o)! <= h + 2 * DIA);
  const noMes = (iso?: string | null) => !!iso && iso.slice(0, 7) === new Date().toISOString().slice(0, 7);
  const entreguesMes = ordens.filter((o) => o.status === "ENTREGUE" && noMes(o.entregueEm));
  const faturamento = entreguesMes.reduce((t, o) => t + o.total, 0);
  const limite90 = Date.now() - 90 * DIA;
  const decididas = ordens.filter((o) => o.decididaEm && new Date(o.decididaEm).getTime() >= limite90);
  const aprovadas = decididas.filter((o) => o.status !== "RECUSADO");
  const terminadas = ordens.filter((o) => o.dataTermino && o.decididaEm && new Date(o.dataTermino).getTime() >= limite90);
  const tempoMedio = terminadas.length
    ? Math.round(terminadas.reduce((t, o) => t + (new Date(o.dataTermino!).getTime() - new Date(o.decididaEm!).getTime()) / DIA, 0) / terminadas.length)
    : 0;
  const comPrazo = terminadas.filter((o) => o.dataPrevista);
  const noPrazo = comPrazo.filter((o) => dia(o.dataTermino)! <= dia(o.dataPrevista)!);
  const porResponsavel = new Map<string, { abertas: number; atrasadas: number; valor: number }>();
  for (const o of abertas) {
    const k = o.tecnico || "Sem responsável";
    const r = porResponsavel.get(k) ?? { abertas: 0, atrasadas: 0, valor: 0 };
    r.abertas++;
    r.valor += o.total;
    if (atrasadas.includes(o)) r.atrasadas++;
    porResponsavel.set(k, r);
  }
  return {
    abertas,
    atrasadas,
    vencem48,
    aguardandoCliente: ordens.filter((o) => o.status === "AGUARDANDO_APROVACAO" || o.status === "PRONTO"),
    emExecucao: ordens.filter((o) => o.status === "APROVADO" || o.status === "EM_CONSERTO"),
    entreguesMes,
    faturamento,
    aprovadosPct: decididas.length ? Math.round((aprovadas.length * 100) / decididas.length) : 0,
    aprovadosTxt: `${aprovadas.length} de ${decididas.length} em 90 dias`,
    tempoMedio,
    terminadas: terminadas.length,
    noPrazoPct: comPrazo.length ? Math.round((noPrazo.length * 100) / comPrazo.length) : 0,
    noPrazoTxt: `${noPrazo.length} OS com prazo`,
    aReceber: ordens.filter((o) => o.status === "PRONTO").reduce((t, o) => t + o.total, 0),
    esperandoResposta: ordens.filter((o) => o.status === "AGUARDANDO_APROVACAO").length,
    porResponsavel: [...porResponsavel.entries()].sort((a, b) => b[1].abertas - a[1].abertas),
  };
}

function Cartao({ rotulo, valor, icone, cor }: { rotulo: string; valor: string; icone: string; cor: string }) {
  return (
    <li className="card flex items-center gap-3 p-4">
      <span aria-hidden className={`grid size-9 shrink-0 place-items-center rounded-xl text-sm ${cor}`}>{icone}</span>
      <span className="grid">
        <span className="text-xs text-ink/60">{rotulo}</span>
        <span className="font-display text-xl tabular-nums">{valor}</span>
      </span>
    </li>
  );
}

function Metrica({ rotulo, valor, nota }: { rotulo: string; valor: string; nota: string }) {
  return (
    <div className="grid gap-0.5">
      <span className="text-xs text-ink/60">{rotulo}</span>
      <span className="font-display text-xl tabular-nums">{valor}</span>
      <span className="text-xs text-ink/50">{nota}</span>
    </div>
  );
}

function lerOk(): number[] {
  try {
    return JSON.parse(localStorage.getItem(OK_KEY) ?? "[]");
  } catch {
    return [];
  }
}

/** Lista das OS no layout do balcão: aviso de retirada, cartões de números, visão geral por situação e responsável, lista ou quadro. */
export function Ordens() {
  const carregar = useCallback(async () => {
    const [ordens, esquecidas] = await Promise.all([api.ordens(), api.esquecidas().catch(() => [] as Ordem[])]);
    return { ordens, esquecidas };
  }, []);
  const { dados, erro, recarregar } = useCarregar(carregar);
  const [aberta, setAberta] = useState<number | null>(null);
  const [aba, setAba] = useState<"ordens" | "painel">("ordens");
  const [modo, setModo] = useState<"lista" | "quadro">("lista");
  const [busca, setBusca] = useState("");
  const [situacao, setSituacao] = useState<"abertas" | "todas" | StatusOrdem>("abertas");
  const [visaoAberta, setVisaoAberta] = useState(true);
  const [nova, setNova] = useState(false);
  const [okRetirada, setOkRetirada] = useState<number[]>([]);
  const [msg, setMsg] = useState("");
  const [msgOk, setMsgOk] = useState("");
  useEffect(() => setOkRetirada(lerOk()), []);

  if (aberta !== null) return <OrdemPagina ordemId={aberta} voltar={() => { setAberta(null); recarregar(); }} mudou={recarregar} />;
  if (!dados) return <Carregando erro={erro} />;

  const ind = indicadores(dados.ordens);
  const termo = busca.trim().toLowerCase();
  const filtradas = dados.ordens
    .filter((o) => (situacao === "abertas" ? ABERTAS.includes(o.status) : situacao === "todas" ? true : o.status === situacao))
    .filter((o) => !termo || [o.numero, o.cliente, o.aparelho, o.defeito, o.tecnico].some((x) => x?.toLowerCase().includes(termo)))
    .sort((a, b) => b.id - a.id);
  const avisos = dados.esquecidas.filter((o) => !okRetirada.includes(o.id));
  const maxSituacao = Math.max(1, ...ABERTAS.map((s) => ind.abertas.filter((o) => o.status === s).length));

  function marcarOk(id: number) {
    const lista = [...okRetirada, id];
    setOkRetirada(lista);
    try {
      localStorage.setItem(OK_KEY, JSON.stringify(lista));
    } catch {
      // sem armazenamento: o aviso volta na próxima vez
    }
  }

  async function avisar(o: Ordem) {
    setMsg("");
    setMsgOk("");
    try {
      await api.avisarRetirada(o.id);
      setMsgOk(`Lembrete de retirada enviado para ${o.cliente ?? "o cliente"}.`);
    } catch (e) {
      setMsg(msgErro(e));
    }
  }

  function exportar() {
    const linhas = [["Número", "Cliente", "Aparelho", "Situação", "Responsável", "Previsão", "Valor"],
      ...filtradas.map((o) => [o.numero ?? "", o.cliente ?? "", o.aparelho ?? "", NOME_STATUS[o.status], o.tecnico ?? "", o.dataPrevista ?? "", o.total.toFixed(2).replace(".", ",")])];
    const csv = linhas.map((l) => l.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(";")).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([`﻿${csv}`], { type: "text/csv;charset=utf-8" }));
    a.download = `ordens-de-servico-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span aria-hidden className="grid size-11 place-items-center rounded-xl bg-sky text-xl">🔧</span>
          <div>
            <h1 className="font-display text-3xl leading-tight">Ordens de serviço</h1>
            <p className="text-sm text-ink/60">Abra, acompanhe por situação e prazo, envie e imprima as OS.</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <ComoUsar aba="ordens" acao={() => setNova(true)} />
          <button className="btn btn-line !min-h-10 !text-sm" onClick={recarregar}>↻ Atualizar</button>
          <button className="btn btn-line !min-h-10 !text-sm" onClick={exportar}>⇩ Exportar</button>
          <button className="btn btn-blue !min-h-10 !text-sm" onClick={() => setNova((v) => !v)}>+ Nova OS</button>
        </div>
      </div>

      <nav role="tablist" aria-label="Visão das ordens" className="flex gap-4 overflow-x-auto [&>*]:shrink-0 [&>*]:whitespace-nowrap border-b border-line">
        {([["ordens", "Ordens"], ["painel", "Painel"]] as const).map(([id, nome]) => (
          <button key={id} role="tab" aria-selected={aba === id} onClick={() => setAba(id)}
            className={`-mb-px border-b-2 px-1 pb-2 text-sm font-bold ${aba === id ? "border-brand text-brand" : "border-transparent text-ink/60"}`}>{nome}</button>
        ))}
      </nav>

      <Aviso texto={msg} />
      <Aviso tipo="ok" texto={msgOk} />
      {nova && <NovaOrdem depois={(id) => { setNova(false); recarregar(); setAberta(id); }} />}

      {avisos.length > 0 && (
        <section role="alert" className="grid gap-2 rounded-2xl bg-red-50 p-4 ring-1 ring-red-200">
          <p className="text-sm font-bold text-red-800">Retirada de equipamentos: {avisos.length} OS precisa{avisos.length > 1 ? "m" : ""} de aviso ao cliente</p>
          {avisos.map((o) => (
            <div key={o.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-red-200 pt-2 text-sm">
              <div>
                <p className="font-bold">{o.numero} · {o.cliente} · {o.aparelho}</p>
                <p className="text-xs text-red-800">Pronto há {diasDesde(o.situacaoDesde)} dias e ainda não retirado</p>
              </div>
              <div className="flex gap-2">
                <button className="btn btn-blue !min-h-10 !text-sm" onClick={() => avisar(o)}>Enviar mensagem</button>
                <button className="btn btn-line !min-h-10 !text-sm" onClick={() => marcarOk(o.id)}>✓ OK</button>
              </div>
            </div>
          ))}
        </section>
      )}

      {aba === "ordens" && (
        <>
          <ul className="grid gap-3 sm:grid-cols-3">
            <Cartao rotulo="Atrasadas" valor={String(ind.atrasadas.length)} icone="⚠" cor="bg-red-100 text-red-800" />
            <Cartao rotulo="Vencem em 48h" valor={String(ind.vencem48.length)} icone="⏱" cor="bg-amber/30 text-[#5b3d00]" />
            <Cartao rotulo="Aguardando cliente" valor={String(ind.aguardandoCliente.length)} icone="⌛" cor="bg-sky text-brand-dark" />
            <Cartao rotulo="Em execução" valor={String(ind.emExecucao.length)} icone="🛠" cor="bg-violet-100 text-violet-800" />
            <Cartao rotulo={`Concluídas em ${mesAtualNome()}`} valor={String(ind.entreguesMes.length)} icone="✓" cor="bg-emerald-100 text-emerald-800" />
            <Cartao rotulo={`Faturamento de ${mesAtualNome()}`} valor={brl(ind.faturamento)} icone="R$" cor="bg-emerald-100 text-emerald-800" />
          </ul>

          <section className="card grid gap-4 p-5">
            <button className="flex items-center justify-between gap-2 text-left" aria-expanded={visaoAberta} onClick={() => setVisaoAberta((v) => !v)}>
              <span className="flex flex-wrap items-center gap-2">
                <span className="font-display text-lg">Visão geral para decidir</span>
                {ind.atrasadas.length + avisos.length > 0 && (
                  <span className="rounded-full bg-amber/30 px-2 py-0.5 text-xs font-bold text-[#5b3d00]">⚠ {ind.atrasadas.length + avisos.length} pede{ind.atrasadas.length + avisos.length > 1 ? "m" : ""} atenção</span>
                )}
              </span>
              <span aria-hidden>{visaoAberta ? "▴" : "▾"}</span>
            </button>
            {visaoAberta && (
              <>
                <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-6">
                  <Metrica rotulo="Em aberto" valor={String(ind.abertas.length)} nota={brl(ind.abertas.reduce((t, o) => t + o.total, 0))} />
                  <Metrica rotulo="Orçamentos aprovados" valor={`${ind.aprovadosPct}%`} nota={ind.aprovadosTxt} />
                  <Metrica rotulo="Tempo médio de execução" valor={`${ind.tempoMedio} dias`} nota={`${ind.terminadas} concluídas em 90 dias`} />
                  <Metrica rotulo="Entregues no prazo" valor={`${ind.noPrazoPct}%`} nota={ind.noPrazoTxt} />
                  <Metrica rotulo="A receber das OS" valor={brl(ind.aReceber)} nota="prontas, ainda não retiradas" />
                  <Metrica rotulo="Recebido no mês" valor={brl(ind.faturamento)} nota={`${ind.entreguesMes.length} entregue(s)`} />
                </div>
                {ind.esperandoResposta > 0 && (
                  <button className="w-fit rounded-full border border-line px-3 py-1 text-xs font-bold" onClick={() => setSituacao("AGUARDANDO_APROVACAO")}>
                    {ind.esperandoResposta} orçamento{ind.esperandoResposta > 1 ? "s" : ""} esperando resposta do cliente
                  </button>
                )}
                <div className="grid gap-6 lg:grid-cols-2">
                  <div className="grid gap-2">
                    <p className="text-sm font-bold">OS em aberto por situação</p>
                    <ul className="grid gap-1.5">
                      {ABERTAS.map((s) => {
                        const da = ind.abertas.filter((o) => o.status === s);
                        return (
                          <li key={s} className="grid grid-cols-[150px_1fr_auto] items-center gap-2 text-sm">
                            <button className="flex items-center gap-2 text-left" onClick={() => setSituacao(s)}>
                              <span aria-hidden className={`size-2.5 rounded-full ${COR_BARRA[s]}`} />{NOME_STATUS[s]}
                            </button>
                            <span className="h-2 rounded-full bg-black/5"><span className={`block h-2 rounded-full ${COR_BARRA[s]}`} style={{ width: `${(da.length / maxSituacao) * 100}%` }} /></span>
                            <span className="text-xs tabular-nums text-ink/70">{da.length} · {brl(da.reduce((t, o) => t + o.total, 0))}</span>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                  <div className="grid content-start gap-2">
                    <p className="text-sm font-bold">Carga por responsável</p>
                    <table className="w-full text-sm">
                      <thead className="text-left text-xs text-ink/60">
                        <tr><th className="py-1 font-normal">Responsável</th><th className="py-1 text-right font-normal">Abertas</th><th className="py-1 text-right font-normal">Atrasadas</th><th className="py-1 text-right font-normal">Valor</th></tr>
                      </thead>
                      <tbody>
                        {ind.porResponsavel.length === 0 && <tr><td colSpan={4} className="py-2 text-ink/50">Nenhuma OS em aberto.</td></tr>}
                        {ind.porResponsavel.map(([nome, r]) => (
                          <tr key={nome} className="border-t border-line">
                            <td className="py-1.5">{nome}</td>
                            <td className="py-1.5 text-right tabular-nums">{r.abertas}</td>
                            <td className={`py-1.5 text-right tabular-nums ${r.atrasadas ? "font-bold text-red-700" : ""}`}>{r.atrasadas}</td>
                            <td className="py-1.5 text-right tabular-nums">{brl(r.valor)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}
          </section>
        </>
      )}

      <section className="card grid gap-3 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <input type="search" aria-label="Buscar OS" className={`${inputCls} !min-h-10 max-w-sm text-sm`} placeholder="Buscar cliente, aparelho, número ou responsável" value={busca} onChange={(e) => setBusca(e.target.value)} />
          <div role="group" aria-label="Modo de ver" className="flex rounded-xl ring-1 ring-line">
            {([["lista", "☰ Lista"], ["quadro", "▦ Quadro"]] as const).map(([id, nome]) => (
              <button key={id} aria-pressed={(aba === "painel" ? "quadro" : modo) === id} onClick={() => { setModo(id); if (id === "quadro") setAba("painel"); else setAba("ordens"); }}
                className={`min-h-10 px-3 text-sm font-bold ${(aba === "painel" ? "quadro" : modo) === id ? "bg-sky text-brand-dark" : "text-ink/60"} first:rounded-l-xl last:rounded-r-xl`}>{nome}</button>
            ))}
          </div>
          <select aria-label="Situação" className={`${inputCls} !min-h-10 !w-auto text-sm`} value={situacao} onChange={(e) => setSituacao(e.target.value as typeof situacao)}>
            <option value="abertas">Em aberto</option>
            <option value="todas">Todas as situações</option>
            {COLUNAS.map((s) => <option key={s} value={s}>{NOME_STATUS[s]}</option>)}
          </select>
        </div>

        {aba === "ordens" && modo === "lista" ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead className="text-left text-xs text-ink/60">
                <tr>
                  <th className="py-2 font-normal">Nº</th><th className="py-2 font-normal">Cliente</th><th className="py-2 font-normal">Equipamento</th>
                  <th className="py-2 font-normal">Situação</th><th className="py-2 font-normal">Responsável</th><th className="py-2 font-normal">Previsão</th>
                  <th className="py-2 text-right font-normal">Valor</th>
                </tr>
              </thead>
              <tbody>
                {filtradas.length === 0 && <tr><td colSpan={7} className="py-4 text-center text-ink/50">Nenhuma ordem com esse filtro.</td></tr>}
                {filtradas.map((o) => {
                  const atrasada = ind.atrasadas.includes(o);
                  return (
                    <tr key={o.id} className="cursor-pointer border-t border-line hover:bg-sky/40" onClick={() => setAberta(o.id)}>
                      <td className="py-2 font-bold"><button className="text-brand" onClick={() => setAberta(o.id)}>{o.numero}</button></td>
                      <td className="py-2">{o.cliente}</td>
                      <td className="py-2 text-ink/70">{o.aparelho}</td>
                      <td className="py-2"><span className="inline-flex items-center gap-1.5"><span aria-hidden className={`size-2 rounded-full ${COR_BARRA[o.status]}`} />{NOME_STATUS[o.status]}</span></td>
                      <td className="py-2 text-ink/70">{o.tecnico ?? "—"}</td>
                      <td className={`py-2 ${atrasada ? "font-bold text-red-700" : "text-ink/70"}`}>{o.dataPrevista ? new Date(`${o.dataPrevista}T00:00:00`).toLocaleDateString("pt-BR") : "—"}{atrasada && " · atrasada"}</td>
                      <td className="py-2 text-right tabular-nums">{brl(o.total)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="flex gap-3 overflow-x-auto pb-2">
            {COLUNAS.filter((c) => situacao === "todas" || (situacao === "abertas" ? ABERTAS.includes(c) : c === situacao)).map((st) => {
              const daColuna = filtradas.filter((o) => o.status === st);
              return (
                <section key={st} aria-label={NOME_STATUS[st]} className="min-w-[240px] flex-1 rounded-2xl bg-sky/40 p-3">
                  <h2 className="flex items-center justify-between gap-2 text-sm font-bold">
                    <span className="flex items-center gap-1.5"><span aria-hidden className={`size-2.5 rounded-full ${COR_BARRA[st]}`} />{NOME_STATUS[st]}</span>
                    <span className="rounded-full bg-white px-2 py-0.5 text-xs tabular-nums">{daColuna.length}</span>
                  </h2>
                  <ul className="mt-3 grid gap-2">
                    {daColuna.length === 0 && <li className="text-xs text-ink/50">Nenhuma ordem.</li>}
                    {daColuna.map((o) => {
                      const dias = diasDesde(o.situacaoDesde);
                      return (
                        <li key={o.id}>
                          <button className="grid w-full gap-1 rounded-2xl border border-line bg-white p-3 text-left text-sm hover:border-brand" onClick={() => setAberta(o.id)}>
                            <span className="font-bold [overflow-wrap:anywhere]">{o.numero} · {o.cliente ?? "Cliente"}</span>
                            <span className="text-ink/70 [overflow-wrap:anywhere]">{o.aparelho} · {o.defeito}</span>
                            <span className="flex justify-between gap-2 text-xs">
                              <span className="tabular-nums">{brl(o.total)}</span>
                              <span className={dias >= 3 && st !== "ENTREGUE" ? "font-bold text-red-700" : "text-ink/50"}>{dias === 0 ? "hoje" : `há ${dias} d`}</span>
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
