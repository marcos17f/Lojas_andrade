"use client";

import { useCallback, useEffect, useState } from "react";
import { dados as api } from "@/lib/dados";
import type { Categoria, Loja } from "@/lib/tipos";
import { Aviso, Campo, Carregando, Painel, inputCls, msgErro, useCarregar } from "./ui";

function LinhaCategoria({ c, depois }: { c: Categoria; depois: () => void }) {
  const [dias, setDias] = useState(String(c.garantiaDias));
  const [msg, setMsg] = useState("");
  const [ok, setOk] = useState(false);
  useEffect(() => setDias(String(c.garantiaDias)), [c.garantiaDias]);

  async function salvar() {
    setMsg("");
    setOk(false);
    try {
      await api.salvarCategoria({ ...c, garantiaDias: Number(dias) });
      setOk(true);
      depois();
    } catch (e) {
      setMsg(msgErro(e));
    }
  }

  return (
    <li className="grid gap-2 rounded-xl border border-line bg-white p-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="font-bold">{c.nome}</span>
        <div className="flex items-center gap-2">
          <input aria-label={`Dias de garantia de ${c.nome}`} className="min-h-11 w-24 rounded-lg border border-line px-3 text-base tabular-nums" inputMode="numeric" value={dias} onChange={(e) => setDias(e.target.value.replace(/\D/g, ""))} />
          <span className="text-sm text-ink/60">dias</span>
          <button className="btn btn-blue !min-h-11" onClick={salvar} disabled={dias === "" || Number(dias) === c.garantiaDias}>
            Salvar
          </button>
        </div>
      </div>
      <Aviso texto={msg} />
      {ok && <Aviso tipo="ok" texto="Prazo atualizado. Vale para as próximas vendas e serviços." />}
    </li>
  );
}

export function Configuracoes() {
  const carregar = useCallback(async () => {
    const [loja, categorias] = await Promise.all([api.loja(), api.categorias()]);
    return { loja, categorias };
  }, []);
  const { dados, erro, recarregar } = useCarregar(carregar);
  const [form, setForm] = useState<Loja | null>(null);
  const [msg, setMsg] = useState("");
  const [ok, setOk] = useState(false);

  useEffect(() => {
    if (dados && !form) setForm(dados.loja);
  }, [dados, form]);
  if (!dados || !form) return <Carregando erro={erro} />;

  const set = (k: keyof Loja, v: string) => setForm({ ...form, [k]: v });

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    setOk(false);
    try {
      const salva = await api.salvarLoja({ ...form!, diasAvisoGarantia: Number(form!.diasAvisoGarantia) });
      setForm(salva);
      setOk(true);
    } catch (x) {
      setMsg(msgErro(x));
    }
  }

  return (
    <div className="grid gap-4">
      <Painel titulo="Prazos de garantia por categoria">
        <p className="text-sm text-ink/70">Esses são os prazos padrão. Em cada venda ou serviço você ainda pode ajustar. Use 0 para &quot;sem garantia&quot;.</p>
        <ul className="grid gap-2">
          {dados.categorias.map((c) => (
            <LinhaCategoria key={c.id} c={c} depois={recarregar} />
          ))}
        </ul>
      </Painel>
      <Painel titulo="Dados da loja e avisos">
        <form onSubmit={salvar} className="grid gap-3 sm:grid-cols-2">
          <Campo rotulo="Nome da loja">
            <input className={inputCls} value={form.nome} onChange={(e) => set("nome", e.target.value)} required />
          </Campo>
          <Campo rotulo="WhatsApp (com 55 e DDD)">
            <input className={inputCls} inputMode="numeric" value={form.whatsapp ?? ""} onChange={(e) => set("whatsapp", e.target.value.replace(/\D/g, ""))} />
          </Campo>
          <Campo rotulo="Avisar a garantia quantos dias antes de vencer?">
            <input className={inputCls} inputMode="numeric" value={form.diasAvisoGarantia} onChange={(e) => setForm({ ...form, diasAvisoGarantia: Number(e.target.value.replace(/\D/g, "")) })} />
          </Campo>
          <Campo rotulo="Condições da ordem de serviço (aparecem na OS e no link do cliente)">
            <textarea className={`${inputCls} min-h-28 py-3`} maxLength={2000} value={form.condicoesOs ?? ""} onChange={(e) => setForm({ ...form, condicoesOs: e.target.value })} />
          </Campo>
          <Campo rotulo="Instagram (sem @)">
            <input className={inputCls} value={form.instagram ?? ""} onChange={(e) => set("instagram", e.target.value)} />
          </Campo>
          <Campo rotulo="Cidade">
            <input className={inputCls} value={form.cidade ?? ""} onChange={(e) => set("cidade", e.target.value)} />
          </Campo>
          <Campo rotulo="Endereço">
            <input className={inputCls} value={form.endereco ?? ""} onChange={(e) => set("endereco", e.target.value)} />
          </Campo>
          <Campo rotulo="Horário de atendimento">
            <input className={inputCls} value={form.horarioTexto ?? ""} onChange={(e) => set("horarioTexto", e.target.value)} />
          </Campo>
          <div className="sm:col-span-2">
            <Aviso texto={msg} />
            {ok && <Aviso tipo="ok" texto="Dados salvos." />}
          </div>
          <button className="btn btn-blue sm:col-span-2">Salvar</button>
        </form>
      </Painel>
    </div>
  );
}
