"use client";

import { Archive, ArchiveRestore, Star } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { dados as api } from "@/lib/dados";
import { formatarTelefone } from "@/lib/datas";
import type { CardKanban, Quadro, TagKanban, Usuario } from "@/lib/tipos";
import { Conversa, desde } from "./Atendimentos";
import { Avatar, Aviso, Titulo, inputCls, msgErro } from "./ui";

/**
 * Caixa do WhatsApp: conversas à esquerda, histórico e resposta à direita (mesma conversa do Kanban).
 * shortcut: lista as conversas do funil padrão; se a loja passar a usar vários funis, juntar os quadros aqui.
 */
/** Sem resposta da equipe por mais que isso, a conversa entra em "Prazo vencido". */
const PRAZO_MIN = 15;

type Filtro = "todas" | "naoLidas" | "favoritas" | "minhas" | "semResponsavel" | "arquivadas";
const FILTROS: { id: Filtro; nome: string }[] = [
  { id: "todas", nome: "Todas" },
  { id: "naoLidas", nome: "Não lidas" },
  { id: "favoritas", nome: "Favoritas" },
  { id: "minhas", nome: "Minhas" },
  { id: "semResponsavel", nome: "Sem responsável" },
  { id: "arquivadas", nome: "Arquivadas" },
];

const vencida = (c: CardKanban) => c.naoLida && Date.now() - new Date(c.atualizadoEm).getTime() > PRAZO_MIN * 60_000;

export function Chat({ eu }: { eu: Usuario | null }) {
  const [quadro, setQuadro] = useState<Quadro | null>(null);
  const [tags, setTags] = useState<TagKanban[]>([]);
  const [atualId, setAtualId] = useState<number | null>(null);
  const [busca, setBusca] = useState("");
  const [filtro, setFiltro] = useState<Filtro>("todas");
  const [soVencidas, setSoVencidas] = useState(false);
  const [erro, setErro] = useState("");

  const carregar = useCallback(() => {
    api.quadro().then((q) => { setQuadro(q); setErro(""); }).catch((e) => setErro(msgErro(e)));
  }, []);

  useEffect(() => {
    carregar();
    api.tagsKanban().then(setTags).catch(() => undefined);
    let espera: ReturnType<typeof setTimeout> | undefined;
    const parar = api.escutarQuadro(() => {
      clearTimeout(espera);
      espera = setTimeout(carregar, 250);
    });
    const t = setInterval(carregar, 30_000);
    return () => {
      parar();
      clearTimeout(espera);
      clearInterval(t);
    };
  }, [carregar]);

  // as conversas do simulador da agente (DDD 00) não são clientes: ficam fora da caixa
  const cards = useMemo(
    () => (quadro?.colunas.flatMap((c) => c.cards) ?? []).filter((c) => !c.whatsapp.startsWith("5500000000")).sort((a, b) => b.atualizadoEm.localeCompare(a.atualizadoEm)),
    [quadro],
  );
  const ativas = cards.filter((c) => !c.arquivada);
  const minha = useCallback((c: CardKanban) => !!eu && !!c.responsavel && [eu.nome, eu.login].some((x) => x.toLowerCase() === c.responsavel!.toLowerCase()), [eu]);
  const filtrados = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    const digitos = busca.replace(/\D/g, "");
    return cards.filter((c) => {
      if (filtro === "arquivadas" ? !c.arquivada : c.arquivada) return false;
      if (filtro === "naoLidas" && !c.naoLida) return false;
      if (filtro === "favoritas" && !c.favorita) return false;
      if (filtro === "minhas" && !minha(c)) return false;
      if (filtro === "semResponsavel" && c.responsavel) return false;
      if (soVencidas && !vencida(c)) return false;
      if (!termo) return true;
      return c.nome.toLowerCase().includes(termo) || (digitos.length >= 3 && c.whatsapp.includes(digitos));
    });
  }, [cards, busca, filtro, soVencidas, minha]);
  const atual = cards.find((c) => c.id === atualId) ?? null;

  function abrir(id: number) {
    setAtualId(id);
    const c = cards.find((x) => x.id === id);
    if (c?.naoLida) api.marcarLida(c.conversaId).then(carregar).catch(() => undefined);
  }

  async function marcar(acao: "favorita" | "arquivada", c: CardKanban) {
    try {
      if (acao === "favorita") await api.marcarFavorita(c.conversaId, !c.favorita);
      else {
        await api.arquivarConversa(c.conversaId, !c.arquivada);
        if (!c.arquivada) setAtualId(null);
      }
      carregar();
    } catch (e) {
      setErro(msgErro(e));
    }
  }

  const indicador = (rotulo: string, n: number, ativo: boolean, onClick: () => void, cor: string) => (
    <button type="button" onClick={onClick} aria-pressed={ativo}
      className={`flex items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold ring-1 ${ativo ? "bg-sky text-brand ring-brand" : "bg-white ring-line hover:bg-gray-50"}`}>
      <span className={`grid min-w-6 place-items-center rounded-full px-1.5 py-0.5 text-[11px] font-bold ${cor}`}>{n}</span>{rotulo}
    </button>
  );

  return (
    <div className="grid gap-4">
      <Titulo sub="Atendimento no WhatsApp pelo painel. As mensagens chegam pela Evolution e a agente de IA responde.">Mensagens & Chat</Titulo>
      <Aviso texto={erro} />
      <div className="flex flex-wrap gap-2">
        {indicador("Aguardando", ativas.filter((c) => c.naoLida).length, filtro === "naoLidas" && !soVencidas, () => { setFiltro("naoLidas"); setSoVencidas(false); }, "bg-emerald-100 text-emerald-700")}
        {indicador(`Prazo vencido (+${PRAZO_MIN} min)`, ativas.filter(vencida).length, soVencidas, () => { setFiltro("todas"); setSoVencidas(!soVencidas); }, "bg-red-100 text-red-700")}
        {indicador("Sem responsável", ativas.filter((c) => !c.responsavel).length, filtro === "semResponsavel", () => { setFiltro("semResponsavel"); setSoVencidas(false); }, "bg-amber/30 text-[#5b3d00]")}
      </div>
      <div className="grid h-[calc(100dvh-12rem)] min-h-[28rem] gap-4 lg:grid-cols-[22rem_1fr]">
        <aside className={`min-h-0 flex-col rounded-2xl bg-white p-2 ring-1 ring-line ${atual ? "hidden lg:flex" : "flex"}`}>
          <div className="mb-2 grid gap-2 p-1">
            <input type="search" aria-label="Buscar conversa" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar nome ou WhatsApp…" className={`${inputCls} !min-h-10 text-sm`} />
            <div role="tablist" aria-label="Filtrar conversas" className="flex gap-1 overflow-x-auto pb-1">
              {FILTROS.map((f) => (
                <button key={f.id} type="button" role="tab" aria-selected={filtro === f.id} onClick={() => { setFiltro(f.id); setSoVencidas(false); }}
                  className={`min-h-8 shrink-0 rounded-full px-3 text-xs font-bold ${filtro === f.id ? "bg-brand text-white" : "bg-black/5 text-ink/75"}`}>
                  {f.nome}
                </button>
              ))}
            </div>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            {!quadro && !erro && <p className="p-4 text-sm text-ink/60">Carregando…</p>}
            {quadro && filtrados.length === 0 && (
              <p className="p-4 text-sm text-ink/60">{cards.length ? "Nenhuma conversa com esse filtro." : "Nenhuma conversa ainda. Elas aparecem quando um cliente escreve no WhatsApp."}</p>
            )}
            {filtrados.map((c) => (
              <button key={c.id} type="button" onClick={() => abrir(c.id)}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left ${atualId === c.id ? "bg-sky" : "hover:bg-black/5"}`}>
                <Avatar nome={c.nome} />
                <div className="min-w-0 flex-1">
                  <p className={`truncate ${c.naoLida ? "font-extrabold" : "font-bold"}`}>{c.nome}</p>
                  <p className="truncate text-sm text-ink/60">{formatarTelefone(c.whatsapp)}</p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <span className={`text-[11px] ${vencida(c) ? "font-bold text-red-600" : "text-ink/50"}`}>{desde(c.atualizadoEm)}</span>
                  <span className="flex items-center gap-1">
                    {c.favorita && <Star size={12} className="fill-amber text-amber" aria-label="favorita" />}
                    {c.naoLida && <span className="size-2.5 rounded-full bg-emerald-500" aria-label="não lida" />}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </aside>

        <section className={`min-h-0 ${atual ? "block" : "hidden lg:block"}`}>
          {atual && quadro ? (
            <div className="flex h-full min-h-0 flex-col gap-2">
              <div className="flex justify-end gap-2">
                <button type="button" className="btn btn-line !min-h-9 !text-xs" aria-pressed={!!atual.favorita} onClick={() => marcar("favorita", atual)}>
                  <Star size={14} className={`mr-1 inline ${atual.favorita ? "fill-amber text-amber" : ""}`} aria-hidden />{atual.favorita ? "Favorita" : "Favoritar"}
                </button>
                <button type="button" className="btn btn-line !min-h-9 !text-xs" onClick={() => marcar("arquivada", atual)}>
                  {atual.arquivada ? <><ArchiveRestore size={14} className="mr-1 inline" aria-hidden />Desarquivar</> : <><Archive size={14} className="mr-1 inline" aria-hidden />Arquivar</>}
                </button>
              </div>
              <div className="min-h-0 flex-1">
                <Conversa key={atual.id} embutido card={atual} quadro={quadro} tags={tags} fechar={() => setAtualId(null)} mudou={carregar} />
              </div>
            </div>
          ) : (
            <p className="grid h-full place-items-center rounded-2xl bg-white p-8 text-sm text-ink/60 ring-1 ring-line">Selecione uma conversa para responder.</p>
          )}
        </section>
      </div>
    </div>
  );
}
