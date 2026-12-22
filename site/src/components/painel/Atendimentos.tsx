"use client";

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

function Balao({ item }: { item: ItemTimeline }) {
  if (item.tipo === "EVENTO") {
    return <li className="text-center text-xs text-ink/55">{item.texto} · {hora(item.criadaEm)}</li>;
  }
  const meu = item.direcao === "SAIDA";
  const rascunho = item.status === "RASCUNHO";
  const autor = item.autor === "IA" ? "Agente (IA)" : item.autor === "EQUIPE" ? "Equipe" : "Cliente";
  const conteudo = item.texto ?? (item.midiaUrl ? null : `[${item.tipo.toLowerCase()}]`);
  return (
    <li className={`flex ${meu ? "justify-end" : "justify-start"}`}>
      <div className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm ${item.autor === "IA" ? "bg-emerald-100" : item.autor === "EQUIPE" ? "bg-amber/30" : "bg-black/5"} ${rascunho ? "border-2 border-dashed border-emerald-700/60" : ""}`}>
        <p className="text-[11px] font-bold text-ink/60">{autor} · {rascunho ? "rascunho, aguardando aprovação" : hora(item.criadaEm)}</p>
        {conteudo && <p className="whitespace-pre-wrap">{conteudo}</p>}
        {item.midiaUrl && <a className="font-bold underline" href={item.midiaUrl} target="_blank" rel="noreferrer">Abrir {item.tipo.toLowerCase()}</a>}
      </div>
    </li>
  );
}

/** Painel da conversa: linha do tempo, resposta, aceitar atendimento e dados do card. */
export function Conversa({ card, quadro, tags, fechar, mudou, detalhesAbertos }: { card: CardKanban; quadro: Quadro; tags: TagKanban[]; fechar: () => void; mudou: () => void; detalhesAbertos?: boolean }) {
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
  const pausada = conversa?.iaPausada ?? card.iaPausada;

  return (
    <>
      <div className="fixed inset-0 z-40 bg-black/40" onClick={fechar} aria-hidden />
      <aside role="dialog" aria-label={`Conversa com ${card.nome}`} className="fixed inset-y-0 right-0 z-50 flex w-full max-w-[520px] flex-col bg-white shadow-2xl">
        <header className="flex items-start justify-between gap-3 border-b border-line p-4">
          <div>
            <h2 className="font-display text-xl leading-tight">{card.nome}</h2>
            <p className="text-sm text-ink/70">{formatarTelefone(card.whatsapp)} · Ticket #{card.ticket}</p>
            <p className="mt-1 flex flex-wrap gap-1">
              <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${pausada ? "bg-violet-100 text-violet-900" : "bg-emerald-100 text-emerald-900"}`}>{pausada ? "IA pausada" : "IA ativa"}</span>
              {card.tags.filter((t) => t.nome !== "IA Pausada").map((t) => <Etiqueta key={t.id} tag={t} />)}
            </p>
          </div>
          <button onClick={fechar} aria-label="Fechar conversa" className="flex size-11 items-center justify-center rounded-xl bg-black/5 text-xl">✕</button>
        </header>

        <div className="flex flex-wrap items-center gap-2 border-b border-line p-3">
          {pausada ? (
            <button className="btn btn-line !min-h-11" onClick={() => acao(() => api.retomarIa(card.conversaId), "A IA voltou a atender esta conversa.")}>Devolver para a IA</button>
          ) : (
            <button className="btn btn-blue !min-h-11" onClick={() => acao(() => api.aceitarConversa(card.conversaId), "Você assumiu o atendimento. A IA está pausada.")}>Aceitar e responder</button>
          )}
          <label className="flex items-center gap-2 text-sm font-bold">
            Etapa
            <select className="min-h-11 rounded-xl border border-line bg-white px-3 font-normal" value={colunaAtual?.id ?? ""} onChange={(e) => acao(() => api.moverCard(card.id, Number(e.target.value)))}>
              {quadro.colunas.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
            </select>
          </label>
        </div>

        <details open={detalhesAbertos} className="border-b border-line p-3">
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

        <div className="min-h-0 flex-1 overflow-y-auto p-3">
          <ul className="grid gap-2">
            {itens.filter((i) => i.status !== "DESCARTADA").map((i) => <Balao key={i.id} item={i} />)}
          </ul>
          <div ref={fim} />
        </div>

        <div className="grid gap-2 border-t border-line p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          {rascunhos.length > 0 && (
            <div className="grid gap-2 rounded-xl bg-emerald-50 p-3 text-sm ring-1 ring-emerald-200">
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
          <form onSubmit={enviar} className="flex gap-2">
            <input className={inputCls} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Escreva uma resposta" aria-label="Resposta" disabled={enviando} />
            <button className="btn btn-blue shrink-0" disabled={enviando}>{enviando ? "Enviando…" : "Enviar"}</button>
          </form>
          <p className="text-[11px] text-ink/50">As respostas são enviadas pelo WhatsApp quando configurado (ou registradas na conversa em modo simulado).</p>
        </div>
      </aside>
    </>
  );
}
