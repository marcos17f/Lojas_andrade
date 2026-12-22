"use client";

import { BookOpen, LifeBuoy, MessageCircle, Send } from "lucide-react";
import { useState } from "react";
import { GUIAS } from "@/lib/ajuda";
import { ComoUsar } from "./Ajuda";
import { inputCls } from "./ui";

const ZAP = "5561999075453";
const ASSUNTOS = ["Dúvida de uso", "Algo não funciona", "WhatsApp desconectado", "Sugestão de melhoria", "Financeiro / plano"];
const zap = (texto: string) => `https://wa.me/${ZAP}?text=${encodeURIComponent(texto)}`;

/** Suporte: fala com a MarcosLab pelo WhatsApp (chamado com assunto e descrição) e atalhos para os guias de cada tela. */
export function Suporte({ irPara }: { irPara?: (aba: string) => void }) {
  const [assunto, setAssunto] = useState(ASSUNTOS[0]);
  const [tela, setTela] = useState("");
  const [texto, setTexto] = useState("");
  const mensagem = `Olá, suporte MarcosLab! Chamado do painel da Lojas Andrade.\nAssunto: ${assunto}${tela ? `\nTela: ${GUIAS[tela]?.titulo ?? tela}` : ""}\n\n${texto.trim()}`;

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span aria-hidden className="grid size-11 place-items-center rounded-xl bg-sky text-brand"><LifeBuoy size={20} /></span>
          <div>
            <h1 className="text-3xl font-semibold leading-tight">Suporte</h1>
            <p className="text-sm text-gray-500">Fale com a equipe MarcosLab ou consulte o passo a passo de cada tela.</p>
          </div>
        </div>
        <ComoUsar aba="suporte" />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <form className="card grid content-start gap-4 p-5" onSubmit={(e) => { e.preventDefault(); window.open(zap(mensagem), "_blank", "noopener"); }}>
          <div>
            <h2 className="font-semibold">Abrir chamado</h2>
            <p className="text-xs text-gray-500">O chamado vai pelo WhatsApp do suporte, já com o assunto e a sua descrição.</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1.5 text-xs font-semibold text-gray-600">Assunto
              <select className={inputCls} value={assunto} onChange={(e) => setAssunto(e.target.value)}>{ASSUNTOS.map((a) => <option key={a}>{a}</option>)}</select>
            </label>
            <label className="grid gap-1.5 text-xs font-semibold text-gray-600">Tela (opcional)
              <select className={inputCls} value={tela} onChange={(e) => setTela(e.target.value)}>
                <option value="">—</option>{Object.entries(GUIAS).map(([id, g]) => <option key={id} value={id}>{g.titulo}</option>)}
              </select>
            </label>
          </div>
          <label className="grid gap-1.5 text-xs font-semibold text-gray-600"><span>O que aconteceu? <span className="text-red-600">*</span></span>
            <textarea className={`${inputCls} min-h-32 py-3`} value={texto} onChange={(e) => setTexto(e.target.value)} required maxLength={1500} placeholder="Conte o que você tentou fazer e o que apareceu na tela." />
          </label>
          <div className="flex justify-end"><button className="btn btn-blue" disabled={!texto.trim()}><Send size={15} aria-hidden /> Enviar pelo WhatsApp</button></div>
        </form>

        <aside className="grid content-start gap-4">
          <section className="card grid gap-2 p-5">
            <h2 className="font-semibold">Fale com a gente</h2>
            <a className="btn btn-line justify-start" href={zap("Olá, suporte MarcosLab! Preciso de ajuda com o painel.")} target="_blank" rel="noreferrer">
              <MessageCircle size={16} className="text-emerald-600" aria-hidden /> WhatsApp (61) 99907-5453
            </a>
            <p className="text-xs text-gray-500">Segunda a sábado, em horário comercial.</p>
          </section>
          <section className="card grid gap-2 p-5">
            <h2 className="font-semibold">Assistente do painel</h2>
            <p className="text-sm text-gray-600">O botão <b>Ajuda</b>, no canto da tela, responde as dúvidas de cada tela na hora, passo a passo.</p>
          </section>
        </aside>
      </div>

      <section className="card grid gap-3 p-5">
        <h2 className="flex items-center gap-2 font-semibold"><BookOpen size={16} className="text-brand" aria-hidden /> Passo a passo de cada tela</h2>
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {Object.entries(GUIAS).map(([id, g]) => (
            <li key={id} className="grid content-start gap-1 rounded-xl border border-line p-3">
              <button className="text-left font-semibold text-brand hover:underline disabled:text-gray-800 disabled:no-underline" disabled={!irPara} onClick={() => irPara?.(id)}>{g.titulo}</button>
              <p className="text-xs text-gray-500">{g.descricao}</p>
              <ol className="ml-4 list-decimal text-xs text-gray-600">{g.passos.map((p) => <li key={p}>{p}</li>)}</ol>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
