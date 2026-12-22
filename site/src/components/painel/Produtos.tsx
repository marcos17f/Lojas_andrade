"use client";

import { useCallback, useState } from "react";
import { dados as api } from "@/lib/dados";
import { brl } from "@/lib/datas";
import type { Produto } from "@/lib/tipos";
import { Aviso, Campo, Carregando, Painel, inputCls, msgErro, useCarregar } from "./ui";

const VAZIO = { nome: "", categoriaId: 0, preco: "", fotoUrl: "", publicado: true, ativo: true };

export function Produtos() {
  const carregar = useCallback(async () => {
    const [produtos, categorias] = await Promise.all([api.produtos(), api.categorias()]);
    return { produtos, categorias };
  }, []);
  const { dados, erro, recarregar } = useCarregar(carregar);
  const [form, setForm] = useState(VAZIO);
  const [editando, setEditando] = useState<number | null>(null);
  const [msg, setMsg] = useState("");
  if (!dados) return <Carregando erro={erro} />;

  const categoriaId = form.categoriaId || dados.categorias[0]?.id;

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    try {
      await api.salvarProduto({
        id: editando ?? undefined,
        nome: form.nome,
        categoriaId,
        preco: Number(form.preco.replace(",", ".")),
        fotoUrl: form.fotoUrl.trim() || null,
        publicado: form.publicado,
        ativo: form.ativo,
      });
      setForm(VAZIO);
      setEditando(null);
      recarregar();
    } catch (x) {
      setMsg(msgErro(x));
    }
  }

  function editar(p: Produto) {
    setEditando(p.id);
    setForm({ nome: p.nome, categoriaId: p.categoriaId, preco: String(p.preco).replace(".", ","), fotoUrl: p.fotoUrl ?? "", publicado: p.publicado, ativo: p.ativo });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <div className="grid gap-4">
      <Painel titulo={editando ? "Editar produto" : "Novo produto"}>
        <form onSubmit={salvar} className="grid gap-3 sm:grid-cols-2">
          <Campo rotulo="Nome">
            <input className={inputCls} value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} required />
          </Campo>
          <Campo rotulo="Categoria">
            <select className={inputCls} value={categoriaId} onChange={(e) => setForm({ ...form, categoriaId: Number(e.target.value) })}>
              {dados.categorias.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome}
                </option>
              ))}
            </select>
          </Campo>
          <Campo rotulo="Preço (R$)">
            <input className={inputCls} inputMode="decimal" value={form.preco} onChange={(e) => setForm({ ...form, preco: e.target.value })} required />
          </Campo>
          <Campo rotulo="Link da foto (opcional)">
            <input className={inputCls} value={form.fotoUrl} onChange={(e) => setForm({ ...form, fotoUrl: e.target.value })} placeholder="https://... ou /media/fotos/..." />
          </Campo>
          <div className="grid content-end gap-2 text-sm">
            <label className="flex items-center gap-3">
              <input type="checkbox" className="h-5 w-5" checked={form.publicado} onChange={(e) => setForm({ ...form, publicado: e.target.checked })} />
              Mostrar no site
            </label>
            <label className="flex items-center gap-3">
              <input type="checkbox" className="h-5 w-5" checked={form.ativo} onChange={(e) => setForm({ ...form, ativo: e.target.checked })} />
              Ativo (à venda)
            </label>
          </div>
          <div className="sm:col-span-2">
            <Aviso texto={msg} />
          </div>
          <div className="flex gap-2 sm:col-span-2">
            <button className="btn btn-blue flex-1" disabled={!categoriaId}>
              {editando ? "Salvar alterações" : "Cadastrar produto"}
            </button>
            {editando && (
              <button type="button" className="btn btn-line" onClick={() => (setEditando(null), setForm(VAZIO))}>
                Cancelar
              </button>
            )}
          </div>
        </form>
      </Painel>
      <Painel titulo="Produtos">
        <ul className="grid gap-2">
          {dados.produtos.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-white p-3">
              <div className="min-w-0">
                <p className="font-bold [overflow-wrap:anywhere]">{p.nome}</p>
                <p className="text-sm text-ink/70">
                  {dados.categorias.find((c) => c.id === p.categoriaId)?.nome} · {brl(p.preco)} · {p.ativo ? (p.publicado ? "No site" : "Só na loja") : "Inativo"}
                </p>
              </div>
              <button className="btn btn-line !min-h-11 shrink-0" onClick={() => editar(p)}>
                Editar
              </button>
            </li>
          ))}
        </ul>
      </Painel>
    </div>
  );
}
