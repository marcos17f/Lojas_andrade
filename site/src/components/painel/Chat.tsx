"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { dados as api } from "@/lib/dados";
import { formatarTelefone } from "@/lib/datas";
import type { Quadro, TagKanban } from "@/lib/tipos";
import { Conversa, desde } from "./Atendimentos";
import { Avatar, Aviso, Titulo, inputCls, msgErro } from "./ui";

/**
 * Caixa do WhatsApp: conversas à esquerda, histórico e resposta à direita (mesma conversa do Kanban).
 * shortcut: lista as conversas do funil padrão; se a loja passar a usar vários funis, juntar os quadros aqui.
 */
export function Chat() {
  const [quadro, setQuadro] = useState<Quadro | null>(null);
  const [tags, setTags] = useState<TagKanban[]>([]);
  const [atualId, setAtualId] = useState<number | null>(null);
  const [busca, setBusca] = useState("");
  const [soNaoLidas, setSoNaoLidas] = useState(false);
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

  const cards = useMemo(
    () => (quadro?.colunas.flatMap((c) => c.cards) ?? []).sort((a, b) => b.atualizadoEm.localeCompare(a.atualizadoEm)),
    [quadro],
  );
  const filtrados = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    const digitos = busca.replace(/\D/g, "");
    return cards.filter((c) => {
      if (soNaoLidas && !c.naoLida) return false;
      if (!termo) return true;
      return c.nome.toLowerCase().includes(termo) || (digitos.length >= 3 && c.whatsapp.includes(digitos));
    });
  }, [cards, busca, soNaoLidas]);
  const atual = cards.find((c) => c.id === atualId) ?? null;

  function abrir(id: number) {
    setAtualId(id);
    const c = cards.find((x) => x.id === id);
    if (c?.naoLida) api.marcarLida(c.conversaId).then(carregar).catch(() => undefined);
  }

  return (
    <div className="grid gap-4">
      <Titulo sub="Atendimento no WhatsApp pelo painel. As mensagens chegam pela Evolution e a agente de IA responde.">Mensagens & Chat</Titulo>
      <Aviso texto={erro} />
      <div className="grid h-[calc(100dvh-12rem)] min-h-[28rem] gap-4 lg:grid-cols-[22rem_1fr]">
        <aside className={`min-h-0 flex-col rounded-2xl bg-white p-2 ring-1 ring-line ${atual ? "hidden lg:flex" : "flex"}`}>
          <div className="mb-2 flex items-center gap-1.5 p-1">
            <input type="search" aria-label="Buscar conversa" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar nome ou WhatsApp…" className={`${inputCls} !min-h-10 text-sm`} />
            <button type="button" aria-pressed={soNaoLidas} onClick={() => setSoNaoLidas((v) => !v)}
              className={`min-h-10 shrink-0 rounded-full px-3 text-xs font-bold ${soNaoLidas ? "bg-brand text-white" : "bg-black/5 text-ink/75"}`}>
              Não lidas
            </button>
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
                  <span className="text-[11px] text-ink/50">{desde(c.atualizadoEm)}</span>
                  {c.naoLida && <span className="size-2.5 rounded-full bg-emerald-500" aria-label="não lida" />}
                </div>
              </button>
            ))}
          </div>
        </aside>

        <section className={`min-h-0 ${atual ? "block" : "hidden lg:block"}`}>
          {atual && quadro ? (
            <Conversa key={atual.id} embutido card={atual} quadro={quadro} tags={tags} fechar={() => setAtualId(null)} mudou={carregar} />
          ) : (
            <p className="grid h-full place-items-center rounded-2xl bg-white p-8 text-sm text-ink/60 ring-1 ring-line">Selecione uma conversa para responder.</p>
          )}
        </section>
      </div>
    </div>
  );
}
