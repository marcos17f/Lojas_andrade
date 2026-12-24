"use client";

import { useCallback, useEffect, useState } from "react";
import { dados as api } from "@/lib/dados";
import { brl, formatarData } from "@/lib/datas";
import {
  FORMAS_PAGAMENTO_OS,
  NOME_STATUS,
  PODE_IR,
  type DetalheOrdem,
  type FormaPagamento,
  type ItemOpcaoEntrada,
  type OpcaoEntrada,
  type Produto,
  type Servico,
  type StatusOrdem,
} from "@/lib/tipos";
import { hora } from "./Atendimentos";
import { Aviso, inputCls, msgErro } from "./ui";

const EDITAVEL: StatusOrdem[] = ["RECEBIDO", "ORCAMENTO", "RECUSADO", "AGUARDANDO_APROVACAO"];
// mudanças diretas pelo botão; enviar, aprovar e entregar têm fluxo próprio
const POR_BOTAO: StatusOrdem[] = ["EM_CONSERTO", "PRONTO", "ORCAMENTO"];
const COR_STATUS: Record<StatusOrdem, string> = {
  RECEBIDO: "bg-slate-400",
  ORCAMENTO: "bg-amber",
  AGUARDANDO_APROVACAO: "bg-orange-500",
  APROVADO: "bg-brand",
  RECUSADO: "bg-red-600",
  EM_CONSERTO: "bg-violet-600",
  PRONTO: "bg-emerald-500",
  ENTREGUE: "bg-emerald-700",
};
const cel = "min-h-10 w-full rounded-lg border border-line bg-white px-2 text-sm";

function rascunhoDe(d: DetalheOrdem): OpcaoEntrada[] {
  if (d.opcoes.length === 0) return [{ nome: "Opção 1", explicacao: "", prazoDias: 1, garantiaDias: 90, itens: [] }];
  return d.opcoes.map((o) => ({
    nome: o.nome,
    explicacao: o.explicacao ?? "",
    prazoDias: o.prazoDias,
    garantiaDias: o.garantiaDias,
    itens: o.itens.map((i) => ({ tipo: i.tipo, produtoId: i.produtoId, servicoId: i.servicoId, quantidade: i.quantidade, valorUnitario: i.valorUnitario, desconto: i.desconto })),
  }));
}

function unitario(i: ItemOpcaoEntrada, produtos: Produto[], servicos: Servico[]): number {
  if (i.valorUnitario != null) return i.valorUnitario;
  if (i.tipo === "PECA") return produtos.find((p) => p.id === i.produtoId)?.preco ?? 0;
  return servicos.find((s) => s.id === i.servicoId)?.preco ?? 0;
}

const totalItem = (i: ItemOpcaoEntrada, p: Produto[], s: Servico[]) => Math.max(0, unitario(i, p, s) * i.quantidade - (i.desconto ?? 0));
const num = (v: string) => Number(v.replace(",", ".")) || 0;

function Secao({ titulo, children, acao }: { titulo: string; children: React.ReactNode; acao?: React.ReactNode }) {
  return (
    <section className="card grid gap-4 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-lg">{titulo}</h2>
        {acao}
      </div>
      {children}
    </section>
  );
}

function Rotulo({ texto, children, obrigatorio }: { texto: string; children: React.ReactNode; obrigatorio?: boolean }) {
  return (
    <label className="grid gap-1.5 text-xs font-bold text-ink/70">
      <span>{texto}{obrigatorio && <span className="text-red-600"> *</span>}</span>
      {children}
    </label>
  );
}

/** Tabela de peças ou de serviços de uma opção, como no orçamento em papel: descrição, qtd, valor, desconto e total. */
function TabelaItens({ tipo, itens, produtos, servicos, mudar, remover, adicionar, editavel }: {
  tipo: "PECA" | "SERVICO";
  itens: { item: ItemOpcaoEntrada; indice: number }[];
  produtos: Produto[];
  servicos: Servico[];
  mudar: (indice: number, it: Partial<ItemOpcaoEntrada>) => void;
  remover: (indice: number) => void;
  adicionar: () => void;
  editavel: boolean;
}) {
  const subtotal = itens.reduce((t, x) => t + totalItem(x.item, produtos, servicos), 0);
  return (
    <div className="grid gap-2">
      <p className="text-sm font-bold">{tipo === "PECA" ? "Peças" : "Serviços"}</p>
      <div className="overflow-x-auto rounded-xl ring-1 ring-line">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="bg-black/[0.03] text-left text-xs text-ink/60">
            <tr>
              <th className="w-8 px-2 py-2">#</th>
              <th className="px-2 py-2">Descrição</th>
              <th className="w-20 px-2 py-2">Qtd.</th>
              <th className="w-28 px-2 py-2">Preço unit.</th>
              <th className="w-28 px-2 py-2">Desconto</th>
              <th className="w-28 px-2 py-2 text-right">Total</th>
              {editavel && <th className="w-10" />}
            </tr>
          </thead>
          <tbody>
            {itens.length === 0 && (
              <tr><td colSpan={7} className="px-2 py-3 text-center text-xs text-ink/50">Nenhum{tipo === "PECA" ? "a peça" : " serviço"}.</td></tr>
            )}
            {itens.map(({ item, indice }, n) => (
              <tr key={indice} className="border-t border-line">
                <td className="px-2 py-1.5 text-ink/50">{n + 1}</td>
                <td className="px-2 py-1.5">
                  {editavel ? (
                    tipo === "PECA" ? (
                      <select aria-label="Peça" className={cel} value={item.produtoId ?? ""} onChange={(e) => mudar(indice, { produtoId: Number(e.target.value), valorUnitario: null })}>
                        <option value="">Escolha a peça…</option>
                        {produtos.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
                      </select>
                    ) : (
                      <select aria-label="Serviço" className={cel} value={item.servicoId ?? ""} onChange={(e) => mudar(indice, { servicoId: Number(e.target.value), valorUnitario: null })}>
                        <option value="">Escolha o serviço…</option>
                        {servicos.filter((s) => s.ativo).map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}
                      </select>
                    )
                  ) : (
                    (tipo === "PECA" ? produtos.find((p) => p.id === item.produtoId)?.nome : servicos.find((s) => s.id === item.servicoId)?.nome) ?? "—"
                  )}
                </td>
                <td className="px-2 py-1.5">
                  {editavel ? <input aria-label="Quantidade" className={cel} inputMode="numeric" value={item.quantidade} onChange={(e) => mudar(indice, { quantidade: Math.max(1, Number(e.target.value.replace(/\D/g, "") || 1)) })} /> : item.quantidade}
                </td>
                <td className="px-2 py-1.5">
                  {editavel ? <input aria-label="Preço unitário" className={cel} inputMode="decimal" value={unitario(item, produtos, servicos)} onChange={(e) => mudar(indice, { valorUnitario: num(e.target.value) })} /> : brl(unitario(item, produtos, servicos))}
                </td>
                <td className="px-2 py-1.5">
                  {editavel ? <input aria-label="Desconto" className={cel} inputMode="decimal" value={item.desconto ?? 0} onChange={(e) => mudar(indice, { desconto: num(e.target.value) })} /> : brl(item.desconto ?? 0)}
                </td>
                <td className="px-2 py-1.5 text-right font-bold tabular-nums">{brl(totalItem(item, produtos, servicos))}</td>
                {editavel && <td className="px-1"><button type="button" aria-label="Remover item" className="grid size-9 place-items-center rounded-lg text-red-700 hover:bg-red-50" onClick={() => remover(indice)}>✕</button></td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        {editavel ? <button type="button" className="font-bold text-brand" onClick={adicionar}>+ Nov{tipo === "PECA" ? "a peça" : "o serviço"}</button> : <span />}
        <span className="text-ink/70">Subtotal de {tipo === "PECA" ? "peças" : "serviços"} <b className="tabular-nums text-ink">{brl(subtotal)}</b></span>
      </div>
    </div>
  );
}

function Fotos({ d, tipo, acao }: { d: DetalheOrdem; tipo: "ENTRADA" | "SAIDA"; acao: (fn: () => Promise<unknown>, ok?: string) => Promise<boolean> }) {
  const lista = d.fotos.filter((f) => f.tipo === tipo);
  return (
    <div className="grid gap-2">
      <p className="text-sm font-bold">{tipo === "ENTRADA" ? "Entrada" : "Saída"} <span className="font-normal text-ink/50">({lista.length}/10)</span></p>
      <div className="flex flex-wrap gap-2">
        {lista.map((f) => (
          <figure key={f.id} className="relative">
            {/* eslint-disable-next-line @next/next/no-img-element -- foto do próprio sistema, servida pela API */}
            <img src={api.urlFoto(d.ordem.id, f.id)} alt={`Foto de ${tipo === "ENTRADA" ? "entrada" : "saída"}`} className="size-24 rounded-xl object-cover ring-1 ring-line" />
            <button type="button" aria-label="Apagar foto" className="absolute right-1 top-1 grid size-7 place-items-center rounded-full bg-black/60 text-xs text-white"
              onClick={() => acao(() => api.apagarFoto(d.ordem.id, f.id))}>✕</button>
          </figure>
        ))}
        {lista.length < 10 && (
          <label className="grid size-24 cursor-pointer place-items-center rounded-xl border-2 border-dashed border-line text-center text-xs font-bold text-ink/60 hover:border-brand">
            + Foto
            <input type="file" accept="image/jpeg,image/png,image/webp" capture="environment" className="sr-only"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (f) acao(() => api.enviarFoto(d.ordem.id, tipo, f), "Foto anexada.");
              }} />
          </label>
        )}
      </div>
    </div>
  );
}

/** A OS em página inteira, no fluxo do balcão: cliente, equipamento, recebimento, fotos, orçamento em opções, detalhes, entrega e histórico. */
export function OrdemPagina({ ordemId, voltar, mudou }: { ordemId: number; voltar: () => void; mudou: () => void }) {
  const [d, setD] = useState<DetalheOrdem | null>(null);
  const [produtos, setProdutos] = useState<Produto[]>([]);
  const [servicos, setServicos] = useState<Servico[]>([]);
  const [equipe, setEquipe] = useState<string[]>([]);
  const [ops, setOps] = useState<OpcaoEntrada[]>([]);
  const [aba, setAba] = useState(0);
  const [form, setForm] = useState({ tecnico: "", numeroSerie: "", defeito: "", observacoes: "" });
  const [forma, setForma] = useState<FormaPagamento>("PIX");
  const [erro, setErro] = useState("");
  const [ok, setOk] = useState("");
  const [ocupado, setOcupado] = useState(false);

  const aplicar = useCallback((x: DetalheOrdem) => {
    setD(x);
    setOps(rascunhoDe(x));
    setForm({ tecnico: x.dados.tecnico ?? "", numeroSerie: x.dados.numeroSerie ?? "", defeito: x.ordem.defeito, observacoes: x.dados.observacoes ?? "" });
  }, []);

  const carregar = useCallback(() => {
    api.detalheOrdem(ordemId).then((x) => { aplicar(x); setErro(""); }).catch((e) => setErro(msgErro(e)));
  }, [ordemId, aplicar]);

  useEffect(() => {
    carregar();
    api.produtos().then((p) => setProdutos(p.filter((x) => x.ativo))).catch(() => undefined);
    api.servicos().then(setServicos).catch(() => undefined);
    api.equipe().then((u) => setEquipe(u.filter((x) => x.ativo).map((x) => x.nome))).catch(() => undefined);
  }, [carregar]);

  async function acao(fn: () => Promise<unknown>, sucesso = ""): Promise<boolean> {
    setErro("");
    setOk("");
    setOcupado(true);
    try {
      const r = await fn();
      if (r && typeof r === "object" && "ordem" in r) aplicar(r as DetalheOrdem);
      else carregar();
      setOk(sucesso);
      mudou();
      return true;
    } catch (x) {
      setErro(msgErro(x));
      return false;
    } finally {
      setOcupado(false);
    }
  }

  async function copiar(texto: string, aviso: string) {
    try {
      await navigator.clipboard.writeText(texto);
      setOk(aviso);
    } catch {
      setErro("Não deu para copiar. Selecione o link e copie.");
    }
  }

  if (!d) {
    return (
      <div className="grid gap-3">
        <button className="justify-self-start text-sm font-bold text-brand" onClick={voltar}>← Ordens de serviço</button>
        {erro ? <Aviso texto={erro} /> : <p className="text-sm text-ink/60">Carregando…</p>}
      </div>
    );
  }

  const o = d.ordem;
  const editavel = EDITAVEL.includes(o.status);
  const proximos = PODE_IR[o.status].filter((s) => POR_BOTAO.includes(s));
  const atual = ops[aba] ?? ops[0];
  const indexados = (atual?.itens ?? []).map((item, indice) => ({ item, indice }));
  const subPecas = indexados.filter((x) => x.item.tipo === "PECA").reduce((t, x) => t + totalItem(x.item, produtos, servicos), 0);
  const subServicos = indexados.filter((x) => x.item.tipo === "SERVICO").reduce((t, x) => t + totalItem(x.item, produtos, servicos), 0);
  const mudarOp = (o2: Partial<OpcaoEntrada>) => setOps(ops.map((x, k) => (k === aba ? { ...x, ...o2 } : x)));
  const mudarItem = (i: number, it: Partial<ItemOpcaoEntrada>) => mudarOp({ itens: atual.itens.map((x, k) => (k === i ? { ...x, ...it } : x)) });
  const opcaoCompleta = (op: OpcaoEntrada) => op.itens.length > 0 && op.itens.every((i) => (i.tipo === "PECA" ? i.produtoId : i.servicoId));

  async function salvar(enviar: boolean) {
    if (editavel && ops.some((op) => !op.nome.trim())) return setErro("Dê um nome para cada opção.");
    const incompleta = editavel ? ops.find((op) => !opcaoCompleta(op)) : undefined;
    if (incompleta) return setErro(`A opção "${incompleta.nome.trim()}" está incompleta: adicione ao menos um item e escolha a peça ou o serviço.`);
    await acao(async () => {
      let r = await api.salvarDadosOrdem(o.id, { tecnico: form.tecnico || null, numeroSerie: form.numeroSerie || null, defeito: form.defeito, observacoes: form.observacoes || null });
      if (editavel) r = await api.salvarOpcoes(o.id, ops);
      if (enviar) r = await api.enviarAprovacao(o.id);
      return r;
    }, enviar ? "Salvo e enviado. O cliente recebe o link pelo WhatsApp." : "Ordem salva.");
  }

  const rodape = o.status !== "ENTREGUE";

  return (
    <div className="grid gap-4">
      <nav aria-label="Caminho" className="text-sm text-ink/60">
        <button className="font-bold text-brand" onClick={voltar}>Ordens de serviço</button> › {o.numero}
      </nav>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl">Ordem de serviço nº {o.id}</h1>
        <div className="flex flex-wrap gap-2">
          <a className="btn btn-line !min-h-11" href={d.linkPublico} target="_blank" rel="noreferrer">Ver como o cliente vê</a>
          <button className="btn btn-line !min-h-11" onClick={() => copiar(d.linkPublico, "Link do cliente copiado.")}>Copiar link</button>
        </div>
      </div>
      <Aviso texto={erro} />
      <Aviso tipo="ok" texto={ok} />

      <Secao titulo="Cliente">
        <div className="grid gap-3 sm:grid-cols-3">
          <Rotulo texto="Cliente" obrigatorio><p className="min-h-12 rounded-xl bg-black/[0.03] px-4 py-3 text-base font-normal text-ink">{o.cliente ?? "—"}</p></Rotulo>
          <Rotulo texto="Quem está atendendo">
            <input className={inputCls} list="equipe-os" value={form.tecnico} onChange={(e) => setForm({ ...form, tecnico: e.target.value })} placeholder="Nome do técnico" maxLength={80} />
            <datalist id="equipe-os">{equipe.map((n) => <option key={n} value={n} />)}</datalist>
          </Rotulo>
          <Rotulo texto="Situação">
            <p className="flex min-h-12 items-center gap-2 rounded-xl bg-black/[0.03] px-4 text-base font-normal text-ink">
              <span className={`size-2.5 rounded-full ${COR_STATUS[o.status]}`} aria-hidden /> {NOME_STATUS[o.status]}
            </p>
          </Rotulo>
        </div>
        {proximos.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {proximos.map((s) => (
              <button key={s} className="btn btn-line !min-h-10 !text-sm" disabled={ocupado}
                onClick={() => acao(() => api.statusDaOrdem(o.id, s), s === "PRONTO" ? "Marcada como pronta. O cliente é avisado pelo WhatsApp." : `Movida para ${NOME_STATUS[s]}.`)}>
                {s === "ORCAMENTO" ? "Reabrir orçamento" : `Mover para ${NOME_STATUS[s]}`}
              </button>
            ))}
          </div>
        )}
      </Secao>

      <Secao titulo="Equipamento e problema">
        <div className="grid gap-3 sm:grid-cols-2">
          <Rotulo texto="Equipamento (marca/modelo)"><p className="min-h-12 rounded-xl bg-black/[0.03] px-4 py-3 text-base font-normal text-ink">{o.aparelho ?? "—"}</p></Rotulo>
          <Rotulo texto="Número de série / IMEI">
            <input className={inputCls} value={form.numeroSerie} onChange={(e) => setForm({ ...form, numeroSerie: e.target.value })} maxLength={60} disabled={!rodape} />
          </Rotulo>
        </div>
        <Rotulo texto="Problema (o que o cliente relatou)" obrigatorio>
          <textarea className={`${inputCls} min-h-20 py-3`} value={form.defeito} onChange={(e) => setForm({ ...form, defeito: e.target.value })} maxLength={500} disabled={!rodape} />
        </Rotulo>
      </Secao>

      <Secao titulo="Observações de recebimento">
        <textarea aria-label="Observações de recebimento" className={`${inputCls} min-h-20 py-3`} value={form.observacoes} maxLength={1000} disabled={!rodape}
          placeholder="Ex.: com carregador e capa; tela riscada no canto; sem chip" onChange={(e) => setForm({ ...form, observacoes: e.target.value })} />
      </Secao>

      <Secao titulo="Fotos do aparelho">
        <div className="grid gap-4 sm:grid-cols-2">
          <Fotos d={d} tipo="ENTRADA" acao={acao} />
          {["APROVADO", "EM_CONSERTO", "PRONTO", "ENTREGUE"].includes(o.status) && <Fotos d={d} tipo="SAIDA" acao={acao} />}
        </div>
      </Secao>

      <Secao titulo="Orçamento com opções">
        <p className="-mt-2 text-xs text-ink/60">O cliente escolhe uma opção pelo link e aprova. Até lá, a OS usa a opção 1.</p>
        <div role="tablist" aria-label="Opções do orçamento" className="flex flex-wrap items-center gap-2">
          {ops.map((op, k) => {
            const total = op.itens.reduce((t, i) => t + totalItem(i, produtos, servicos), 0);
            const aprovada = d.opcoes[k]?.aprovada;
            return (
              <button key={k} role="tab" aria-selected={k === aba} onClick={() => setAba(k)}
                className={`min-h-10 rounded-full border-2 px-3 text-sm font-bold ${k === aba ? "border-brand bg-sky text-brand-dark" : "border-line bg-white"}`}>
                Opção {k + 1} <span className="font-normal tabular-nums">{brl(total)}</span>{aprovada && " ✓"}
              </button>
            );
          })}
          {editavel && (
            <>
              <button className="min-h-10 px-2 text-sm font-bold text-brand" onClick={() => { setOps([...ops, { nome: `Opção ${ops.length + 1}`, explicacao: "", prazoDias: 1, garantiaDias: 90, itens: [] }]); setAba(ops.length); }}>+ Adicionar opção {ops.length + 1}</button>
              <button className="min-h-10 px-2 text-sm font-bold text-ink/70" onClick={() => { setOps([...ops, { ...structuredClone(atual), nome: `${atual.nome} (cópia)` }]); setAba(ops.length); }}>Duplicar esta</button>
              {ops.length > 1 && <button className="min-h-10 px-2 text-sm font-bold text-red-700" onClick={() => { setOps(ops.filter((_, k) => k !== aba)); setAba(0); }}>Remover esta opção</button>}
            </>
          )}
        </div>
        {atual && (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              <Rotulo texto="Nome da opção (o cliente vê)">
                <input className={inputCls} value={atual.nome} onChange={(e) => mudarOp({ nome: e.target.value })} maxLength={80} disabled={!editavel} />
              </Rotulo>
              <Rotulo texto="Explicação curta (opcional)">
                <input className={inputCls} value={atual.explicacao ?? ""} onChange={(e) => mudarOp({ explicacao: e.target.value })} maxLength={200} disabled={!editavel}
                  placeholder="Ex.: mantém a peça original; garantia de 180 dias" />
              </Rotulo>
            </div>
            <TabelaItens tipo="PECA" itens={indexados.filter((x) => x.item.tipo === "PECA")} produtos={produtos} servicos={servicos} editavel={editavel}
              mudar={mudarItem} remover={(i) => mudarOp({ itens: atual.itens.filter((_, k) => k !== i) })}
              adicionar={() => mudarOp({ itens: [...atual.itens, { tipo: "PECA", quantidade: 1 }] })} />
            <TabelaItens tipo="SERVICO" itens={indexados.filter((x) => x.item.tipo === "SERVICO")} produtos={produtos} servicos={servicos} editavel={editavel}
              mudar={mudarItem} remover={(i) => mudarOp({ itens: atual.itens.filter((_, k) => k !== i) })}
              adicionar={() => mudarOp({ itens: [...atual.itens, { tipo: "SERVICO", quantidade: 1 }] })} />
          </>
        )}
        {["ORCAMENTO", "AGUARDANDO_APROVACAO"].includes(o.status) && d.opcoes.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 rounded-xl bg-sky/60 p-3 text-sm">
            <span className="font-bold">Cliente respondeu no balcão?</span>
            <button className="btn btn-line !min-h-10 !text-sm" disabled={ocupado} onClick={() => acao(() => api.decidirOrdem(o.id, d.opcoes[aba]?.id ?? d.opcoes[0].id, true), "Aprovado no balcão.")}>
              Aprovou a opção {aba + 1}
            </button>
            {o.status === "AGUARDANDO_APROVACAO" && (
              <button className="font-bold text-red-700 underline" disabled={ocupado} onClick={() => acao(() => api.decidirOrdem(o.id, null, false), "Recusa registrada.")}>Recusou</button>
            )}
          </div>
        )}
      </Secao>

      <Secao titulo="Detalhes da ordem de serviço">
        <p className="-mt-2 text-xs text-ink/60">Prazo em dias úteis (sábado e domingo não contam), a partir da aprovação.</p>
        <div className="grid gap-3 sm:grid-cols-3">
          <Rotulo texto="Número da OS"><p className="min-h-12 rounded-xl bg-black/[0.03] px-4 py-3 text-base font-normal text-ink">{o.numero}</p></Rotulo>
          <Rotulo texto="Data de entrada"><p className="min-h-12 rounded-xl bg-black/[0.03] px-4 py-3 text-base font-normal text-ink">{formatarData(d.dados.abertaEm.slice(0, 10))}</p></Rotulo>
          <Rotulo texto="Data prevista"><p className="min-h-12 rounded-xl bg-black/[0.03] px-4 py-3 text-base font-normal text-ink">{d.dados.dataPrevista ? formatarData(d.dados.dataPrevista) : "depois da aprovação"}</p></Rotulo>
          <Rotulo texto={`Prazo da opção ${aba + 1} (dias úteis)`}>
            <input className={inputCls} inputMode="numeric" value={atual?.prazoDias ?? 0} disabled={!editavel} onChange={(e) => mudarOp({ prazoDias: Number(e.target.value.replace(/\D/g, "") || 0) })} />
          </Rotulo>
          <Rotulo texto={`Garantia da opção ${aba + 1} (dias)`}>
            <input className={inputCls} inputMode="numeric" value={atual?.garantiaDias ?? 0} disabled={!editavel} onChange={(e) => mudarOp({ garantiaDias: Number(e.target.value.replace(/\D/g, "") || 0) })} />
          </Rotulo>
          <Rotulo texto="Data de término"><p className="min-h-12 rounded-xl bg-black/[0.03] px-4 py-3 text-base font-normal text-ink">{d.dados.dataTermino ? formatarData(d.dados.dataTermino.slice(0, 10)) : "—"}</p></Rotulo>
        </div>
      </Secao>

      {o.status === "PRONTO" && (
        <Secao titulo="Finalizar e receber no balcão">
          <p className="-mt-2 text-sm">Total: <b className="tabular-nums">{brl(o.total)}</b>. Anexe as fotos de saída acima, se quiser.</p>
          <div className="flex flex-wrap items-end gap-2">
            <Rotulo texto="Forma de pagamento">
              <select className={inputCls} value={forma} onChange={(e) => setForma(e.target.value as FormaPagamento)}>
                {FORMAS_PAGAMENTO_OS.map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}
              </select>
            </Rotulo>
            <button className="btn btn-blue" disabled={ocupado} onClick={() => acao(() => api.entregarOrdem(o.id, forma), "Entregue. Estoque, financeiro e garantia atualizados.")}>Entregar e gerar recibo</button>
          </div>
        </Secao>
      )}

      {d.linkRecibo && (
        <Secao titulo="Recibo">
          <div className="flex flex-wrap gap-2">
            <a className="btn btn-blue !min-h-11" href={d.linkRecibo} target="_blank" rel="noreferrer">Imprimir</a>
            <a className="btn btn-line !min-h-11" href={`https://wa.me/?text=${encodeURIComponent(`Seu recibo da ${o.numero}: ${d.linkRecibo}`)}`} target="_blank" rel="noreferrer">Enviar no WhatsApp</a>
            <button className="btn btn-line !min-h-11" onClick={() => copiar(d.linkRecibo!, "Link do recibo copiado.")}>Copiar link</button>
          </div>
        </Secao>
      )}

      <Secao titulo="Pagamento online e nota de serviço">
        <p className="-mt-2 text-xs text-ink/60">Sem provedor contratado, funcionam em modo <b>simulado</b>: nada é cobrado nem emitido de verdade.</p>
        <div className="flex flex-wrap gap-2">
          {o.status !== "ENTREGUE" && o.total > 0 && <button className="btn btn-line !min-h-10 !text-sm" disabled={ocupado} onClick={() => acao(() => api.gerarLinkPagamento(o.id), "Link de pagamento gerado (simulado).")}>Gerar link de pagamento</button>}
          {o.status === "ENTREGUE" && <button className="btn btn-line !min-h-10 !text-sm" disabled={ocupado} onClick={() => acao(() => api.emitirNota(o.id), "Nota registrada (simulada).")}>Emitir nota de serviço</button>}
        </div>
        {d.pagamentos.map((p, i) => <p key={i} className="text-xs [overflow-wrap:anywhere]">Link ({p.provedor.toLowerCase()}): {p.url} · {brl(p.valor)} · {p.situacao.toLowerCase()}</p>)}
        {d.notas.map((n, i) => <p key={i} className="text-xs">Nota ({n.provedor.toLowerCase()}): {n.numero ?? "sem número"} · {n.situacao.toLowerCase()}</p>)}
      </Secao>

      {d.condicoes && (
        <Secao titulo="Condições da ordem de serviço">
          <p className="-mt-2 whitespace-pre-wrap text-sm text-ink/70">{d.condicoes}</p>
        </Secao>
      )}

      <Secao titulo="Histórico de alterações">
        {d.eventos.length === 0 && <p className="-mt-2 text-sm text-ink/60">Sem movimentações ainda.</p>}
        <ol className="grid gap-1.5 border-l-2 border-line pl-3">
          {d.eventos.map((e, i) => <li key={i} className="text-sm"><span className="text-ink/50">{hora(e.em)}</span> · {e.texto}</li>)}
        </ol>
      </Secao>

      {rodape && (
        <div className="sticky bottom-0 z-30 -mx-1 rounded-t-2xl border-t border-line bg-white/95 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-4px_16px_rgba(0,0,0,0.06)] backdrop-blur">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-ink/70">
              Serviços <b className="tabular-nums text-ink">{brl(subServicos)}</b> · Peças <b className="tabular-nums text-ink">{brl(subPecas)}</b> · Total <b className="tabular-nums text-ink">{brl(subPecas + subServicos)}</b>
            </p>
            <div className="flex flex-wrap gap-2">
              <button className="btn btn-line !min-h-11" onClick={voltar}>Voltar</button>
              {editavel && <button className="btn btn-line !min-h-11" disabled={ocupado} onClick={() => salvar(true)}>Salvar e enviar para aprovação</button>}
              <button className="btn btn-blue !min-h-11" disabled={ocupado} onClick={() => salvar(false)}>{ocupado ? "Salvando…" : "Salvar"}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
