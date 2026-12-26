"use client";

import { CircleHelp, Info, MapPin, MessageCircle, Send, Sparkles, ThumbsDown, ThumbsUp, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { GERAIS, GUIAS, NOME_TELA, RESPOSTAS, procurar, type Resposta } from "@/lib/ajuda";

const SUPORTE = "https://wa.me/5561999075453?text=" + encodeURIComponent("Olá! Preciso de ajuda com o painel.");
const RECOLHIDO_KEY = "painel-ajuda-recolhida";

type Msg = { de: "voce"; texto: string } | { de: "assistente"; resposta: Resposta | null; pergunta: string };

/** Etiqueta do assistente acima da resposta, como nos chats do CRM. */
function Rotulo() {
  return (
    <span className="inline-flex w-fit items-center gap-1.5 rounded-lg bg-white/10 px-2.5 py-1 text-xs font-semibold ring-1 ring-white/15">
      <Sparkles size={13} className="text-blue-300" aria-hidden /> Assistente MarcosLab
    </span>
  );
}

function CartaoResposta({ m }: { m: Extract<Msg, { de: "assistente" }> }) {
  const [voto, setVoto] = useState<"sim" | "nao" | null>(null);
  if (!m.resposta) {
    return (
      <div className="grid gap-2 text-[15px] leading-relaxed">
        <Rotulo />
        <p>Não encontrei uma resposta pronta para “{m.pergunta}”.</p>
        <a className="inline-flex w-fit items-center gap-1.5 font-semibold text-blue-300 hover:underline" href={SUPORTE} target="_blank" rel="noreferrer">
          <MessageCircle size={14} className="text-emerald-400" aria-hidden /> Falar com o suporte
        </a>
      </div>
    );
  }
  const r = m.resposta;
  return (
    <div className="grid gap-2 text-[15px] leading-relaxed">
      <Rotulo />
      <p className="font-semibold">{r.pergunta}</p>
      <p>{r.resumo}</p>
      <p className="flex items-center gap-1.5 text-sm text-gray-500"><MapPin size={13} aria-hidden /> {r.caminho}</p>
      <ol className="ml-5 list-decimal space-y-1">{r.passos.map((p) => <li key={p}>{p}</li>)}</ol>
      {r.notas?.map((n) => <p key={n} className="text-sm text-gray-500">{n}</p>)}
      <div className="flex items-center gap-1 pt-1 text-xs text-gray-500">
        <button aria-label="Ajudou" aria-pressed={voto === "sim"} onClick={() => setVoto("sim")} className={`rounded-lg p-1.5 hover:bg-gray-100 ${voto === "sim" ? "text-emerald-400" : ""}`}><ThumbsUp size={15} /></button>
        <button aria-label="Não ajudou" aria-pressed={voto === "nao"} onClick={() => setVoto("nao")} className={`rounded-lg p-1.5 hover:bg-gray-100 ${voto === "nao" ? "text-red-400" : ""}`}><ThumbsDown size={15} /></button>
        {voto === "nao" && <a className="ml-1 font-semibold text-blue-300 hover:underline" href={SUPORTE} target="_blank" rel="noreferrer">Falar com o suporte</a>}
      </div>
    </div>
  );
}

/** Botão "Ajuda" fixo no canto: abre o assistente com as perguntas comuns da tela atual e responde dúvidas escritas. */
export function Ajuda({ aba }: { aba: string }) {
  const [aberto, setAberto] = useState(false);
  const [recolhido, setRecolhido] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [texto, setTexto] = useState("");
  const fim = useRef<HTMLDivElement>(null);
  const tela = NOME_TELA[aba] ?? "o painel";
  // nos chats o botão sobe para não cobrir o "Enviar" da caixa de texto
  const altura = aba === "chat" || aba === "chatEquipe" ? "bottom-36" : "bottom-6";
  const comuns = [...(RESPOSTAS[aba] ?? []), ...GERAIS].slice(0, 5);

  useEffect(() => {
    try {
      setRecolhido(localStorage.getItem(RECOLHIDO_KEY) === "1");
    } catch {
      // sem armazenamento
    }
  }, []);
  useEffect(() => {
    setMsgs([]);
  }, [aba]);
  useEffect(() => {
    fim.current?.scrollIntoView({ block: "end" });
  }, [msgs.length]);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setAberto(false);
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, []);

  function perguntar(p: string, resposta?: Resposta) {
    if (!p.trim()) return;
    setMsgs((m) => [...m, { de: "voce", texto: p }, { de: "assistente", pergunta: p, resposta: resposta ?? procurar(p, aba) }]);
    setTexto("");
  }
  function recolher(v: boolean) {
    setRecolhido(v);
    try {
      localStorage.setItem(RECOLHIDO_KEY, v ? "1" : "0");
    } catch {
      // vale só nesta visita
    }
  }

  return (
    <>
      {!aberto && (
        recolhido ? (
          <button aria-label="Mostrar o botão de Ajuda" onClick={() => recolher(false)} className={`fixed ${altura} right-4 z-30 grid size-10 place-items-center rounded-full bg-blue-600 text-white shadow-[0_12px_28px_rgba(37,99,235,0.3)]`}>
            <CircleHelp size={18} />
          </button>
        ) : (
          <div className={`fixed ${altura} right-4 z-30`}>
            <button aria-label="Recolher o botão de Ajuda" onClick={() => recolher(true)} className="absolute -left-2 -top-2 grid size-5 place-items-center rounded-full bg-white text-gray-500 shadow ring-1 ring-line"><X size={11} /></button>
            <button aria-label="Abrir o assistente" onClick={() => setAberto(true)} className="flex items-center gap-2 rounded-full bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-[0_12px_28px_rgba(37,99,235,0.3)] hover:bg-blue-700">
              <CircleHelp size={17} aria-hidden /> Ajuda
            </button>
          </div>
        )
      )}
      {aberto && (
        <div role="dialog" aria-label="Assistente" className="chat-vidro fixed bottom-3 right-3 top-3 z-50 flex w-[min(680px,calc(100vw-24px))] flex-col">
          <header className="flex items-start justify-between gap-2 border-b border-line px-5 py-4">
            <div className="flex items-center gap-3">
              <span aria-hidden className="grid size-10 place-items-center rounded-full bg-gradient-to-br from-blue-500 to-violet-600 text-white"><Sparkles size={18} /></span>
              <div>
                <p className="text-lg font-semibold">Assistente MarcosLab</p>
                <p className="text-sm text-gray-500">Tire dúvidas sobre {tela}</p>
              </div>
            </div>
            <button aria-label="Fechar" onClick={() => setAberto(false)} className="grid size-9 place-items-center rounded-lg text-gray-500 hover:bg-gray-50"><X size={17} /></button>
          </header>
          <div className="rolagem-fina grid min-h-0 flex-1 content-start gap-5 overflow-y-auto px-5 py-5">
            <div className="grid gap-2 text-[15px] leading-relaxed">
              <Rotulo />
              <p>Olá! Me diga o que você quer fazer no painel e eu te mostro o caminho, passo a passo.</p>
            </div>
            <div className="grid gap-2">
              <p className="text-xs font-semibold text-gray-500">Perguntas comuns nesta tela</p>
              <div className="flex flex-wrap gap-2">
                {comuns.map((r) => (
                  <button key={r.pergunta} onClick={() => perguntar(r.pergunta, r)} className="rounded-full bg-white/8 px-3.5 py-2 text-left text-sm ring-1 ring-white/15 hover:bg-white/15">{r.pergunta}</button>
                ))}
              </div>
            </div>
            {msgs.map((m, i) => (m.de === "voce" ? (
              <p key={i} className="ml-12 justify-self-end rounded-2xl rounded-br-md bg-blue-500/85 px-4 py-2.5 text-[15px] text-white">{m.texto}</p>
            ) : <CartaoResposta key={i} m={m} />))}
            <div ref={fim} />
          </div>
          <form onSubmit={(e) => { e.preventDefault(); perguntar(texto); }} className="compor vidro-forte m-3 grid gap-2 p-3">
            <textarea value={texto} onChange={(e) => setTexto(e.target.value)} rows={2} placeholder="Escreva sua dúvida…" aria-label="Sua dúvida"
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); perguntar(texto); } }}
              className="min-h-14 w-full resize-none px-1 text-[15px] leading-relaxed outline-none" />
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] text-gray-500">Enter envia · Shift+Enter quebra a linha</p>
              <button aria-label="Enviar" disabled={!texto.trim()} className="btn btn-blue !min-h-9 disabled:opacity-40"><Send size={15} aria-hidden /> Enviar</button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}

/** Botão "Como usar" do cabeçalho de cada tela: balão com o que é a tela, 3 passos, "Entendi" e uma ação. */
export function ComoUsar({ aba, acao }: { aba: string; acao?: () => void }) {
  const [aberto, setAberto] = useState(false);
  const guia = GUIAS[aba];
  if (!guia) return null;
  return (
    <div className="relative">
      <button onClick={() => setAberto((v) => !v)} aria-expanded={aberto} className="btn btn-line"><Info size={15} aria-hidden /> Como usar</button>
      {aberto && (
        <>
          <div className="fixed inset-0 z-30" aria-hidden onClick={() => setAberto(false)} />
          <div role="dialog" aria-label={`Como usar: ${guia.titulo}`} className="absolute right-0 top-11 z-40 grid w-[320px] gap-3 rounded-2xl border border-line bg-white p-4 text-sm shadow-xl">
            <div className="flex items-start justify-between gap-2">
              <p className="font-semibold">{guia.titulo}</p>
              <button aria-label="Fechar" onClick={() => setAberto(false)} className="text-gray-400 hover:text-gray-700"><X size={15} /></button>
            </div>
            <p className="text-gray-600">{guia.descricao}</p>
            <ol className="grid gap-1.5">
              {guia.passos.map((p, i) => (
                <li key={p} className="flex gap-2"><span className="grid size-5 shrink-0 place-items-center rounded-full bg-blue-50 text-[11px] font-bold text-blue-700">{i + 1}</span>{p}</li>
              ))}
            </ol>
            <div className="flex justify-end gap-2">
              <button className="btn btn-line !min-h-9" onClick={() => setAberto(false)}>Entendi</button>
              {guia.acao && acao && <button className="btn btn-blue !min-h-9" onClick={() => { setAberto(false); acao(); }}>{guia.acao}</button>}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
