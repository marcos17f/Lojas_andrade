"use client";

import { useCallback, useEffect, useState } from "react";
import { dados as api } from "@/lib/dados";
import { brl } from "@/lib/datas";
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
import { Aviso, Campo, inputCls, msgErro } from "./ui";

const EDITAVEL: StatusOrdem[] = ["RECEBIDO", "ORCAMENTO", "RECUSADO", "AGUARDANDO_APROVACAO"];
// mudanças diretas pelo botão; enviar, aprovar e entregar têm fluxo próprio
const POR_BOTAO: StatusOrdem[] = ["EM_CONSERTO", "PRONTO", "ORCAMENTO"];

export const COR_STATUS: Record<StatusOrdem, string> = {
  RECEBIDO: "bg-slate-100 text-slate-800",
  ORCAMENTO: "bg-amber/30 text-[#5b3d00]",
  AGUARDANDO_APROVACAO: "bg-orange-100 text-orange-900",
  APROVADO: "bg-sky text-brand-dark",
  RECUSADO: "bg-red-100 text-red-900",
  EM_CONSERTO: "bg-violet-100 text-violet-900",
  PRONTO: "bg-emerald-100 text-emerald-900",
  ENTREGUE: "bg-emerald-600 text-white",
};

function rascunhoDe(d: DetalheOrdem): OpcaoEntrada[] {
  if (d.opcoes.length === 0) return [{ nome: "Opção 1", prazoDias: 1, garantiaDias: 90, itens: [] }];
  return d.opcoes.map((o) => ({
    nome: o.nome,
    prazoDias: o.prazoDias,
    garantiaDias: o.garantiaDias,
    itens: o.itens.map((i) => ({ tipo: i.tipo, produtoId: i.produtoId, servicoId: i.servicoId, quantidade: i.quantidade, valorUnitario: i.valorUnitario })),
  }));
}

function precoDoItem(i: ItemOpcaoEntrada, produtos: Produto[], servicos: Servico[]): number {
  if (i.valorUnitario != null) return i.valorUnitario;
  if (i.tipo === "PECA") return produtos.find((p) => p.id === i.produtoId)?.preco ?? 0;
  return servicos.find((s) => s.id === i.servicoId)?.preco ?? 0;
}

/** Editor das opções do orçamento: cada opção com peças do estoque e serviços, prazo e garantia. */
function EditorOrcamento({ inicial, produtos, servicos, salvar }: { inicial: OpcaoEntrada[]; produtos: Produto[]; servicos: Servico[]; salvar: (o: OpcaoEntrada[]) => Promise<void> }) {
  const [ops, setOps] = useState(inicial);
  const mudar = (i: number, o: Partial<OpcaoEntrada>) => setOps(ops.map((x, k) => (k === i ? { ...x, ...o } : x)));
  const mudarItem = (i: number, j: number, it: Partial<ItemOpcaoEntrada>) =>
    mudar(i, { itens: ops[i].itens.map((x, k) => (k === j ? { ...x, ...it } : x)) });
  const ativos = servicos.filter((s) => s.ativo);

  return (
    <div className="grid gap-3">
      {ops.map((op, i) => {
        const total = op.itens.reduce((t, it) => t + precoDoItem(it, produtos, servicos) * it.quantidade, 0);
        return (
          <fieldset key={i} className="grid gap-3 rounded-2xl border border-line p-3">
            <legend className="px-1 text-sm font-bold">Opção {i + 1}</legend>
            <div className="grid gap-2 sm:grid-cols-[1fr_90px_90px]">
              <Campo rotulo="Nome (ex.: Tela original)"><input className={inputCls} value={op.nome} onChange={(e) => mudar(i, { nome: e.target.value })} /></Campo>
              <Campo rotulo="Prazo (dias)"><input className={inputCls} inputMode="numeric" value={op.prazoDias} onChange={(e) => mudar(i, { prazoDias: Number(e.target.value.replace(/\D/g, "") || 0) })} /></Campo>
              <Campo rotulo="Garantia (dias)"><input className={inputCls} inputMode="numeric" value={op.garantiaDias} onChange={(e) => mudar(i, { garantiaDias: Number(e.target.value.replace(/\D/g, "") || 0) })} /></Campo>
            </div>
            <ul className="grid gap-2">
              {op.itens.map((it, j) => (
                <li key={j} className="grid gap-2 rounded-xl bg-sky/50 p-2 sm:grid-cols-[100px_1fr_70px_110px_auto] sm:items-end">
                  <Campo rotulo="Tipo">
                    <select className={inputCls} value={it.tipo} onChange={(e) => mudarItem(i, j, { tipo: e.target.value as "PECA" | "SERVICO", produtoId: null, servicoId: null, valorUnitario: null })}>
                      <option value="PECA">Peça</option>
                      <option value="SERVICO">Serviço</option>
                    </select>
                  </Campo>
                  <Campo rotulo={it.tipo === "PECA" ? "Peça do estoque" : "Serviço"}>
                    {it.tipo === "PECA" ? (
                      <select className={inputCls} value={it.produtoId ?? ""} onChange={(e) => mudarItem(i, j, { produtoId: Number(e.target.value), valorUnitario: null })}>
                        <option value="">Escolha…</option>
                        {produtos.map((p) => <option key={p.id} value={p.id}>{p.nome} · {brl(p.preco)}</option>)}
                      </select>
                    ) : (
                      <select className={inputCls} value={it.servicoId ?? ""} onChange={(e) => mudarItem(i, j, { servicoId: Number(e.target.value), valorUnitario: null })}>
                        <option value="">Escolha…</option>
                        {ativos.map((s) => <option key={s.id} value={s.id}>{s.nome} · {brl(s.preco)}</option>)}
                      </select>
                    )}
                  </Campo>
                  <Campo rotulo="Qtd"><input className={inputCls} inputMode="numeric" value={it.quantidade} onChange={(e) => mudarItem(i, j, { quantidade: Math.max(1, Number(e.target.value.replace(/\D/g, "") || 1)) })} /></Campo>
                  <Campo rotulo="Valor un. (R$)">
                    <input className={inputCls} inputMode="decimal" value={precoDoItem(it, produtos, servicos)}
                      onChange={(e) => mudarItem(i, j, { valorUnitario: Number(e.target.value.replace(",", ".")) || 0 })} />
                  </Campo>
                  <button type="button" className="min-h-12 px-2 text-sm font-bold text-red-700 underline" onClick={() => mudar(i, { itens: op.itens.filter((_, k) => k !== j) })}>remover</button>
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn btn-line !min-h-10 !text-sm" onClick={() => mudar(i, { itens: [...op.itens, { tipo: "PECA", quantidade: 1 }] })}>+ Peça</button>
                <button type="button" className="btn btn-line !min-h-10 !text-sm" onClick={() => mudar(i, { itens: [...op.itens, { tipo: "SERVICO", quantidade: 1 }] })}>+ Serviço</button>
                {ops.length > 1 && <button type="button" className="text-sm font-bold text-red-700 underline" onClick={() => setOps(ops.filter((_, k) => k !== i))}>remover opção</button>}
              </div>
              <p className="font-bold tabular-nums">Total: {brl(total)}</p>
            </div>
          </fieldset>
        );
      })}
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-line" onClick={() => setOps([...ops, { nome: `Opção ${ops.length + 1}`, prazoDias: 1, garantiaDias: 90, itens: [] }])}>+ Outra opção</button>
        <button type="button" className="btn btn-blue" onClick={() => salvar(ops)}>Salvar orçamento</button>
      </div>
    </div>
  );
}

function Fotos({ d, tipo, mudou, acao }: { d: DetalheOrdem; tipo: "ENTRADA" | "SAIDA"; mudou: () => void; acao: (fn: () => Promise<unknown>, ok?: string) => Promise<boolean> }) {
  const lista = d.fotos.filter((f) => f.tipo === tipo);
  return (
    <div className="grid gap-2">
      <p className="text-sm font-bold">Fotos de {tipo === "ENTRADA" ? "entrada" : "saída"} ({lista.length}/10)</p>
      <div className="flex flex-wrap gap-2">
        {lista.map((f) => (
          <figure key={f.id} className="relative">
            {/* eslint-disable-next-line @next/next/no-img-element -- foto do próprio sistema, servida pela API */}
            <img src={api.urlFoto(d.ordem.id, f.id)} alt={`Foto de ${tipo === "ENTRADA" ? "entrada" : "saída"}`} className="size-24 rounded-xl object-cover ring-1 ring-line" />
            <button type="button" aria-label="Apagar foto" className="absolute right-1 top-1 grid size-7 place-items-center rounded-full bg-black/60 text-xs text-white"
              onClick={() => acao(() => api.apagarFoto(d.ordem.id, f.id)).then(mudou)}>✕</button>
          </figure>
        ))}
        {lista.length < 10 && (
          <label className="grid size-24 cursor-pointer place-items-center rounded-xl border-2 border-dashed border-line text-center text-xs font-bold text-ink/60">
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

/** Tudo de uma OS: situação, fotos, orçamento em opções, envio ao cliente, decisão, entrega, recibo, pagamento e nota. */
export function OrdemDetalhe({ ordemId, fechar, mudou }: { ordemId: number; fechar: () => void; mudou: () => void }) {
  const [d, setD] = useState<DetalheOrdem | null>(null);
  const [produtos, setProdutos] = useState<Produto[]>([]);
  const [servicos, setServicos] = useState<Servico[]>([]);
  const [editando, setEditando] = useState(false);
  const [forma, setForma] = useState<FormaPagamento>("PIX");
  const [erro, setErro] = useState("");
  const [ok, setOk] = useState("");
  const [ocupado, setOcupado] = useState(false);

  const carregar = useCallback(() => {
    api.detalheOrdem(ordemId).then((x) => { setD(x); setErro(""); }).catch((e) => setErro(msgErro(e)));
  }, [ordemId]);

  useEffect(() => {
    carregar();
    api.produtos().then((p) => setProdutos(p.filter((x) => x.ativo))).catch(() => undefined);
    api.servicos().then(setServicos).catch(() => undefined);
  }, [carregar]);

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && fechar();
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [fechar]);

  const acao = useCallback(async (fn: () => Promise<unknown>, sucesso = ""): Promise<boolean> => {
    setErro("");
    setOk("");
    setOcupado(true);
    try {
      await fn();
      setOk(sucesso);
      carregar();
      mudou();
      return true;
    } catch (x) {
      setErro(msgErro(x));
      return false;
    } finally {
      setOcupado(false);
    }
  }, [carregar, mudou]);

  async function copiar(texto: string, aviso: string) {
    try {
      await navigator.clipboard.writeText(texto);
      setOk(aviso);
    } catch {
      setErro("Não deu para copiar. Selecione o link e copie.");
    }
  }

  const o = d?.ordem;
  const editavel = o ? EDITAVEL.includes(o.status) : false;
  const proximos = o ? PODE_IR[o.status].filter((s) => POR_BOTAO.includes(s)) : [];

  return (
    <>
      <div className="fixed inset-0 z-40 bg-black/40" onClick={fechar} aria-hidden />
      <aside role="dialog" aria-label={o ? `Ordem ${o.numero}` : "Ordem de serviço"} className="fixed inset-y-0 right-0 z-50 flex w-full max-w-[680px] flex-col bg-white shadow-2xl">
        <header className="flex items-start justify-between gap-3 border-b border-line p-4">
          <div className="min-w-0">
            <h2 className="font-display text-xl leading-tight">{o ? `${o.numero} · ${o.cliente ?? "Cliente"}` : "Carregando…"}</h2>
            {o && <p className="text-sm text-ink/70 [overflow-wrap:anywhere]">{o.aparelho} · {o.defeito}</p>}
            {o && <span className={`mt-1 inline-block rounded-full px-2.5 py-0.5 text-xs font-bold ${COR_STATUS[o.status]}`}>{NOME_STATUS[o.status]}</span>}
          </div>
          <button onClick={fechar} aria-label="Fechar" className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-black/5 text-xl">✕</button>
        </header>

        <div className="grid min-h-0 flex-1 content-start gap-5 overflow-y-auto p-4">
          <Aviso texto={erro} />
          <Aviso tipo="ok" texto={ok} />
          {d && o && (
            <>
              {proximos.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {proximos.map((s) => (
                    <button key={s} className="btn btn-line !min-h-11" disabled={ocupado}
                      onClick={() => acao(() => api.statusDaOrdem(o.id, s), s === "PRONTO" ? "Marcada como pronta. O cliente é avisado pelo WhatsApp." : `Movida para ${NOME_STATUS[s]}.`)}>
                      {s === "ORCAMENTO" ? "Reabrir orçamento" : `${NOME_STATUS[s]} →`}
                    </button>
                  ))}
                </div>
              )}

              <section className="grid gap-3">
                <h3 className="font-display text-lg">Fotos do aparelho</h3>
                <Fotos d={d} tipo="ENTRADA" mudou={carregar} acao={acao} />
                {["PRONTO", "ENTREGUE", "EM_CONSERTO", "APROVADO"].includes(o.status) && <Fotos d={d} tipo="SAIDA" mudou={carregar} acao={acao} />}
              </section>

              <section className="grid gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-lg">Orçamento</h3>
                  {editavel && !editando && <button className="btn btn-line !min-h-10 !text-sm" onClick={() => setEditando(true)}>{d.opcoes.length ? "Editar opções" : "Montar orçamento"}</button>}
                </div>
                {editando ? (
                  <EditorOrcamento inicial={rascunhoDe(d)} produtos={produtos} servicos={servicos}
                    salvar={async (ops) => { if (await acao(() => api.salvarOpcoes(o.id, ops), "Orçamento salvo.")) setEditando(false); }} />
                ) : d.opcoes.length === 0 ? (
                  <p className="text-sm text-ink/60">Nenhuma opção ainda.</p>
                ) : (
                  <ul className="grid gap-2 sm:grid-cols-2">
                    {d.opcoes.map((op) => (
                      <li key={op.id} className={`grid gap-2 rounded-2xl p-3 ring-1 ${op.aprovada ? "bg-emerald-50 ring-emerald-300" : "ring-line"}`}>
                        <p className="flex items-center justify-between gap-2 font-bold">{op.nome}{op.aprovada && <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[11px] text-white">Aprovada</span>}</p>
                        <ul className="text-sm text-ink/75">
                          {op.itens.map((i) => <li key={i.id} className="flex justify-between gap-2"><span>{i.quantidade > 1 ? `${i.quantidade}× ` : ""}{i.descricao}</span><span className="tabular-nums">{brl(i.total)}</span></li>)}
                        </ul>
                        <p className="text-xs text-ink/60">Prazo {op.prazoDias} dia(s) · garantia {op.garantiaDias} dias</p>
                        <p className="text-lg font-bold tabular-nums">{brl(op.total)}</p>
                        {["ORCAMENTO", "AGUARDANDO_APROVACAO"].includes(o.status) && (
                          <button className="btn btn-line !min-h-10 !text-sm" disabled={ocupado} onClick={() => acao(() => api.decidirOrdem(o.id, op.id, true), "Aprovado no balcão.")}>Cliente aprovou esta</button>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
                {!editando && ["ORCAMENTO", "AGUARDANDO_APROVACAO"].includes(o.status) && d.opcoes.length > 0 && (
                  <div className="grid gap-2 rounded-2xl bg-sky/60 p-3">
                    <div className="flex flex-wrap gap-2">
                      <button className="btn btn-blue !min-h-11" disabled={ocupado} onClick={() => acao(() => api.enviarAprovacao(o.id), "Orçamento enviado. O cliente recebe o link pelo WhatsApp.")}>
                        {o.status === "AGUARDANDO_APROVACAO" ? "Reenviar para aprovação" : "Enviar para aprovação"}
                      </button>
                      <button className="btn btn-line !min-h-11" onClick={() => copiar(d.linkPublico, "Link do cliente copiado.")}>Copiar link do cliente</button>
                      <a className="btn btn-line !min-h-11" href={d.linkPublico} target="_blank" rel="noreferrer">Ver como o cliente vê</a>
                    </div>
                    {o.status === "AGUARDANDO_APROVACAO" && (
                      <button className="justify-self-start text-sm font-bold text-red-700 underline" disabled={ocupado} onClick={() => acao(() => api.decidirOrdem(o.id, null, false), "Recusa registrada.")}>Cliente recusou</button>
                    )}
                  </div>
                )}
              </section>

              {o.status === "PRONTO" && (
                <section className="grid gap-3 rounded-2xl bg-emerald-50 p-3 ring-1 ring-emerald-200">
                  <h3 className="font-display text-lg">Entregar e receber</h3>
                  <p className="text-sm">Total: <b className="tabular-nums">{brl(o.total)}</b>. Anexe a foto de saída acima, se quiser.</p>
                  <Campo rotulo="Forma de pagamento">
                    <select className={inputCls} value={forma} onChange={(e) => setForma(e.target.value as FormaPagamento)}>
                      {FORMAS_PAGAMENTO_OS.map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}
                    </select>
                  </Campo>
                  <button className="btn btn-blue" disabled={ocupado} onClick={() => acao(() => api.entregarOrdem(o.id, forma), "Entregue. Estoque, financeiro e garantia atualizados.")}>Entregar e gerar recibo</button>
                </section>
              )}

              {d.linkRecibo && (
                <section className="flex flex-wrap items-center gap-2 rounded-2xl bg-sky/60 p-3">
                  <h3 className="w-full font-display text-lg">Recibo</h3>
                  <a className="btn btn-blue !min-h-11" href={d.linkRecibo} target="_blank" rel="noreferrer">Abrir / imprimir</a>
                  <a className="btn btn-line !min-h-11" href={`https://wa.me/?text=${encodeURIComponent(`Seu recibo da ${o.numero}: ${d.linkRecibo}`)}`} target="_blank" rel="noreferrer">Enviar no WhatsApp</a>
                  <button className="btn btn-line !min-h-11" onClick={() => copiar(d.linkRecibo!, "Link do recibo copiado.")}>Copiar link</button>
                </section>
              )}

              <section className="grid gap-2">
                <h3 className="font-display text-lg">Pagamento online e nota</h3>
                <p className="text-xs text-ink/60">Sem provedor contratado, funcionam em modo <b>simulado</b>: nada é cobrado nem emitido de verdade.</p>
                <div className="flex flex-wrap gap-2">
                  {o.status !== "ENTREGUE" && o.total > 0 && <button className="btn btn-line !min-h-10 !text-sm" disabled={ocupado} onClick={() => acao(() => api.gerarLinkPagamento(o.id), "Link de pagamento gerado (simulado).")}>Gerar link de pagamento</button>}
                  {o.status === "ENTREGUE" && <button className="btn btn-line !min-h-10 !text-sm" disabled={ocupado} onClick={() => acao(() => api.emitirNota(o.id), "Nota registrada (simulada).")}>Emitir nota de serviço</button>}
                </div>
                {d.pagamentos.map((p, i) => <p key={i} className="text-xs [overflow-wrap:anywhere]">Link ({p.provedor.toLowerCase()}): {p.url} · {brl(p.valor)} · {p.situacao.toLowerCase()}</p>)}
                {d.notas.map((n, i) => <p key={i} className="text-xs">Nota ({n.provedor.toLowerCase()}): {n.numero ?? "sem número"} · {n.situacao.toLowerCase()}</p>)}
              </section>

              {d.condicoes && (
                <section className="grid gap-1">
                  <h3 className="font-display text-lg">Condições</h3>
                  <p className="whitespace-pre-wrap text-sm text-ink/70">{d.condicoes}</p>
                </section>
              )}

              <section className="grid gap-2">
                <h3 className="font-display text-lg">Linha do tempo</h3>
                {d.eventos.length === 0 && <p className="text-sm text-ink/60">Sem movimentações ainda.</p>}
                <ol className="grid gap-1 border-l-2 border-line pl-3">
                  {d.eventos.map((e, i) => <li key={i} className="text-sm"><span className="text-ink/50">{hora(e.em)}</span> · {e.texto}</li>)}
                </ol>
              </section>
            </>
          )}
        </div>
      </aside>
    </>
  );
}
