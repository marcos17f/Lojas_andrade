"use client";

import { FileText, Hash, MessagesSquare, Paperclip, Plus, Send, Users } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { dados as api } from "@/lib/dados";
import type { GrupoChat, MensagemEquipe, PessoaChat } from "@/lib/tipos";
import { ComoUsar } from "./Ajuda";
import { Aviso, msgErro } from "./ui";

const hora = (s: string) => new Date(s).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
const dia = (s: string) => new Date(s).toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long" });

/** Chat da equipe: canal geral, conversa direta e grupos, com foto ou PDF anexado. Busca as mensagens novas a cada 5 segundos. */
export function ChatEquipe({ eu }: { eu: string }) {
  const [pessoas, setPessoas] = useState<PessoaChat[]>([]);
  const [com, setCom] = useState<string | null>(null);
  const [grupos, setGrupos] = useState<GrupoChat[]>([]);
  const [grupo, setGrupo] = useState<number | null>(null);
  const [novoGrupo, setNovoGrupo] = useState<{ nome: string; membros: string[] } | null>(null);
  const arquivo = useRef<HTMLInputElement>(null);
  const [msgs, setMsgs] = useState<MensagemEquipe[] | null>(null);
  const [texto, setTexto] = useState("");
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);
  const fim = useRef<HTMLDivElement>(null);
  const ultimo = useRef(0);

  useEffect(() => {
    api.pessoasChat().then(setPessoas).catch(() => undefined);
    api.gruposChat().then(setGrupos).catch(() => undefined);
  }, []);
  const abrir = (login: string | null, g: number | null = null) => { setCom(g ? null : login); setGrupo(g); };

  useEffect(() => {
    let vivo = true;
    ultimo.current = 0;
    setMsgs(null);
    async function buscar() {
      try {
        const novas = await api.chatEquipe(ultimo.current, com, grupo);
        if (!vivo) return;
        if (novas.length) ultimo.current = novas[novas.length - 1].id;
        setMsgs((m) => [...(m ?? []), ...novas.filter((n) => !(m ?? []).some((x) => x.id === n.id))]);
        setErro("");
      } catch (x) {
        if (vivo) setErro(msgErro(x));
      }
    }
    buscar();
    // 10 s: cada aba aberta faz metade das chamadas (o plano grátis do Cloudflare tem limite diário de pedidos)
    const t = setInterval(buscar, 10_000);
    return () => {
      vivo = false;
      clearInterval(t);
    };
  }, [com, grupo]);
  useEffect(() => {
    fim.current?.scrollIntoView({ block: "end" });
  }, [msgs?.length]);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (!texto.trim() || enviando) return;
    setEnviando(true);
    try {
      const m = await api.enviarChatEquipe(texto.trim(), com, grupo);
      ultimo.current = Math.max(ultimo.current, m.id);
      setMsgs((x) => [...(x ?? []), m]);
      setTexto("");
    } catch (x) {
      setErro(msgErro(x));
    } finally {
      setEnviando(false);
    }
  }

  async function anexar(f: File | undefined) {
    if (!f || enviando) return;
    setEnviando(true);
    try {
      const m = await api.anexarChatEquipe(f, texto.trim(), com, grupo);
      ultimo.current = Math.max(ultimo.current, m.id);
      setMsgs((x) => [...(x ?? []), m]);
      setTexto("");
    } catch (x) {
      setErro(msgErro(x));
    } finally {
      setEnviando(false);
      if (arquivo.current) arquivo.current.value = "";
    }
  }

  async function criarGrupo(e: React.FormEvent) {
    e.preventDefault();
    if (!novoGrupo?.nome.trim() || !novoGrupo.membros.length) return;
    try {
      const g = await api.criarGrupoChat(novoGrupo.nome.trim(), novoGrupo.membros);
      setGrupos((x) => [...x, g].sort((a, b) => a.nome.localeCompare(b.nome)));
      setNovoGrupo(null);
      abrir(null, g.id);
    } catch (x) {
      setErro(msgErro(x));
    }
  }

  async function sairDoGrupo(id: number) {
    try {
      await api.sairGrupoChat(id);
      setGrupos((x) => x.filter((g) => g.id !== id));
      abrir(null);
    } catch (x) {
      setErro(msgErro(x));
    }
  }

  const atual = com ? pessoas.find((p) => p.login === com) : null;
  const grupoAtual = grupo ? grupos.find((g) => g.id === grupo) : null;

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
      <div className="chat-vidro grid gap-3 p-3 md:grid-cols-[260px_1fr]">
        <nav aria-label="Conversas" className="vidro rolagem-fina grid content-start gap-1 overflow-y-auto p-2">
          <p className="px-2 pt-1 text-xs font-semibold text-gray-500">Canais</p>
          <button onClick={() => abrir(null)} aria-current={com === null && grupo === null ? "page" : undefined}
            className={`flex items-center gap-2 rounded-xl p-2.5 text-left text-sm font-semibold ${com === null && grupo === null ? "bg-sky text-brand" : "hover:bg-gray-50"}`}><Hash size={15} aria-hidden /> geral</button>
          <div className="flex items-center justify-between px-2 pt-3">
            <p className="text-xs font-semibold text-gray-500">Grupos</p>
            {pessoas.length > 0 && <button aria-label="Novo grupo" className="rounded p-0.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700" onClick={() => setNovoGrupo({ nome: "", membros: [] })}><Plus size={14} /></button>}
          </div>
          {novoGrupo && (
            <form onSubmit={criarGrupo} className="grid gap-2 rounded-xl bg-gray-50 p-2 text-sm">
              <input className="h-9 rounded-lg px-2 text-sm" autoFocus maxLength={60} placeholder="Nome do grupo" aria-label="Nome do grupo" value={novoGrupo.nome} onChange={(e) => setNovoGrupo({ ...novoGrupo, nome: e.target.value })} />
              <fieldset className="grid gap-1">
                <legend className="text-xs text-gray-500">Quem participa</legend>
                {pessoas.map((p) => (
                  <label key={p.login} className="flex items-center gap-2 text-xs">
                    <input type="checkbox" className="size-4 accent-blue-600" checked={novoGrupo.membros.includes(p.login)}
                      onChange={(e) => setNovoGrupo({ ...novoGrupo, membros: e.target.checked ? [...novoGrupo.membros, p.login] : novoGrupo.membros.filter((l) => l !== p.login) })} />
                    {p.nome}
                  </label>
                ))}
              </fieldset>
              <div className="flex gap-1">
                <button className="btn btn-blue !min-h-8 flex-1 !px-2 !text-xs" disabled={!novoGrupo.nome.trim() || !novoGrupo.membros.length}>Criar</button>
                <button type="button" className="btn btn-line !min-h-8 !px-2 !text-xs" onClick={() => setNovoGrupo(null)}>Cancelar</button>
              </div>
            </form>
          )}
          {grupos.length === 0 && !novoGrupo ? <p className="px-2 text-xs text-gray-500">Nenhum grupo. Use o + para criar.</p> : grupos.map((g) => (
            <button key={g.id} onClick={() => abrir(null, g.id)} aria-current={grupo === g.id ? "page" : undefined}
              className={`flex items-center gap-2 rounded-xl p-2 text-left text-sm ${grupo === g.id ? "bg-sky font-semibold text-brand" : "hover:bg-gray-50"}`}>
              <Users size={15} aria-hidden className="shrink-0" /><span className="truncate">{g.nome}</span>
            </button>
          ))}
          <p className="px-2 pt-3 text-xs font-semibold text-gray-500">Conversas diretas</p>
          {pessoas.length === 0 ? <p className="px-2 text-xs text-gray-500">Cadastre a equipe para conversar direto com cada pessoa.</p> : pessoas.map((p) => (
            <button key={p.login} onClick={() => abrir(p.login)} aria-current={com === p.login ? "page" : undefined}
              className={`flex items-center gap-2 rounded-xl p-2 text-left text-sm ${com === p.login ? "bg-sky font-semibold text-brand" : "hover:bg-gray-50"}`}>
              <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-full bg-gray-900 text-xs font-bold text-white">{p.nome.trim()[0]?.toUpperCase()}</span>
              <span className="truncate">{p.nome}</span>
            </button>
          ))}
        </nav>
        <section className="vidro flex h-[calc(100svh-15rem)] min-h-[32rem] flex-col overflow-hidden">
          <header className="border-b border-line px-5 py-3">
            {grupoAtual ? (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div><p className="font-semibold">{grupoAtual.nome}</p><p className="text-xs text-gray-500">Só quem está no grupo vê: {grupoAtual.membros.map((m) => m.nome).join(", ")}</p></div>
                <button className="text-xs font-semibold text-gray-500 hover:text-red-700" onClick={() => sairDoGrupo(grupoAtual.id)}>Sair do grupo</button>
              </div>
            ) : atual ? <><p className="font-semibold">{atual.nome}</p><p className="text-xs text-gray-500">Conversa direta: só vocês dois veem</p></>
              : <><p className="font-semibold"># geral</p><p className="text-xs text-gray-500">Recados, peças, retiradas e o que a equipe precisar combinar</p></>}
          </header>
          <div className="rolagem-fina grid flex-1 content-start gap-3 overflow-y-auto px-5 py-4">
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
                    {!mesmoAutor && !meu && !com && <span className="w-fit rounded-lg bg-white/10 px-2.5 py-1 text-xs font-semibold ring-1 ring-white/15">{m.autorNome}</span>}
                    {m.anexoTipo && (
                      m.anexoTipo.startsWith("image/") ? (
                        <a href={api.urlAnexoEquipe(m.id)} target="_blank" rel="noreferrer" className={meu ? "justify-self-end" : ""}>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={api.urlAnexoEquipe(m.id)} alt={m.anexoNome ?? "Foto anexada"} className="max-h-60 rounded-2xl ring-1 ring-line" />
                        </a>
                      ) : (
                        <a href={api.urlAnexoEquipe(m.id)} target="_blank" rel="noreferrer" className="flex items-center gap-2 rounded-2xl bg-white px-3 py-2 text-sm font-semibold text-brand ring-1 ring-line">
                          <FileText size={16} aria-hidden /> {m.anexoNome ?? "Documento"}
                        </a>
                      )
                    )}
                    {(m.texto || !m.anexoTipo) && <p className={`whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-[15px] leading-relaxed [overflow-wrap:anywhere] ${meu ? "rounded-br-md bg-blue-500/85 text-white" : "rounded-bl-md bg-white/12 ring-1 ring-white/15"}`}>
                      {m.texto}
                      <span className={`ml-2 align-bottom text-[10px] ${meu ? "text-white/70" : "text-gray-400"}`}>{hora(m.criadaEm)}</span>
                    </p>}
                  </div>
                </div>
              );
            })}
            <div ref={fim} />
          </div>
          <form onSubmit={enviar} className="compor vidro-forte m-3 grid gap-2 p-3">
            <input ref={arquivo} type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className="hidden" onChange={(e) => anexar(e.target.files?.[0])} />
            <textarea value={texto} onChange={(e) => setTexto(e.target.value)} rows={2} maxLength={2000} aria-label="Mensagem" placeholder={grupoAtual ? `Mensagem para ${grupoAtual.nome}…` : atual ? `Mensagem para ${atual.nome}…` : "Escreva para a equipe…"}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); enviar(e); } }}
              className="min-h-14 w-full resize-none px-1 text-[15px] leading-relaxed outline-none" />
            <div className="flex items-center justify-between gap-2">
              <button type="button" title="Anexar foto ou PDF (até 5 MB)" disabled={enviando} onClick={() => arquivo.current?.click()} className="btn btn-line !min-h-9 disabled:opacity-40"><Paperclip size={15} aria-hidden /> Anexar</button>
              <button aria-label="Enviar" disabled={!texto.trim() || enviando} className="btn btn-blue !min-h-9 disabled:opacity-40"><Send size={15} aria-hidden /> Enviar</button>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}
