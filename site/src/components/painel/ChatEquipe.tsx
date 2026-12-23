"use client";

import { ArrowUp, Hash, MessagesSquare } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { dados as api } from "@/lib/dados";
import type { MensagemEquipe, PessoaChat } from "@/lib/tipos";
import { ComoUsar } from "./Ajuda";
import { Aviso, msgErro } from "./ui";

const hora = (s: string) => new Date(s).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
const dia = (s: string) => new Date(s).toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long" });

/** Chat da equipe: canal geral e conversa direta entre duas pessoas. Busca as mensagens novas a cada 5 segundos. */
export function ChatEquipe({ eu }: { eu: string }) {
  const [pessoas, setPessoas] = useState<PessoaChat[]>([]);
  const [com, setCom] = useState<string | null>(null);
  const [msgs, setMsgs] = useState<MensagemEquipe[] | null>(null);
  const [texto, setTexto] = useState("");
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);
  const fim = useRef<HTMLDivElement>(null);
  const ultimo = useRef(0);

  useEffect(() => {
    api.pessoasChat().then(setPessoas).catch(() => undefined);
  }, []);

  useEffect(() => {
    let vivo = true;
    ultimo.current = 0;
    setMsgs(null);
    async function buscar() {
      try {
        const novas = await api.chatEquipe(ultimo.current, com);
        if (!vivo) return;
        if (novas.length) ultimo.current = novas[novas.length - 1].id;
        setMsgs((m) => [...(m ?? []), ...novas.filter((n) => !(m ?? []).some((x) => x.id === n.id))]);
        setErro("");
      } catch (x) {
        if (vivo) setErro(msgErro(x));
      }
    }
    buscar();
    const t = setInterval(buscar, 5000);
    return () => {
      vivo = false;
      clearInterval(t);
    };
  }, [com]);
  useEffect(() => {
    fim.current?.scrollIntoView({ block: "end" });
  }, [msgs?.length]);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (!texto.trim() || enviando) return;
    setEnviando(true);
    try {
      const m = await api.enviarChatEquipe(texto.trim(), com);
      ultimo.current = Math.max(ultimo.current, m.id);
      setMsgs((x) => [...(x ?? []), m]);
      setTexto("");
    } catch (x) {
      setErro(msgErro(x));
    } finally {
      setEnviando(false);
    }
  }

  const atual = com ? pessoas.find((p) => p.login === com) : null;

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span aria-hidden className="grid size-11 place-items-center rounded-xl bg-sky text-brand"><MessagesSquare size={20} /></span>
          <div>
            <h1 className="text-3xl font-semibold leading-tight">Chat da equipe</h1>
            <p className="text-sm text-gray-500">Conversa interna de quem usa o painel. O cliente não vê nada daqui.</p>
          </div>
        </div>
        <ComoUsar aba="chatEquipe" />
      </div>
      <Aviso texto={erro} />
      <div className="grid gap-4 md:grid-cols-[230px_1fr]">
        <nav aria-label="Conversas" className="card grid content-start gap-1 p-2">
          <p className="px-2 pt-1 text-xs font-semibold text-gray-500">Canais</p>
          <button onClick={() => setCom(null)} aria-current={com === null ? "page" : undefined}
            className={`flex items-center gap-2 rounded-xl p-2.5 text-left text-sm font-semibold ${com === null ? "bg-sky text-brand" : "hover:bg-gray-50"}`}><Hash size={15} aria-hidden /> geral</button>
          <p className="px-2 pt-3 text-xs font-semibold text-gray-500">Conversas diretas</p>
          {pessoas.length === 0 ? <p className="px-2 text-xs text-gray-500">Cadastre a equipe para conversar direto com cada pessoa.</p> : pessoas.map((p) => (
            <button key={p.login} onClick={() => setCom(p.login)} aria-current={com === p.login ? "page" : undefined}
              className={`flex items-center gap-2 rounded-xl p-2 text-left text-sm ${com === p.login ? "bg-sky font-semibold text-brand" : "hover:bg-gray-50"}`}>
              <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-full bg-gray-900 text-xs font-bold text-white">{p.nome.trim()[0]?.toUpperCase()}</span>
              <span className="truncate">{p.nome}</span>
            </button>
          ))}
        </nav>
        <section className="card flex h-[calc(100svh-330px)] min-h-[380px] flex-col overflow-hidden">
          <header className="border-b border-line px-5 py-3">
            {atual ? <><p className="font-semibold">{atual.nome}</p><p className="text-xs text-gray-500">Conversa direta: só vocês dois veem</p></>
              : <><p className="font-semibold"># geral</p><p className="text-xs text-gray-500">Recados, peças, retiradas e o que a equipe precisar combinar</p></>}
          </header>
          <div className="grid flex-1 content-start gap-2 overflow-y-auto bg-[#f7f8fa] p-4">
            {msgs === null ? <p className="text-center text-sm text-gray-500">Carregando…</p> : msgs.length === 0 ? (
              <p className="py-10 text-center text-sm text-gray-500">Nenhuma mensagem ainda. Mande a primeira!</p>
            ) : msgs.map((m, i) => {
              const meu = m.autorLogin === eu;
              const novoDia = i === 0 || msgs[i - 1].criadaEm.slice(0, 10) !== m.criadaEm.slice(0, 10);
              const mesmoAutor = !novoDia && i > 0 && msgs[i - 1].autorLogin === m.autorLogin;
              return (
                <div key={m.id} className="grid gap-1">
                  {novoDia && <p className="my-2 text-center text-xs text-gray-400">{dia(m.criadaEm)}</p>}
                  <div className={`grid max-w-[75%] gap-0.5 ${meu ? "justify-self-end" : "justify-self-start"}`}>
                    {!mesmoAutor && !meu && !com && <span className="px-1 text-xs font-semibold text-gray-600">{m.autorNome}</span>}
                    <p className={`whitespace-pre-wrap rounded-2xl px-3 py-2 text-sm [overflow-wrap:anywhere] ${meu ? "bg-blue-600 text-white" : "bg-white ring-1 ring-line"}`}>
                      {m.texto}
                      <span className={`ml-2 align-bottom text-[10px] ${meu ? "text-white/70" : "text-gray-400"}`}>{hora(m.criadaEm)}</span>
                    </p>
                  </div>
                </div>
              );
            })}
            <div ref={fim} />
          </div>
          <form onSubmit={enviar} className="flex gap-2 border-t border-line p-3">
            <textarea value={texto} onChange={(e) => setTexto(e.target.value)} rows={1} maxLength={2000} aria-label="Mensagem" placeholder={atual ? `Mensagem para ${atual.nome}…` : "Escreva para a equipe…"}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); enviar(e); } }}
              className="min-h-10 flex-1 resize-none rounded-xl px-3 py-2 text-sm" />
            <button aria-label="Enviar" disabled={!texto.trim() || enviando} className="grid size-10 place-items-center rounded-xl bg-blue-600 text-white disabled:opacity-40"><ArrowUp size={16} /></button>
          </form>
        </section>
      </div>
    </div>
  );
}
