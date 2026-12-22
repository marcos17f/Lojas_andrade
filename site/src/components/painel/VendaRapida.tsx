"use client";

import { useCallback, useState } from "react";
import { dados as api } from "@/lib/dados";
import { brl, formatarData, formatarTelefone } from "@/lib/datas";
import { FORMAS_PAGAMENTO, type Cliente, type VendaResposta } from "@/lib/tipos";
import { Aviso, Campo, Carregando, Painel, inputCls, msgErro, useCarregar } from "./ui";

type Linha = { produtoId: number; qtd: number; diasGarantia?: number };

export const FORMAS: Record<string, string> = { PIX: "Pix", DINHEIRO: "Dinheiro", CARTAO_DEBITO: "Cartão de débito", CARTAO_CREDITO: "Cartão de crédito" };

export function VendaRapida() {
  const carregar = useCallback(async () => {
    const [produtos, categorias, unidades] = await Promise.all([api.produtos(), api.categorias(), api.unidades().catch(() => [])]);
    return { produtos: produtos.filter((p) => p.ativo), categorias, unidades: unidades.filter((u) => u.ativa && u.id !== undefined) };
  }, []);
  const { dados, erro } = useCarregar(carregar);
  const [linhas, setLinhas] = useState<Linha[]>([]);
  const [busca, setBusca] = useState("");
  const [achados, setAchados] = useState<Cliente[]>([]);
  const [cliente, setCliente] = useState<Cliente | null>(null);
  const [unidadeId, setUnidadeId] = useState<number | undefined>(undefined);
  const [forma, setForma] = useState("PIX");
  const [msg, setMsg] = useState("");
  const [feita, setFeita] = useState<VendaResposta | null>(null);
  const [enviando, setEnviando] = useState(false);

  if (!dados) return <Carregando erro={erro} />;
  const prod = (id: number) => dados.produtos.find((p) => p.id === id)!;
  const prazo = (id: number) => dados.categorias.find((c) => c.id === prod(id).categoriaId)?.garantiaDias ?? 0;
  const total = linhas.reduce((s, l) => s + prod(l.produtoId).preco * l.qtd, 0);

  function adicionar(produtoId: number) {
    setLinhas((ls) => {
      const existe = ls.find((l) => l.produtoId === produtoId);
      return existe ? ls.map((l) => (l === existe ? { ...l, qtd: l.qtd + 1 } : l)) : [...ls, { produtoId, qtd: 1 }];
    });
  }
  const mudar = (i: number, parcial: Partial<Linha>) => setLinhas((ls) => ls.map((l, k) => (k === i ? { ...l, ...parcial } : l)));

  async function buscarCliente(q: string) {
    setBusca(q);
    setAchados(q.trim().length >= 2 ? await api.clientes(q).catch(() => []) : []);
  }

  const unidadeSelecionada = unidadeId ?? dados.unidades[0]?.id;

  async function finalizar() {
    setMsg("");
    setEnviando(true);
    try {
      setFeita(await api.vender({ clienteId: cliente?.id, unidadeId: unidadeSelecionada, formaPagamento: forma, itens: linhas }));
      setLinhas([]);
      setCliente(null);
      setBusca("");
    } catch (e) {
      setMsg(msgErro(e));
    } finally {
      setEnviando(false);
    }
  }

  if (feita) {
    return (
      <Painel titulo="Venda registrada">
        <p className="font-display text-3xl font-extrabold tabular-nums">{brl(feita.total)}</p>
        {feita.garantias.length > 0 && (
          <div className="grid gap-2">
            <p className="text-sm font-bold">Garantias geradas (passe o código ao cliente):</p>
            {feita.garantias.map((g) => (
              <p key={g.codigo} className="rounded-xl bg-sky p-3 font-mono text-lg tracking-widest">
                {g.codigo} <span className="font-sans text-sm tracking-normal">vale até {formatarData(g.fim)}</span>
              </p>
            ))}
          </div>
        )}
        {feita.codigoRecibo && (
          <div className="flex flex-wrap gap-2">
            <a className="btn btn-line" href={`/recibo/${feita.codigoRecibo}`} target="_blank" rel="noreferrer">Recibo (imprimir)</a>
            <a className="btn btn-line" target="_blank" rel="noreferrer"
              href={`https://wa.me/?text=${encodeURIComponent(`Seu recibo: ${window.location.origin}/recibo/${feita.codigoRecibo}`)}`}>Enviar recibo no WhatsApp</a>
          </div>
        )}
        <button className="btn btn-blue" onClick={() => setFeita(null)}>
          Nova venda
        </button>
      </Painel>
    );
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
      <Painel titulo="Produtos">
        <ul className="grid gap-2 sm:grid-cols-2">
          {dados.produtos.map((p) => (
            <li key={p.id}>
              <button onClick={() => adicionar(p.id)} className="flex min-h-14 w-full items-center justify-between gap-3 rounded-xl border border-line bg-white px-4 text-left active:scale-[0.98]">
                <span className="min-w-0 [overflow-wrap:anywhere]">{p.nome}</span>
                <span className="shrink-0 font-bold tabular-nums">{brl(p.preco)}</span>
              </button>
            </li>
          ))}
        </ul>
      </Painel>

      <Painel titulo="Venda">
        {linhas.length === 0 && <p className="text-ink/70">Toque num produto para adicionar.</p>}
        <ul className="grid gap-3">
          {linhas.map((l, i) => (
            <li key={l.produtoId} className="grid gap-2 rounded-xl bg-sky p-3">
              <div className="flex justify-between gap-2">
                <span className="min-w-0 font-bold [overflow-wrap:anywhere]">{prod(l.produtoId).nome}</span>
                <button aria-label="Remover" className="shrink-0 px-2 font-bold" onClick={() => setLinhas((ls) => ls.filter((_, k) => k !== i))}>
                  ✕
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-sm">
                <label className="flex items-center gap-2">
                  Qtd
                  <input type="number" min={1} inputMode="numeric" value={l.qtd} onChange={(e) => mudar(i, { qtd: Math.max(1, Number(e.target.value) || 1) })} className="min-h-11 w-20 rounded-lg border border-line px-3" />
                </label>
                {prazo(l.produtoId) > 0 || l.diasGarantia ? (
                  <label className="flex items-center gap-2">
                    Garantia (dias)
                    <input
                      type="number"
                      min={0}
                      inputMode="numeric"
                      placeholder={String(prazo(l.produtoId))}
                      value={l.diasGarantia ?? ""}
                      onChange={(e) => mudar(i, { diasGarantia: e.target.value === "" ? undefined : Math.max(0, Number(e.target.value)) })}
                      className="min-h-11 w-24 rounded-lg border border-line px-3"
                    />
                  </label>
                ) : (
                  <span className="text-ink/60">Sem garantia</span>
                )}
              </div>
            </li>
          ))}
        </ul>

        <div className="grid gap-2">
          <Campo rotulo="Cliente (opcional; obrigatório se tiver garantia)">
            <input className={inputCls} value={cliente ? cliente.nome : busca} onChange={(e) => (setCliente(null), buscarCliente(e.target.value))} placeholder="Buscar por nome ou telefone" />
          </Campo>
          {!cliente && achados.length > 0 && (
            <ul className="grid gap-1">
              {achados.slice(0, 5).map((c) => (
                <li key={c.id}>
                  <button className="min-h-11 w-full rounded-lg bg-sky px-3 text-left text-sm" onClick={() => (setCliente(c), setAchados([]))}>
                    {c.nome} · {formatarTelefone(c.whatsapp)}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {dados.unidades.length > 0 && (
          <Campo rotulo="Loja (baixa no estoque)">
            <select className={inputCls} value={unidadeSelecionada ?? ""} onChange={(e) => setUnidadeId(e.target.value ? Number(e.target.value) : undefined)}>
              {dados.unidades.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.nome}
                </option>
              ))}
            </select>
          </Campo>
        )}

        <Campo rotulo="Forma de pagamento">
          <select className={inputCls} value={forma} onChange={(e) => setForma(e.target.value)}>
            {FORMAS_PAGAMENTO.map((f) => (
              <option key={f} value={f}>
                {FORMAS[f]}
              </option>
            ))}
          </select>
        </Campo>

        <p className="flex items-baseline justify-between font-display text-2xl font-extrabold">
          Total <span className="tabular-nums">{brl(total)}</span>
        </p>
        <Aviso texto={msg} />
        <button className="btn btn-blue" disabled={linhas.length === 0 || enviando} onClick={finalizar}>
          {enviando ? "Registrando…" : "Finalizar venda"}
        </button>
      </Painel>
    </div>
  );
}
