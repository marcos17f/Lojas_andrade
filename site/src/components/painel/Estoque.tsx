"use client";

import { AlertTriangle, ArrowDownLeft, ArrowUpRight, Boxes, CircleDollarSign, History, Package, PackageCheck, PackageMinus, Plus, Scale } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { dados as api } from "@/lib/dados";
import { brl, hojeISO } from "@/lib/datas";
import { intervalo } from "@/lib/periodos";
import type { EstoqueLinha, MovimentoEstoque, Produto, TipoMovimento } from "@/lib/tipos";
import { ComoUsar } from "./Ajuda";
import { Aviso, Carregando, inputCls, msgErro, useCarregar } from "./ui";

const POR_PAGINA = 20;
type Tipo = "entrada" | "saida" | "balanco";
const TIPOS: { id: Tipo; nome: string; sub: string }[] = [
  { id: "entrada", nome: "Entrada", sub: "Soma ao saldo da loja" },
  { id: "saida", nome: "Saída / perda", sub: "Tira do saldo da loja" },
  { id: "balanco", nome: "Balanço", sub: "Define o saldo contado" },
];

type Base = { produtos: Produto[]; lojas: { id: number; nome: string }[]; linhas: EstoqueLinha[] };
const qtd = (b: Base, produtoId: number, unidadeId: number) => b.linhas.find((l) => l.produtoId === produtoId && l.unidadeId === unidadeId)?.quantidade;

/** "Lançar movimento": entrada, saída ou balanço de um produto numa loja; grava o novo saldo. */
function Lancar({ base, inicial, voltar, pronto }: { base: Base; inicial: number | null; voltar: () => void; pronto: () => void }) {
  const [produtoId, setProdutoId] = useState<number | null>(inicial);
  const [busca, setBusca] = useState("");
  const [lojaId, setLojaId] = useState(base.lojas[0]?.id ?? 0);
  const [tipo, setTipo] = useState<Tipo>("entrada");
  const [quant, setQuant] = useState("");
  const [motivo, setMotivo] = useState("");
  const [erro, setErro] = useState("");
  const [salvando, setSalvando] = useState(false);
  const produto = base.produtos.find((p) => p.id === produtoId) ?? null;
  const termo = busca.trim().toLowerCase();
  const sugestoes = termo ? base.produtos.filter((p) => p.nome.toLowerCase().includes(termo)).slice(0, 8) : [];
  const atual = produto ? qtd(base, produto.id, lojaId) ?? 0 : 0;
  const n = Number(quant);
  const valido = quant.trim() !== "" && Number.isInteger(n) && n >= 0 && (tipo === "balanco" || n > 0);
  const novo = tipo === "entrada" ? atual + n : tipo === "saida" ? atual - n : n;

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (!produto || salvando) return;
    if (!valido) return setErro("Informe uma quantidade inteira válida.");
    setErro("");
    setSalvando(true);
    try {
      // o servidor trava o saldo, calcula e grava no histórico (duas pessoas lançando ao mesmo tempo não se atropelam)
      await api.movimentarEstoque({ produtoId: produto.id, unidadeId: lojaId, tipo: tipo === "entrada" ? "ENTRADA" : tipo === "saida" ? "SAIDA" : "BALANCO", quantidade: n, motivo: motivo.trim() || null });
      pronto();
    } catch (x) {
      setErro(msgErro(x));
    } finally {
      setSalvando(false);
    }
  }

  const rot = "grid gap-1.5 text-xs font-semibold text-gray-600";
  return (
    <form onSubmit={salvar} className="grid gap-4">
      <nav className="text-sm text-gray-500"><button type="button" className="font-semibold text-brand" onClick={voltar}>Estoque</button> › Lançar movimento</nav>
      <section className="card grid gap-5 p-5">
        <div>
          <h1 className="text-2xl font-semibold">Lançar movimento</h1>
          <p className="text-xs text-gray-500">Entrada, saída ou balanço de um produto numa loja.</p>
        </div>
        <div className="grid gap-5 lg:grid-cols-[1fr_280px]">
          <div className="grid content-start gap-4">
            <div className={rot}>
              <span>Produto <span className="text-red-600">*</span></span>
              {produto ? (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-line px-3 py-2 text-sm font-normal text-gray-800">
                  <b>{produto.nome}</b>
                  <button type="button" className="text-xs font-semibold text-brand" onClick={() => setProdutoId(null)}>Trocar</button>
                </div>
              ) : (
                <>
                  <input type="search" className={inputCls} value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar por nome" aria-label="Buscar produto" autoFocus />
                  {termo && (
                    <ul className="grid rounded-xl border border-line text-sm font-normal text-gray-800">
                      {sugestoes.length === 0 ? <li className="p-3 text-gray-500">Nenhum produto encontrado. Cadastre em Produtos/Serviços.</li>
                        : sugestoes.map((p) => <li key={p.id}><button type="button" className="w-full p-3 text-left hover:bg-gray-50" onClick={() => setProdutoId(p.id)}>{p.nome}</button></li>)}
                    </ul>
                  )}
                </>
              )}
            </div>
            <label className={rot}>Loja
              <select className={inputCls} value={lojaId} onChange={(e) => setLojaId(Number(e.target.value))}>{base.lojas.map((l) => <option key={l.id} value={l.id}>{l.nome}</option>)}</select>
            </label>
            <div className={rot}>
              <span>Tipo de lançamento</span>
              <div className="grid grid-cols-3 gap-1 rounded-xl bg-gray-100 p-1" role="radiogroup" aria-label="Tipo de lançamento">
                {TIPOS.map((t) => (
                  <button key={t.id} type="button" role="radio" aria-checked={tipo === t.id} onClick={() => setTipo(t.id)}
                    className={`grid rounded-lg p-2 text-center ${tipo === t.id ? "bg-white text-gray-900 shadow-sm" : "text-gray-500"}`}>
                    <span className="text-sm font-semibold">{t.nome}</span><span className="text-[11px] font-normal">{t.sub}</span>
                  </button>
                ))}
              </div>
            </div>
            <label className={`${rot} max-w-xs`}><span>{tipo === "balanco" ? "Saldo contado" : "Quantidade"} <span className="text-red-600">*</span></span>
              <input className={inputCls} inputMode="numeric" value={quant} onChange={(e) => setQuant(e.target.value)} required />
            </label>
            <label className={rot}>Motivo (opcional)
              <input className={inputCls} value={motivo} maxLength={200} onChange={(e) => setMotivo(e.target.value)}
                placeholder={tipo === "entrada" ? "Ex.: compra do fornecedor X" : tipo === "saida" ? "Ex.: quebrou, defeito, uso na loja" : "Ex.: contagem do mês"} />
            </label>
          </div>
          <aside className="grid content-start gap-2 rounded-2xl border border-line p-4 text-sm">
            <p className="font-semibold">Resumo</p>
            {!produto ? <p className="text-gray-500">Escolha o produto para ver o saldo.</p> : (
              <>
                {base.lojas.map((l) => <p key={l.id} className="flex justify-between"><span className="text-gray-500">{l.nome}</span><span className="tabular-nums">{qtd(base, produto.id, l.id) ?? "—"}</span></p>)}
                {valido && <p className={`flex justify-between border-t border-line pt-2 font-semibold ${novo < 0 ? "text-red-700" : ""}`}><span>Novo saldo</span><span className="tabular-nums">{novo}</span></p>}
              </>
            )}
          </aside>
        </div>
        <Aviso texto={erro} />
      </section>
      <div className="sticky bottom-0 z-20 flex justify-between gap-2 rounded-t-2xl border-t border-line bg-white/95 p-3 backdrop-blur">
        <button type="button" className="btn btn-line" onClick={voltar}>Cancelar</button>
        <button className="btn btn-blue" disabled={!produto || !valido || novo < 0 || salvando}>{salvando ? "Salvando…" : "Salvar lançamento"}</button>
      </div>
    </form>
  );
}

const NOME_TIPO: Record<TipoMovimento, { nome: string; Icone: typeof Plus; cor: string }> = {
  ENTRADA: { nome: "Entrada", Icone: ArrowDownLeft, cor: "bg-emerald-50 text-emerald-700" },
  SAIDA: { nome: "Saída", Icone: ArrowUpRight, cor: "bg-red-50 text-red-700" },
  BALANCO: { nome: "Balanço", Icone: Scale, cor: "bg-sky text-brand" },
  VENDA: { nome: "Venda", Icone: PackageMinus, cor: "bg-violet-50 text-violet-700" },
  OS: { nome: "OS entregue", Icone: PackageMinus, cor: "bg-amber/30 text-[#5b3d00]" },
};

/** Movimentações: tudo o que mudou o estoque, com quem, quando, por quê e o saldo que ficou. */
function Movimentacoes({ base }: { base: Base }) {
  const [periodo, setPeriodo] = useState(() => intervalo("30d"));
  const [produtoId, setProdutoId] = useState("");
  const [tipo, setTipo] = useState<"" | TipoMovimento>("");
  const [lista, setLista] = useState<MovimentoEstoque[] | null>(null);
  const [erro, setErro] = useState("");
  useEffect(() => {
    let vivo = true;
    setLista(null);
    api.movimentosEstoque(periodo.de, periodo.ate, produtoId ? Number(produtoId) : undefined).then((l) => vivo && setLista(l)).catch((x) => vivo && setErro(msgErro(x)));
    return () => {
      vivo = false;
    };
  }, [periodo.de, periodo.ate, produtoId]);
  const mostrados = (lista ?? []).filter((m) => !tipo || m.tipo === tipo);
  const loja = (id: number) => base.lojas.find((l) => l.id === id)?.nome ?? "—";
  return (
    <section className="card grid gap-3 p-4">
      <div className="flex flex-wrap items-end gap-2">
        <label className="grid gap-1 text-xs font-semibold text-gray-600">De<input type="date" className="h-10 text-sm" value={periodo.de} max={periodo.ate} onChange={(e) => setPeriodo({ ...periodo, de: e.target.value })} /></label>
        <label className="grid gap-1 text-xs font-semibold text-gray-600">Até<input type="date" className="h-10 text-sm" value={periodo.ate} min={periodo.de} max={hojeISO()} onChange={(e) => setPeriodo({ ...periodo, ate: e.target.value })} /></label>
        <label className="grid gap-1 text-xs font-semibold text-gray-600">Produto
          <select className="h-10 max-w-64 text-sm" value={produtoId} onChange={(e) => setProdutoId(e.target.value)}>
            <option value="">Todos os produtos</option>
            {base.produtos.filter((p) => p.ativo).sort((a, b) => a.nome.localeCompare(b.nome)).map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-xs font-semibold text-gray-600">Tipo
          <select className="h-10 text-sm" value={tipo} onChange={(e) => setTipo(e.target.value as "" | TipoMovimento)}>
            <option value="">Todos</option>{(Object.keys(NOME_TIPO) as TipoMovimento[]).map((t) => <option key={t} value={t}>{NOME_TIPO[t].nome}</option>)}
          </select>
        </label>
        <span className="ml-auto text-sm text-gray-500">{mostrados.length} movimento{mostrados.length === 1 ? "" : "s"}</span>
      </div>
      <Aviso texto={erro} />
      {!lista ? <p className="py-6 text-center text-sm text-gray-500">Carregando…</p> : mostrados.length === 0 ? (
        <div className="grid justify-items-center gap-1 py-10 text-center">
          <p className="font-semibold">Nenhuma movimentação no período</p>
          <p className="text-sm text-gray-500">Entradas, saídas, balanços, vendas e entregas de OS aparecem aqui.</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="text-left text-xs text-gray-500">
              <tr><th className="p-2 font-normal">Quando</th><th className="p-2 font-normal">Produto</th><th className="p-2 font-normal">Tipo</th><th className="p-2 text-right font-normal">Qtd</th><th className="p-2 text-right font-normal">Saldo</th><th className="p-2 font-normal">Motivo</th><th className="p-2 font-normal">Quem</th></tr>
            </thead>
            <tbody>
              {mostrados.map((m) => {
                const t = NOME_TIPO[m.tipo];
                return (
                  <tr key={m.id} className="border-t border-line">
                    <td className="whitespace-nowrap p-2 text-gray-600">{new Date(m.criadoEm).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</td>
                    <td className="p-2"><b className="[overflow-wrap:anywhere]">{m.produto ?? `#${m.produtoId}`}</b>{base.lojas.length > 1 && <span className="block text-xs text-gray-500">{loja(m.unidadeId)}</span>}</td>
                    <td className="p-2"><span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${t.cor}`}><t.Icone size={12} aria-hidden />{t.nome}</span></td>
                    <td className={`p-2 text-right font-semibold tabular-nums ${m.quantidade < 0 ? "text-red-600" : "text-emerald-700"}`}>{m.quantidade > 0 ? "+" : ""}{m.quantidade}</td>
                    <td className="p-2 text-right tabular-nums">{m.saldo}</td>
                    <td className="p-2 text-gray-600">{m.motivo ?? "—"}</td>
                    <td className="p-2 text-gray-600">{m.usuario ?? "sistema"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

/** Estoque: saldo por loja dos produtos do catálogo, indicadores, filtros e lançamento de entrada/saída/balanço. */
export function Estoque({ irPara }: { irPara?: (aba: string) => void }) {
  const carregar = useCallback(async () => {
    const [produtos, unidades, linhas] = await Promise.all([api.produtos(), api.unidades(), api.estoque()]);
    const lojas = unidades.flatMap((u) => (u.id != null && u.ativa ? [{ id: u.id, nome: u.nome }] : []));
    return { produtos, lojas, linhas };
  }, []);
  const { dados, erro, recarregar } = useCarregar(carregar);
  const [lancar, setLancar] = useState<{ produtoId: number | null } | null>(null);
  const [ok, setOk] = useState("");
  const [busca, setBusca] = useState("");
  const [loja, setLoja] = useState("");
  const [atalho, setAtalho] = useState<"" | "saldo" | "zerado" | "semContagem" | "minimo">("");
  const [aba, setAba] = useState<"produtos" | "movimentos">("produtos");
  const [pagina, setPagina] = useState(1);

  useEffect(() => {
    setPagina(1);
  }, [busca, loja, atalho]);

  if (!dados) return <Carregando erro={erro} />;
  if (lancar) return <Lancar base={dados} inicial={lancar.produtoId} voltar={() => setLancar(null)} pronto={() => { setLancar(null); setOk("Lançamento salvo."); recarregar(); }} />;

  const lojas = loja ? dados.lojas.filter((l) => String(l.id) === loja) : dados.lojas;
  const ativos = dados.produtos.filter((p) => p.ativo);
  const linha = ativos.map((p) => {
    const q = lojas.map((l) => qtd(dados, p.id, l.id));
    const total = q.reduce<number>((s, x) => s + (x ?? 0), 0);
    return { p, q, total, contado: q.some((x) => x != null), baixo: p.estoqueMinimo != null && total <= p.estoqueMinimo };
  });
  const termo = busca.trim().toLowerCase();
  const filtrados = linha
    .filter((r) => !termo || r.p.nome.toLowerCase().includes(termo))
    .filter((r) => (atalho === "saldo" ? r.total > 0 : atalho === "zerado" ? r.contado && r.total === 0 : atalho === "semContagem" ? !r.contado : atalho === "minimo" ? r.baixo : true))
    .sort((a, b) => a.p.nome.localeCompare(b.p.nome));
  const paginas = Math.max(1, Math.ceil(filtrados.length / POR_PAGINA));
  const pag = filtrados.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA);
  const valor = linha.reduce((s, r) => s + r.total * r.p.preco, 0);

  const cartoes = [
    { id: "" as const, nome: "Produtos", n: String(linha.length), Icone: Package, cor: "bg-sky text-brand" },
    { id: "saldo" as const, nome: "Com saldo", n: String(linha.filter((r) => r.total > 0).length), Icone: PackageCheck, cor: "bg-emerald-50 text-emerald-700" },
    { id: "zerado" as const, nome: "Zerados", n: String(linha.filter((r) => r.contado && r.total === 0).length), Icone: AlertTriangle, cor: "bg-amber/30 text-[#5b3d00]" },
    { id: "minimo" as const, nome: "No mínimo ou abaixo", n: String(linha.filter((r) => r.baixo).length), Icone: PackageMinus, cor: "bg-red-50 text-red-700" },
    { id: "semContagem" as const, nome: "Sem contagem", n: String(linha.filter((r) => !r.contado).length), Icone: Boxes, cor: "bg-gray-100 text-gray-600" },
  ];

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span aria-hidden className="grid size-11 place-items-center rounded-xl bg-sky text-brand"><Boxes size={20} /></span>
          <div>
            <h1 className="text-3xl font-semibold leading-tight">Estoque</h1>
            <p className="text-sm text-gray-500">Saldo por loja dos produtos de Produtos/Serviços. A agente só confirma que tem quando há saldo aqui.</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <ComoUsar aba="estoque" acao={() => setLancar({ produtoId: null })} />
          {irPara && <button className="btn btn-line" onClick={() => irPara("produtos")}><Package size={15} aria-hidden /> Cadastrar produto</button>}
          <button className="btn btn-blue" onClick={() => setLancar({ produtoId: null })}><Plus size={16} aria-hidden /> Lançar movimento</button>
        </div>
      </div>
      <Aviso tipo="ok" texto={ok} />

      <div role="tablist" aria-label="Visão do estoque" className="flex gap-5 border-b border-line">
        {([["produtos", "Produtos em estoque", Package], ["movimentos", "Movimentações", History]] as const).map(([id, nome, Icone]) => (
          <button key={id} role="tab" aria-selected={aba === id} onClick={() => setAba(id)}
            className={`-mb-px flex items-center gap-1.5 border-b-2 px-1 pb-2 text-sm font-semibold ${aba === id ? "border-brand text-brand" : "border-transparent text-gray-500"}`}><Icone size={15} aria-hidden /> {nome}</button>
        ))}
      </div>
      {aba === "movimentos" ? <Movimentacoes base={dados} /> : (<>
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-6">
        {cartoes.map((c) => (
          <li key={c.nome}>
            <button aria-pressed={atalho === c.id} onClick={() => setAtalho(atalho === c.id ? "" : c.id)}
              className={`card flex w-full items-center gap-3 p-4 text-left ${atalho === c.id && c.id ? "!border-brand ring-1 ring-brand" : ""}`}>
              <span aria-hidden className={`grid size-9 place-items-center rounded-lg ${c.cor}`}><c.Icone size={16} /></span>
              <span className="grid"><span className="text-xs text-gray-500">{c.nome}</span><span className="text-xl font-bold tabular-nums">{c.n}</span></span>
            </button>
          </li>
        ))}
        <li className="card flex items-center gap-3 p-4" title="Saldo × preço de venda do cadastro">
          <span aria-hidden className="grid size-9 place-items-center rounded-lg bg-violet-50 text-violet-700"><CircleDollarSign size={16} /></span>
          <span className="grid"><span className="text-xs text-gray-500">Valor em estoque (venda)</span><span className="text-xl font-bold tabular-nums">{brl(valor)}</span></span>
        </li>
      </ul>

      <div className="card flex flex-wrap items-center gap-2 p-3">
        <input type="search" aria-label="Buscar no estoque" placeholder="Buscar por nome" className="h-10 w-64 px-3 text-sm" value={busca} onChange={(e) => setBusca(e.target.value)} />
        <select aria-label="Loja" className="h-10 text-sm" value={loja} onChange={(e) => setLoja(e.target.value)}>
          <option value="">Todas as lojas</option>
          {dados.lojas.map((l) => <option key={l.id} value={l.id}>{l.nome}</option>)}
        </select>
      </div>

      <section className="card grid gap-3 p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-semibold">Produtos em estoque</h2>
          <span className="text-sm text-gray-500">{filtrados.length} produto{filtrados.length === 1 ? "" : "s"}</span>
        </div>
        {filtrados.length === 0 ? (
          <div className="grid justify-items-center gap-2 py-10 text-center">
            <p className="font-semibold">Nenhum produto encontrado</p>
            <p className="text-sm text-gray-500">O estoque usa os produtos ativos de Produtos/Serviços.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm">
              <thead className="text-left text-xs text-gray-500">
                <tr>
                  <th className="p-2 font-normal">Produto</th>
                  {lojas.map((l) => <th key={l.id} className="p-2 text-right font-normal">{l.nome}</th>)}
                  {lojas.length > 1 && <th className="p-2 text-right font-normal">Total</th>}
                  <th className="p-2 text-right font-normal">Mínimo</th>
                  <th className="p-2 text-right font-normal">Valor</th>
                </tr>
              </thead>
              <tbody>
                {pag.map((r) => (
                  <tr key={r.p.id} className="cursor-pointer border-t border-line hover:bg-gray-50" onClick={() => setLancar({ produtoId: r.p.id })} title="Lançar movimento deste produto">
                    <td className="p-2"><b className="[overflow-wrap:anywhere]">{r.p.nome}</b><br /><span className="text-xs text-gray-500">{brl(r.p.preco)}</span></td>
                    {r.q.map((x, i) => <td key={lojas[i].id} className={`p-2 text-right tabular-nums ${x == null ? "text-gray-400" : x === 0 ? "font-semibold text-amber-700" : ""}`}>{x ?? "—"}</td>)}
                    {lojas.length > 1 && <td className="p-2 text-right font-semibold tabular-nums">{r.contado ? r.total : "—"}</td>}
                    <td className={`p-2 text-right tabular-nums ${r.baixo ? "font-semibold text-red-600" : "text-gray-500"}`}>{r.p.estoqueMinimo ?? "—"}{r.baixo && <span className="sr-only"> (no mínimo ou abaixo)</span>}</td>
                    <td className="p-2 text-right tabular-nums">{r.contado ? brl(r.total * r.p.preco) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="flex items-center justify-end gap-2 text-sm">
          <button className="btn btn-line !min-h-9" disabled={pagina <= 1} onClick={() => setPagina(pagina - 1)}>Anterior</button>
          <span className="tabular-nums text-gray-500">{pagina} / {paginas}</span>
          <button className="btn btn-line !min-h-9" disabled={pagina >= paginas} onClick={() => setPagina(pagina + 1)}>Próxima</button>
        </div>
      </section>
      </>)}
    </div>
  );
}
