"use client";

import { ArrowUp, CircleHelp, Info, MapPin, MessageCircle, ThumbsDown, ThumbsUp, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { GERAIS, GUIAS, NOME_TELA, RESPOSTAS, procurar, type Resposta } from "@/lib/ajuda";

const SUPORTE = "https://wa.me/5561999075453?text=" + encodeURIComponent("Olá! Preciso de ajuda com o painel.");
const RECOLHIDO_KEY = "painel-ajuda-recolhida";

type Msg = { de: "voce"; texto: string } | { de: "assistente"; resposta: Resposta | null; pergunta: string };

function CartaoResposta({ m }: { m: Extract<Msg, { de: "assistente" }> }) {
  const [voto, setVoto] = useState<"sim" | "nao" | null>(null);
  if (!m.resposta) {
    return (
      <div className="grid gap-2 rounded-2xl border border-line bg-white p-4 text-sm">
        <p>Não encontrei uma resposta pronta para “{m.pergunta}”.</p>
        <a className="inline-flex w-fit items-center gap-1.5 font-semibold text-blue-700 hover:underline" href={SUPORTE} target="_blank" rel="noreferrer">
          <MessageCircle size={14} className="text-emerald-500" aria-hidden /> Falar com o suporte
        </a>
      </div>
    );
  }
  const r = m.resposta;
  return (
    <div className="grid gap-2 rounded-2xl border border-line bg-white p-4 text-sm">
      <p className="font-semibold">{r.pergunta}</p>
      <p>{r.resumo}</p>
      <p className="flex items-center gap-1.5 text-xs text-gray-500"><MapPin size={13} aria-hidden /> {r.caminho}</p>
      <ol className="ml-4 list-decimal space-y-1">{r.passos.map((p) => <li key={p}>{p}</li>)}</ol>
      {r.notas?.map((n) => <p key={n} className="text-xs text-gray-500">{n}</p>)}
      <div className="flex items-center gap-2 pt-1 text-xs text-gray-500">
        Ajudou?
        <button aria-label="Ajudou" aria-pressed={voto === "sim"} onClick={() => setVoto("sim")} className={`rounded p-1 hover:bg-gray-100 ${voto === "sim" ? "text-emerald-600" : ""}`}><ThumbsUp size={14} /></button>
        <button aria-label="Não ajudou" aria-pressed={voto === "nao"} onClick={() => setVoto("nao")} className={`rounded p-1 hover:bg-gray-100 ${voto === "nao" ? "text-red-600" : ""}`}><ThumbsDown size={14} /></button>
        {voto === "nao" && <a className="font-semibold text-blue-700 hover:underline" href={SUPORTE} target="_blank" rel="noreferrer">Falar com o suporte</a>}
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
          <button aria-label="Mostrar o botão de Ajuda" onClick={() => recolher(false)} className="fixed bottom-20 right-4 z-30 grid size-10 place-items-center rounded-full bg-blue-600 text-white shadow-[0_12px_28px_rgba(37,99,235,0.3)]">
            <CircleHelp size={18} />
          </button>
        ) : (
          <div className="fixed bottom-20 right-4 z-30">
            <button aria-label="Recolher o botão de Ajuda" onClick={() => recolher(true)} className="absolute -left-2 -top-2 grid size-5 place-items-center rounded-full bg-white text-gray-500 shadow ring-1 ring-line"><X size={11} /></button>
            <button aria-label="Abrir o assistente" onClick={() => setAberto(true)} className="flex items-center gap-2 rounded-full bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-[0_12px_28px_rgba(37,99,235,0.3)] hover:bg-blue-700">
              <CircleHelp size={17} aria-hidden /> Ajuda
            </button>
          </div>
        )
      )}
      {aberto && (
        <aside role="dialog" aria-label="Assistente" className="fixed bottom-3 right-3 top-3 z-50 flex w-[min(400px,calc(100vw-24px))] flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-2xl">
          <header className="flex items-start justify-between gap-2 border-b border-line px-4 py-3">
            <div>
              <p className="font-semibold">Assistente MarcosLab</p>
              <p className="text-xs text-gray-500">Tire dúvidas sobre {tela}</p>
            </div>
            <button aria-label="Fechar" onClick={() => setAberto(false)} className="grid size-8 place-items-center rounded-lg text-gray-500 hover:bg-gray-50"><X size={16} /></button>
          </header>
          <div className="grid min-h-0 flex-1 content-start gap-3 overflow-y-auto bg-[#f7f8fa] p-4">
            <p className="rounded-2xl bg-white p-3 text-sm ring-1 ring-line">Olá! Me diga o que você quer fazer no painel e eu te mostro o caminho, passo a passo.</p>
            <div className="grid gap-2">
              <p className="text-xs font-semibold text-gray-500">Perguntas comuns nesta tela</p>
              <div className="flex flex-wrap gap-2">
                {comuns.map((r) => (
                  <button key={r.pergunta} onClick={() => perguntar(r.pergunta, r)} className="rounded-full border border-line bg-white px-3 py-1.5 text-left text-xs hover:border-blue-300 hover:text-blue-700">{r.pergunta}</button>
                ))}
              </div>
            </div>
            {msgs.map((m, i) => (m.de === "voce" ? (
              <p key={i} className="ml-8 justify-self-end rounded-2xl bg-blue-600 px-4 py-2 text-sm text-white">{m.texto}</p>
            ) : <CartaoResposta key={i} m={m} />))}
            <div ref={fim} />
          </div>
          <form onSubmit={(e) => { e.preventDefault(); perguntar(texto); }} className="flex gap-2 border-t border-line p-3">
            <input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Escreva sua dúvida…" aria-label="Sua dúvida" className="h-10 flex-1 px-3 text-sm" />
            <button aria-label="Enviar" disabled={!texto.trim()} className="grid size-10 place-items-center rounded-xl bg-blue-600 text-white disabled:opacity-40"><ArrowUp size={16} /></button>
          </form>
        </aside>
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
