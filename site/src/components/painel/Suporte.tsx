"use client";

import { BookOpen, LifeBuoy, MessageCircle, Send } from "lucide-react";
import { useCallback, useState } from "react";
import { GUIAS } from "@/lib/ajuda";
import { dados as api } from "@/lib/dados";
import type { Chamado, SituacaoChamado } from "@/lib/tipos";
import { ComoUsar } from "./Ajuda";
import { Aviso, inputCls, msgErro, useCarregar } from "./ui";

const ZAP = "5561999075453";
const ASSUNTOS = ["Dúvida de uso", "Algo não funciona", "WhatsApp desconectado", "Sugestão de melhoria", "Financeiro / plano"];
const zap = (texto: string) => `https://wa.me/${ZAP}?text=${encodeURIComponent(texto)}`;
const SITUACAO: Record<SituacaoChamado, [string, string]> = {
  ABERTO: ["Aberto", "bg-sky text-brand"], EM_ANDAMENTO: ["Em andamento", "bg-amber/30 text-[#5b3d00]"], RESOLVIDO: ["Resolvido", "bg-emerald-100 text-emerald-800"],
};
const quando = (iso: string) => new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

/** Um chamado aberto: descrição, histórico do que o suporte respondeu e a situação. */
function ItemChamado({ c, mudou }: { c: Chamado; mudou: () => void }) {
  const [aberto, setAberto] = useState(false);
  const [texto, setTexto] = useState("");
  const [erro, setErro] = useState("");
  async function fazer(f: () => Promise<unknown>) {
    setErro("");
    try {
      await f();
      mudou();
    } catch (x) {
      setErro(msgErro(x));
    }
  }
  const [nome, cor] = SITUACAO[c.situacao];
  return (
    <li className="rounded-xl border border-line">
      <button className="flex w-full flex-wrap items-center justify-between gap-2 p-3 text-left text-sm" aria-expanded={aberto} onClick={() => setAberto(!aberto)}>
        <span><b>{c.numero}</b> · {c.assunto}{c.tela ? ` · ${GUIAS[c.tela]?.titulo ?? c.tela}` : ""}<span className="block text-xs text-gray-500">Aberto em {quando(c.criadoEm)} · {c.mensagens.length} anotação(ões)</span></span>
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${cor}`}>{nome}</span>
      </button>
      {aberto && (
        <div className="grid gap-3 border-t border-line p-3 text-sm">
          <p className="whitespace-pre-line text-gray-700">{c.descricao}</p>
          {c.mensagens.length > 0 && (
            <ol className="grid gap-2">
              {c.mensagens.map((m) => <li key={m.id} className="rounded-lg bg-gray-50 p-2.5"><span className="text-xs text-gray-500">{m.autor ?? "—"} · {quando(m.criadaEm)}</span><p className="whitespace-pre-line">{m.texto}</p></li>)}
            </ol>
          )}
          <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); if (texto.trim()) fazer(() => api.responderChamado(c.id, texto.trim()).then(() => setTexto(""))); }}>
            <input className={`${inputCls} min-w-0 flex-1`} value={texto} maxLength={1500} onChange={(e) => setTexto(e.target.value)} placeholder="Anote o que o suporte respondeu ou uma novidade" aria-label="Anotação" />
            <button className="btn btn-line" disabled={!texto.trim()}>Anotar</button>
          </form>
          <div className="flex flex-wrap gap-2">
            {c.situacao !== "RESOLVIDO" && <button className="btn btn-line !min-h-8 !text-xs" onClick={() => fazer(() => api.situacaoChamado(c.id, "RESOLVIDO"))}>Marcar como resolvido</button>}
            {c.situacao === "ABERTO" && <button className="btn btn-line !min-h-8 !text-xs" onClick={() => fazer(() => api.situacaoChamado(c.id, "EM_ANDAMENTO"))}>Em andamento</button>}
            {c.situacao === "RESOLVIDO" && <button className="btn btn-line !min-h-8 !text-xs" onClick={() => fazer(() => api.situacaoChamado(c.id, "ABERTO"))}>Reabrir</button>}
            <a className="btn btn-line !min-h-8 !text-xs" target="_blank" rel="noreferrer" href={zap(`Olá, suporte MarcosLab! Sobre o chamado ${c.numero} (${c.assunto}).`)}>Cobrar no WhatsApp</a>
          </div>
          <Aviso texto={erro} />
        </div>
      )}
    </li>
  );
}

/** Suporte: fala com a MarcosLab pelo WhatsApp (chamado com assunto e descrição) e atalhos para os guias de cada tela. */
export function Suporte({ irPara }: { irPara?: (aba: string) => void }) {
  const [assunto, setAssunto] = useState(ASSUNTOS[0]);
  const [tela, setTela] = useState("");
  const [texto, setTexto] = useState("");
  const carregar = useCallback(() => api.chamados(), []);
  const { dados: chamados, recarregar } = useCarregar(carregar);
  const [filtro, setFiltro] = useState<"abertos" | "todos">("abertos");
  const [falha, setFalha] = useState("");
  const mensagem = (numero: string) => `Olá, suporte MarcosLab! Chamado ${numero} do painel da Lojas Andrade.\nAssunto: ${assunto}${tela ? `\nTela: ${GUIAS[tela]?.titulo ?? tela}` : ""}\n\n${texto.trim()}`;

  async function abrir(e: React.FormEvent) {
    e.preventDefault();
    setFalha("");
    // a janela abre antes do await para o navegador não bloquear como pop-up
    const janela = window.open("", "_blank");
    if (janela) janela.opener = null;
    try {
      const c = await api.abrirChamado({ assunto, tela: tela || null, descricao: texto.trim() });
      if (janela) janela.location.href = zap(mensagem(c.numero));
      setTexto("");
      recarregar();
    } catch (x) {
      janela?.close();
      setFalha(msgErro(x));
    }
  }
  const lista = (chamados ?? []).filter((c) => filtro === "todos" || c.situacao !== "RESOLVIDO");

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
        <form className="card grid content-start gap-4 p-5" onSubmit={abrir}>
          <div>
            <h2 className="font-semibold">Abrir chamado</h2>
            <p className="text-xs text-gray-500">O chamado fica guardado aqui com um número e vai também pelo WhatsApp do suporte, já com o assunto e a sua descrição.</p>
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
          <Aviso texto={falha} />
          <div className="flex justify-end"><button className="btn btn-blue" disabled={!texto.trim()}><Send size={15} aria-hidden /> Abrir chamado</button></div>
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
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">Meus chamados</h2>
          <div role="group" aria-label="Filtro de chamados" className="flex rounded-lg ring-1 ring-line">
            {([["abertos", "Em aberto"], ["todos", "Todos"]] as const).map(([id, nome]) => (
              <button key={id} aria-pressed={filtro === id} onClick={() => setFiltro(id)} className={`h-9 px-3 text-sm font-semibold first:rounded-l-lg last:rounded-r-lg ${filtro === id ? "bg-sky text-brand" : "text-gray-600"}`}>{nome}</button>
            ))}
          </div>
        </div>
        {lista.length === 0 ? <p className="py-6 text-center text-sm text-gray-500">{filtro === "abertos" ? "Nenhum chamado em aberto." : "Nenhum chamado ainda."}</p> : (
          <ul className="grid gap-2">{lista.map((c) => <ItemChamado key={c.id} c={c} mudou={recarregar} />)}</ul>
        )}
      </section>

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
