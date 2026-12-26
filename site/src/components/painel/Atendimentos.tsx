"use client";

import { Send } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { dados as api } from "@/lib/dados";
import { brl, formatarTelefone } from "@/lib/datas";
import type { CardKanban, ConversaKanban, ItemTimeline, Quadro, TagKanban } from "@/lib/tipos";
import { Aviso, Campo, Carregando, Titulo, inputCls, msgErro } from "./ui";

const ATUALIZA_MS = 15_000;
const CAMPOS_PADRAO = ["Tipo de equipamento", "Data de agendamento"];

/** "há 5 min", "há 3 h", "há 2 d". */
export function desde(iso: string): string {
  const min = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60_000));
  if (min < 1) return "agora";
  if (min < 60) return `há ${min} min`;
  if (min < 1440) return `há ${Math.round(min / 60)} h`;
  return `há ${Math.round(min / 1440)} d`;
}

export function hora(iso: string): string {
  const d = new Date(iso);
  const hoje = new Date().toDateString() === d.toDateString();
  const h = d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  return hoje ? h : `${d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })} ${h}`;
}

const PASTEL: Record<string, [string, string]> = {
  Oficial: ["#e5e7eb", "#374151"],
  Suporte: ["#f3e3c3", "#7a5a1e"],
  Agendado: ["#e0e0fb", "#3730a3"],
  "Não qualificado": ["#f6f3b0", "#6b5a00"],
  "Não fechado": ["#fbd0d0", "#991b1b"],
  "IA Pausada": ["#e9e3fb", "#5b21b6"],
  "Lead Quente": ["#ddd9f7", "#3730a3"],
  "Lead Morno": ["#ddd9f7", "#3730a3"],
  "Lead Frio": ["#ddd9f7", "#3730a3"],
};

/** Cores da pílula: as da referência para as etiquetas conhecidas; as outras derivam da cor cadastrada. */
export function estiloTag(nome: string, cor: string): { backgroundColor: string; color: string } {
  if (nome.startsWith("Retirado em loja")) return { backgroundColor: "#d5efb4", color: "#3f6212" };
  const p = PASTEL[nome];
  if (p) return { backgroundColor: p[0], color: p[1] };
  return { backgroundColor: `color-mix(in srgb, ${cor} 22%, white)`, color: `color-mix(in srgb, ${cor} 85%, black)` };
}

export function Etiqueta({ tag }: { tag: TagKanban }) {
  return (
    <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold leading-4" style={estiloTag(tag.nome, tag.cor)}>
      {tag.nome}
    </span>
  );
}

/** Cliente à esquerda (etiqueta com o nome e texto solto); loja à direita em balão (IA em azul, equipe em vidro). */
function Balao({ item, cliente }: { item: ItemTimeline; cliente: string }) {
  if (item.tipo === "EVENTO") {
    return <li className="text-center text-xs text-ink/50">{item.texto} · {hora(item.criadaEm)}</li>;
  }
  const meu = item.direcao === "SAIDA";
  const rascunho = item.status === "RASCUNHO";
  const conteudo = item.texto ?? (item.midiaUrl ? null : `[${item.tipo.toLowerCase()}]`);
  const midia = item.midiaUrl && <a className="font-semibold underline underline-offset-2" href={item.midiaUrl} target="_blank" rel="noreferrer">Abrir {item.tipo.toLowerCase()}</a>;
  if (!meu) {
    return (
      <li className="grid max-w-[88%] justify-items-start gap-1.5">
        <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-2.5 py-1 text-xs font-semibold ring-1 ring-white/15">
          {cliente} <span className="font-normal text-ink/55">· {hora(item.criadaEm)}</span>
        </span>
        {conteudo && <p className="whitespace-pre-wrap text-[15px] leading-relaxed [overflow-wrap:anywhere]">{conteudo}</p>}
        {midia}
      </li>
    );
  }
  return (
    <li className="grid max-w-[80%] justify-items-end gap-1 justify-self-end">
      <span className="px-1 text-[11px] text-ink/55">{item.autor === "IA" ? "Agente (IA)" : "Equipe"} · {rascunho ? "rascunho, aguardando aprovação" : hora(item.criadaEm)}</span>
      <div className={`rounded-2xl rounded-br-md px-4 py-2.5 text-[15px] leading-relaxed [overflow-wrap:anywhere] ${item.autor === "IA" ? "bg-blue-500/85 text-white" : "bg-white/12 ring-1 ring-white/15"} ${rascunho ? "border-2 border-dashed border-white/50" : ""}`}>
        {conteudo && <p className="whitespace-pre-wrap">{conteudo}</p>}
        {midia}
      </div>
    </li>
  );
}

/** Painel da conversa: linha do tempo, resposta, aceitar atendimento e dados do card. */
export function Conversa({ card, quadro, tags, fechar, mudou, detalhesAbertos, embutido, acoes }: { card: CardKanban; quadro: Quadro; tags: TagKanban[]; fechar: () => void; mudou: () => void; detalhesAbertos?: boolean; embutido?: boolean; acoes?: React.ReactNode }) {
  const [conversa, setConversa] = useState<ConversaKanban | null>(null);
  const [itens, setItens] = useState<ItemTimeline[]>([]);
  const [texto, setTexto] = useState("");
  const [valor, setValor] = useState(card.valor === null ? "" : String(card.valor));
  const [resumo, setResumo] = useState(card.resumo ?? "");
  const [campos, setCampos] = useState<Record<string, string>>({ ...Object.fromEntries(CAMPOS_PADRAO.map((k) => [k, ""])), ...card.campos });
  const [erro, setErro] = useState("");
  const [ok, setOk] = useState("");
  const [enviando, setEnviando] = useState(false);
  const fim = useRef<HTMLDivElement>(null);

  const carregar = useCallback(() => {
    Promise.all([api.conversa(card.conversaId), api.timeline(card.conversaId)])
      .then(([c, t]) => {
        setConversa(c);
        setItens(t);
      })
      .catch((e) => setErro(msgErro(e)));
  }, [card.conversaId]);

  useEffect(() => {
    carregar();
    const t = setInterval(carregar, ATUALIZA_MS);
    return () => clearInterval(t);
  }, [carregar]);

  useEffect(() => {
    fim.current?.scrollIntoView({ block: "end" });
  }, [itens.length]);

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && fechar();
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [fechar]);

  async function acao(fn: () => Promise<unknown>, sucesso = ""): Promise<boolean> {
    if (enviando) return false;
    setErro("");
    setOk("");
    setEnviando(true);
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
      setEnviando(false);
    }
  }

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (!texto.trim() || enviando) return;
    if (await acao(() => api.responder(card.conversaId, texto))) setTexto("");
  }

  async function salvarDetalhes() {
    const v = valor.trim() === "" ? null : Number(valor.replace(",", "."));
    if (v !== null && (Number.isNaN(v) || v < 0)) return setErro("Informe um valor válido.");
    await acao(async () => {
      await api.editarCard(card.id, { valor: v, resumo });
      await api.gravarCampos(card.id, campos);
    }, "Dados salvos.");
  }

  const rascunhos = itens.filter((i) => i.status === "RASCUNHO");
  const colunaAtual = quadro.colunas.find((c) => c.cards.some((x) => x.id === card.id));

  return (
    <>
      {!embutido && <div className="fixed inset-0 z-40 bg-black/40" onClick={fechar} aria-hidden />}
      <div role={embutido ? undefined : "dialog"} aria-label={`Conversa com ${card.nome}`}
        className={embutido ? "vidro flex h-full min-h-0 flex-col overflow-hidden" : "chat-vidro fixed inset-y-2 right-2 z-50 flex w-[calc(100%-1rem)] max-w-[760px] flex-col !rounded-3xl"}>
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-gradient-to-br from-blue-500 to-violet-600 text-base font-bold text-white">{card.nome.trim()[0]?.toUpperCase() ?? "?"}</span>
            <div className="min-w-0">
              <h2 className="font-display truncate text-lg leading-tight">{card.nome}</h2>
              <p className="flex flex-wrap items-center gap-1 text-sm text-ink/70">
                {formatarTelefone(card.whatsapp)} · Ticket #{card.ticket}
                {card.tags.filter((t) => t.nome !== "IA Pausada").map((t) => <Etiqueta key={t.id} tag={t} />)}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2">
            <select aria-label="Etapa do funil" className="min-h-9 max-w-[13rem] rounded-xl border border-line bg-white px-3 text-sm" value={colunaAtual?.id ?? ""} onChange={(e) => acao(() => api.moverCard(card.id, Number(e.target.value)))}>
              {quadro.colunas.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
            </select>
            {acoes}
            <button onClick={fechar} aria-label="Fechar conversa" className="flex size-9 items-center justify-center rounded-xl bg-black/5">✕</button>
          </div>
        </header>

        <details open={detalhesAbertos} className="border-b border-line px-4 py-2">
          <summary className="cursor-pointer text-sm font-bold">Detalhes do card</summary>
          <div className="mt-3 grid gap-3">
            <Campo rotulo="Valor (R$)"><input className={inputCls} inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} placeholder="vazio até fechar o orçamento" /></Campo>
            <Campo rotulo="Resumo da conversa"><textarea className={`${inputCls} min-h-20 py-3`} value={resumo} onChange={(e) => setResumo(e.target.value)} /></Campo>
            {Object.keys(campos).map((k) => (
              <Campo key={k} rotulo={k}><input className={inputCls} value={campos[k]} onChange={(e) => setCampos({ ...campos, [k]: e.target.value })} /></Campo>
            ))}
            <div className="flex flex-wrap gap-1.5" aria-label="Etiquetas">
              {tags.filter((t) => t.nome !== "IA Pausada").map((t) => {
                const tem = card.tags.some((x) => x.id === t.id);
                return (
                  <button key={t.id} aria-pressed={tem} onClick={() => acao(() => api.alternarTag(card.id, t.id, !tem))} className={`rounded-full border-2 px-3 py-1 text-xs font-bold ${tem ? "border-brand bg-sky" : "border-line bg-white"}`}>
                    {t.nome}
                  </button>
                );
              })}
            </div>
            <button className="btn btn-blue !min-h-11" onClick={salvarDetalhes}>Salvar detalhes</button>
          </div>
        </details>

        <div className="rolagem-fina min-h-0 flex-1 overflow-y-auto px-5 py-4">
          <ul className="grid gap-5">
            {itens.filter((i) => i.status !== "DESCARTADA").map((i) => <Balao key={i.id} item={i} cliente={card.nome} />)}
          </ul>
          <div ref={fim} />
        </div>

        <div className="grid gap-2 border-t border-line p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          {rascunhos.length > 0 && (
            <div className="grid gap-2 rounded-2xl bg-emerald-500/15 p-3 text-sm ring-1 ring-emerald-400/30">
              <p><b>A agente preparou {rascunhos.length} resposta(s)</b> (modo sombra). Elas só saem para o cliente depois da sua aprovação.</p>
              <div className="flex flex-wrap gap-2">
                <button disabled={enviando} className="btn btn-blue !min-h-11" onClick={() => acao(() => api.aprovarRascunhos(card.conversaId), "Respostas enviadas ao cliente.")}>Aprovar e enviar</button>
                <button disabled={enviando} className="btn btn-line !min-h-11" onClick={() => acao(() => api.descartarRascunhos(card.conversaId), "Rascunhos descartados.")}>Descartar</button>
              </div>
            </div>
          )}
          {conversa && !conversa.janelaAberta && <Aviso texto="A janela de 24 h do WhatsApp está fechada: só modelos de mensagem aprovados podem ser enviados." />}
          <Aviso texto={erro} />
          <Aviso tipo="ok" texto={ok} />
          <form onSubmit={enviar} className="compor vidro-forte grid gap-2 p-3">
            <textarea value={texto} onChange={(e) => setTexto(e.target.value)} rows={2} maxLength={4000} placeholder={`Responder ${card.nome}…`} aria-label="Resposta" disabled={enviando}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); enviar(e); } }}
              className="min-h-10 w-full resize-none px-1 text-[15px] leading-relaxed outline-none" />
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] text-ink/50">Enter envia · Shift+Enter quebra a linha</p>
              <button className="btn btn-blue shrink-0" disabled={enviando || !texto.trim()}><Send size={15} aria-hidden /> {enviando ? "Enviando…" : "Enviar"}</button>
            </div>
          </form>
        </div>
      </div>
    </>
  );
}
