"use client";

import { FileSpreadsheet, Package, Plus, Wrench, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { dados as api } from "@/lib/dados";
import { brl } from "@/lib/datas";
import type { Produto, Servico } from "@/lib/tipos";
import { ComoUsar } from "./Ajuda";
import { ImportarPlanilha, type Coluna } from "./ImportarPlanilha";

const COLUNAS_PRODUTO: Coluna[] = [
  { campo: "nome", rotulo: "Nome", nomes: ["nome", "produto", "descricao", "nome do produto"], obrigatoria: true },
  { campo: "preco", rotulo: "Preço", nomes: ["preco", "preco de venda", "valor", "venda", "preco venda"] },
  { campo: "custo", rotulo: "Custo", nomes: ["custo", "preco de custo", "custo unitario"] },
  { campo: "categoria", rotulo: "Categoria", nomes: ["categoria", "grupo", "tipo"] },
  { campo: "estoqueMinimo", rotulo: "Estoque mínimo", nomes: ["estoque minimo", "minimo", "qtd minima"] },
];
import { Aviso, Carregando, inputCls, msgErro, useCarregar } from "./ui";

const POR_PAGINA = 20;

type Item =
  | { tipo: "produto"; chave: string; nome: string; preco: number; ativo: boolean; categoria: string; p: Produto }
  | { tipo: "servico"; chave: string; nome: string; preco: number; ativo: boolean; categoria: string; s: Servico };

type Form = { tipo: "produto" | "servico"; id?: number; nome: string; preco: string; custo: string; minimo: string; ativo: boolean; categoriaId: number; fotoUrl: string; publicado: boolean; prazoDias: string; garantiaDias: string };

const num = (s: string) => Number(s.replace(/\./g, "").replace(",", "."));
const dec = (n: number) => String(n).replace(".", ",");

function formDe(i: Item | null, tipo: Form["tipo"], categoriaId: number): Form {
  const base: Form = { tipo, nome: "", preco: "", custo: "", minimo: "", ativo: true, categoriaId, fotoUrl: "", publicado: true, prazoDias: "1", garantiaDias: "90" };
  if (!i) return base;
  if (i.tipo === "produto") return { ...base, tipo: "produto", id: i.p.id, nome: i.p.nome, preco: dec(i.p.preco), custo: i.p.custo == null ? "" : dec(i.p.custo), minimo: i.p.estoqueMinimo == null ? "" : String(i.p.estoqueMinimo), ativo: i.p.ativo, categoriaId: i.p.categoriaId, fotoUrl: i.p.fotoUrl ?? "", publicado: i.p.publicado };
  return { ...base, tipo: "servico", id: i.s.id, nome: i.s.nome, preco: dec(i.s.preco), ativo: i.s.ativo, prazoDias: String(i.s.prazoDias), garantiaDias: String(i.s.garantiaDias) };
}

/** Janela "Novo item / Editar item": produto (categoria, foto, site) ou serviço de mão de obra (prazo, garantia). */
function Editor({ inicial, categorias, fechar, salvo }: { inicial: Form; categorias: { id: number; nome: string }[]; fechar: () => void; salvo: () => void }) {
  const [f, setF] = useState(inicial);
  const [erro, setErro] = useState("");
  const [salvando, setSalvando] = useState(false);
  const novo = f.id == null;

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (salvando) return;
    const preco = num(f.preco);
    if (!(preco >= 0)) return setErro("Preço inválido.");
    setErro("");
    setSalvando(true);
    try {
      if (f.tipo === "produto") {
        const custo = f.custo.trim() ? num(f.custo) : null;
        if (custo != null && !(custo >= 0)) throw new Error("Custo inválido.");
        const minimo = f.minimo.trim() ? Number(f.minimo) : null;
        if (minimo != null && !(Number.isInteger(minimo) && minimo >= 0)) throw new Error("Estoque mínimo inválido.");
        await api.salvarProduto({ id: f.id, nome: f.nome.trim(), categoriaId: f.categoriaId, preco, custo, estoqueMinimo: minimo, fotoUrl: f.fotoUrl.trim() || null, publicado: f.publicado, ativo: f.ativo });
      } else {
        await api.salvarServico({ id: f.id, nome: f.nome.trim(), preco, prazoDias: Number(f.prazoDias) || 0, garantiaDias: Number(f.garantiaDias) || 0, ativo: f.ativo });
      }
      salvo();
    } catch (x) {
      setErro(msgErro(x));
    } finally {
      setSalvando(false);
    }
  }

  const rot = "grid gap-1.5 text-xs font-semibold text-gray-600";
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/30 p-4" role="dialog" aria-modal aria-label={novo ? "Novo item" : "Editar item"}>
      <form onSubmit={salvar} className="card grid max-h-[90vh] w-full max-w-xl gap-4 overflow-y-auto p-5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold">{novo ? "Novo item" : "Editar item"}</h2>
            <p className="text-xs text-gray-500">Produtos aparecem na venda e no site; serviços entram no orçamento da OS.</p>
          </div>
          <button type="button" aria-label="Fechar" className="text-gray-400 hover:text-gray-700" onClick={fechar}><X size={18} /></button>
        </div>
        {novo && (
          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Tipo">
            {(["produto", "servico"] as const).map((t) => (
              <button key={t} type="button" role="radio" aria-checked={f.tipo === t} onClick={() => setF({ ...f, tipo: t })}
                className={`flex items-center justify-center gap-2 rounded-xl border p-3 text-sm font-semibold ${f.tipo === t ? "border-brand bg-sky text-brand" : "border-line"}`}>
                {t === "produto" ? <Package size={16} aria-hidden /> : <Wrench size={16} aria-hidden />} {t === "produto" ? "Produto" : "Serviço"}
              </button>
            ))}
          </div>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          <label className={`${rot} sm:col-span-2`}>Nome <span className="sr-only">obrigatório</span>
            <input className={inputCls} value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} required maxLength={120} placeholder={f.tipo === "produto" ? "Ex.: Película 3D iPhone 13" : "Ex.: Troca de tela"} />
          </label>
          <label className={rot}>Preço (R$)
            <input className={inputCls} inputMode="decimal" value={f.preco} onChange={(e) => setF({ ...f, preco: e.target.value })} required />
          </label>
          {f.tipo === "produto" ? (
            <>
              <label className={rot}>Categoria
                <select className={inputCls} value={f.categoriaId} onChange={(e) => setF({ ...f, categoriaId: Number(e.target.value) })}>
                  {categorias.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
                </select>
              </label>
              <label className={rot}>Custo (R$, só a loja vê)
                <input className={inputCls} inputMode="decimal" value={f.custo} onChange={(e) => setF({ ...f, custo: e.target.value })} placeholder="Quanto a loja paga" />
              </label>
              <label className={rot}>Estoque mínimo (opcional)
                <input className={inputCls} inputMode="numeric" value={f.minimo} onChange={(e) => setF({ ...f, minimo: e.target.value })} placeholder="Avisa quando chegar nesse saldo" />
              </label>
              <p className="self-end pb-3 text-xs text-gray-500">{f.custo.trim() && num(f.preco) > 0 ? `Margem: ${Math.round(((num(f.preco) - num(f.custo)) / num(f.preco)) * 100)}%` : "Com o custo, o Financeiro mostra o lucro bruto."}</p>
              <label className={`${rot} sm:col-span-2`}>Link da foto (opcional)
                <input className={inputCls} value={f.fotoUrl} onChange={(e) => setF({ ...f, fotoUrl: e.target.value })} placeholder="https://... ou /media/fotos/..." />
              </label>
            </>
          ) : (
            <>
              <label className={rot}>Prazo (dias)
                <input className={inputCls} inputMode="numeric" value={f.prazoDias} onChange={(e) => setF({ ...f, prazoDias: e.target.value })} />
              </label>
              <label className={rot}>Garantia (dias)
                <input className={inputCls} inputMode="numeric" value={f.garantiaDias} onChange={(e) => setF({ ...f, garantiaDias: e.target.value })} />
              </label>
            </>
          )}
        </div>
        <div className="grid gap-2 text-sm">
          <label className="flex items-center gap-3"><input type="checkbox" className="h-5 w-5" checked={f.ativo} onChange={(e) => setF({ ...f, ativo: e.target.checked })} /> Ativo</label>
          {f.tipo === "produto" && <label className="flex items-center gap-3"><input type="checkbox" className="h-5 w-5" checked={f.publicado} onChange={(e) => setF({ ...f, publicado: e.target.checked })} /> Mostrar no site</label>}
        </div>
        <Aviso texto={erro} />
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-line" onClick={fechar}>Cancelar</button>
          <button className="btn btn-blue" disabled={salvando || (f.tipo === "produto" && !f.categoriaId)}>{salvando ? "Salvando…" : novo ? "Cadastrar" : "Salvar"}</button>
        </div>
      </form>
    </div>
  );
}

/** Produtos e serviços: catálogo único (abas Todos/Produtos/Serviços), filtros, lista paginada e cadastro em janela. */
export function Produtos({ dono = false }: { dono?: boolean }) {
  const carregar = useCallback(async () => {
    const [produtos, categorias, servicos] = await Promise.all([api.produtos(), api.categorias(), api.servicos()]);
    return { produtos, categorias, servicos };
  }, []);
  const { dados, erro, recarregar } = useCarregar(carregar);
  const [aba, setAba] = useState<"" | "produto" | "servico">("");
  const [importando, setImportando] = useState(false);
  const [busca, setBusca] = useState("");
  const [categoria, setCategoria] = useState("");
  const [status, setStatus] = useState("");
  const [ordem, setOrdem] = useState<"nome" | "maior" | "menor">("nome");
  const [pagina, setPagina] = useState(1);
  const [editor, setEditor] = useState<Form | null>(null);

  useEffect(() => {
    setPagina(1);
  }, [aba, busca, categoria, status, ordem]);

  if (!dados) return <Carregando erro={erro} />;
  const nomeCat = (id: number) => dados.categorias.find((c) => c.id === id)?.nome ?? "—";
  const todos: Item[] = [
    ...dados.produtos.map((p): Item => ({ tipo: "produto", chave: `p${p.id}`, nome: p.nome, preco: p.preco, ativo: p.ativo, categoria: nomeCat(p.categoriaId), p })),
    ...dados.servicos.map((s): Item => ({ tipo: "servico", chave: `s${s.id}`, nome: s.nome, preco: s.preco, ativo: s.ativo, categoria: "Mão de obra", s })),
  ];
  const termo = busca.trim().toLowerCase();
  const filtrados = todos
    .filter((i) => !aba || i.tipo === aba)
    .filter((i) => !termo || i.nome.toLowerCase().includes(termo))
    .filter((i) => !categoria || i.categoria === categoria)
    .filter((i) => (status === "ativo" ? i.ativo : status === "inativo" ? !i.ativo : status === "site" ? i.tipo === "produto" && i.ativo && i.p.publicado : true))
    .sort((a, b) => (ordem === "maior" ? b.preco - a.preco : ordem === "menor" ? a.preco - b.preco : a.nome.localeCompare(b.nome)));
  const paginas = Math.max(1, Math.ceil(filtrados.length / POR_PAGINA));
  const pag = filtrados.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA);
  const categorias = [...new Set(todos.filter((i) => !aba || i.tipo === aba).map((i) => i.categoria))].sort();
  const primeiraCat = dados.categorias[0]?.id ?? 0;
  const novo = () => setEditor(formDe(null, aba === "servico" ? "servico" : "produto", primeiraCat));

  function exportar() {
    const linhas = [["Tipo", "Nome", "Categoria", "Preço", "Situação"], ...filtrados.map((i) => [i.tipo === "produto" ? "Produto" : "Serviço", i.nome, i.categoria, i.preco.toFixed(2).replace(".", ","), i.ativo ? "Ativo" : "Inativo"])];
    const csv = linhas.map((x) => x.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(";")).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([`﻿${csv}`], { type: "text/csv;charset=utf-8" }));
    a.download = `catalogo-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  const abas = [
    { id: "" as const, nome: "Todos", Icone: Package, n: todos.length },
    { id: "produto" as const, nome: "Produtos", Icone: Package, n: dados.produtos.length },
    { id: "servico" as const, nome: "Serviços", Icone: Wrench, n: dados.servicos.length },
  ];

  return (
    <div className="grid gap-4">
      <div className="card grid gap-3 p-5 pb-0">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span aria-hidden className="grid size-11 place-items-center rounded-xl bg-sky text-brand"><Package size={20} /></span>
            <div>
              <h1 className="text-3xl font-semibold leading-tight">Produtos e serviços</h1>
              <p className="text-sm text-gray-500">Catálogo da loja usado na venda, no orçamento da OS e no site.</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <ComoUsar aba="produtos" acao={novo} />
            <button className="btn btn-line" onClick={exportar}>⇩ Exportar</button>
            {dono && <button className="btn btn-line" onClick={() => setImportando(true)}><FileSpreadsheet size={16} aria-hidden /> Importar</button>}
            <button className="btn btn-blue" onClick={novo}><Plus size={16} aria-hidden /> Novo item</button>
          </div>
        </div>
        <nav className="flex gap-4 overflow-x-auto [&>*]:shrink-0 [&>*]:whitespace-nowrap" aria-label="Tipo de item">
          {abas.map((a) => (
            <button key={a.nome} aria-current={aba === a.id} onClick={() => { setAba(a.id); setCategoria(""); }}
              className={`flex items-center gap-1.5 border-b-2 pb-3 text-sm font-semibold ${aba === a.id ? "border-brand text-brand" : "border-transparent text-gray-500 hover:text-gray-800"}`}>
              <a.Icone size={15} aria-hidden /> {a.nome} <span className="text-xs font-normal text-gray-400">{a.n}</span>
            </button>
          ))}
        </nav>
      </div>

      <div className="card flex flex-wrap items-center gap-2 p-3">
        <input type="search" aria-label="Buscar produtos e serviços" placeholder="Buscar produtos e serviços" className="h-10 w-64 px-3 text-sm" value={busca} onChange={(e) => setBusca(e.target.value)} />
        <select aria-label="Categoria" className="h-10 text-sm" value={categoria} onChange={(e) => setCategoria(e.target.value)}>
          <option value="">Todas as categorias</option>
          {categorias.map((c) => <option key={c}>{c}</option>)}
        </select>
        <select aria-label="Situação" className="h-10 text-sm" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">Todos os status</option><option value="ativo">Ativos</option><option value="inativo">Inativos</option><option value="site">No site</option>
        </select>
      </div>

      <section className="card grid gap-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">Catálogo</h2>
          <div className="flex items-center gap-2 text-sm text-gray-500">
            {filtrados.length} {filtrados.length === 1 ? "item" : "itens"}
            <select aria-label="Ordenar catálogo" className="h-9 text-sm" value={ordem} onChange={(e) => setOrdem(e.target.value as typeof ordem)}>
              <option value="nome">Nome (A–Z)</option><option value="maior">Maior preço</option><option value="menor">Menor preço</option>
            </select>
          </div>
        </div>
        {filtrados.length === 0 ? (
          <div className="grid justify-items-center gap-2 py-10 text-center">
            <p className="font-semibold">Nenhum item encontrado</p>
            <p className="text-sm text-gray-500">Cadastre um produto ou serviço, ou limpe os filtros.</p>
            <button className="btn btn-blue" onClick={novo}><Plus size={16} aria-hidden /> Novo item</button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-sm">
              <thead className="text-left text-xs text-gray-500">
                <tr><th className="p-2 font-normal">Item</th><th className="p-2 font-normal">Tipo</th><th className="p-2 font-normal">Categoria</th><th className="p-2 font-normal">Situação</th><th className="p-2 text-right font-normal">Preço</th></tr>
              </thead>
              <tbody>
                {pag.map((i) => (
                  <tr key={i.chave} className="cursor-pointer border-t border-line hover:bg-gray-50" onClick={() => setEditor(formDe(i, i.tipo, primeiraCat))}>
                    <td className="p-2"><b className="[overflow-wrap:anywhere]">{i.nome}</b>{i.tipo === "servico" && <><br /><span className="text-xs text-gray-500">Prazo {i.s.prazoDias} dia(s) · garantia {i.s.garantiaDias} dias</span></>}</td>
                    <td className="p-2 text-gray-600">{i.tipo === "produto" ? "Produto" : "Serviço"}</td>
                    <td className="p-2 text-gray-600">{i.categoria}</td>
                    <td className="p-2">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${i.ativo ? "bg-emerald-50 text-emerald-700" : "bg-gray-100 text-gray-500"}`}>{i.ativo ? "Ativo" : "Inativo"}</span>
                      {i.tipo === "produto" && i.ativo && i.p.publicado && <span className="ml-1 rounded-full bg-sky px-2 py-0.5 text-xs font-semibold text-brand">No site</span>}
                    </td>
                    <td className="p-2 text-right tabular-nums">{brl(i.preco)}{i.tipo === "produto" && i.p.custo != null && <span className="block text-xs text-gray-500">custo {brl(i.p.custo)}</span>}</td>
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
      {editor && <Editor key={`${editor.tipo}${editor.id ?? "novo"}`} inicial={editor} categorias={dados.categorias} fechar={() => setEditor(null)} salvo={() => { setEditor(null); recarregar(); }} />}
      {importando && (
        <ImportarPlanilha titulo="Importar produtos" colunas={COLUNAS_PRODUTO} exemplo={"Nome;Preço;Custo;Categoria;Estoque mínimo\nPelícula 3D iPhone 15;25,00;3,50;Película;5"}
          enviar={api.importarProdutos} fechar={() => setImportando(false)} concluido={recarregar} />
      )}
    </div>
  );
}
