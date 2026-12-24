"use client";

import { BookOpen, Building2, Clock, FileText, Image as Imagem, Settings, ShieldCheck, Tag } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { dados as api } from "@/lib/dados";
import type { Categoria, Loja } from "@/lib/tipos";
import { ComoUsar } from "./Ajuda";
import { BaseTecnica, Lojas, Midias, Precos } from "./Cadastros";
import { Aviso, Carregando, inputCls, msgErro, useCarregar } from "./ui";

const SECOES = [
  { id: "empresa", nome: "Empresa", sub: "Nome, contato e endereço", Icone: Building2 },
  { id: "garantias", nome: "Garantias", sub: "Prazos por categoria e aviso", Icone: ShieldCheck },
  { id: "os", nome: "Ordem de serviço", sub: "Condições impressas e no link", Icone: FileText },
  { id: "lojas", nome: "Lojas e horários", sub: "Unidades, horários e vagas", Icone: Clock },
  { id: "precos", nome: "Tabela de preços", sub: "O que a IA informa", Icone: Tag },
  { id: "base", nome: "Base técnica", sub: "Respostas sobre consertos", Icone: BookOpen },
  { id: "midias", nome: "Mídias", sub: "Fotos e vídeos para enviar", Icone: Imagem },
] as const;
export type SecaoConfig = (typeof SECOES)[number]["id"];

const rot = "grid gap-1.5 text-xs font-semibold text-gray-600";

function LinhaCategoria({ c, depois }: { c: Categoria; depois: () => void }) {
  const [dias, setDias] = useState(String(c.garantiaDias));
  const [msg, setMsg] = useState("");
  const [ok, setOk] = useState(false);
  useEffect(() => {
    setDias(String(c.garantiaDias));
  }, [c.garantiaDias]);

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
    <li className="grid gap-2 border-t border-line py-3 first:border-0">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="font-semibold">{c.nome}</span>
        <div className="flex items-center gap-2">
          <input aria-label={`Dias de garantia de ${c.nome}`} className="h-10 w-24 px-3 text-sm tabular-nums" inputMode="numeric" value={dias} onChange={(e) => setDias(e.target.value.replace(/\D/g, ""))} />
          <span className="text-sm text-gray-500">dias</span>
          <button className="btn btn-blue !min-h-10" onClick={salvar} disabled={dias === "" || Number(dias) === c.garantiaDias}>Salvar</button>
        </div>
      </div>
      <Aviso texto={msg} />
      {ok && <Aviso tipo="ok" texto="Prazo atualizado. Vale para as próximas vendas e serviços." />}
    </li>
  );
}

/** Dados da empresa (tabela loja): cada seção edita uma parte e salva o registro inteiro. */
function FormEmpresa({ secao }: { secao: "empresa" | "garantias" | "os" }) {
  const carregar = useCallback(async () => {
    const [loja, categorias] = await Promise.all([api.loja(), api.categorias()]);
    return { loja, categorias };
  }, []);
  const { dados, erro, recarregar } = useCarregar(carregar);
  const [form, setForm] = useState<Loja | null>(null);
  const [msg, setMsg] = useState("");
  const [ok, setOk] = useState(false);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (dados && !form) setForm(dados.loja);
  }, [dados, form]);
  if (!dados || !form) return <Carregando erro={erro} />;
  const set = (k: keyof Loja) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [k]: e.target.value });

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (salvando) return;
    setMsg("");
    setOk(false);
    setSalvando(true);
    try {
      setForm(await api.salvarLoja({ ...form!, diasAvisoGarantia: Number(form!.diasAvisoGarantia) }));
      setOk(true);
    } catch (x) {
      setMsg(msgErro(x));
    } finally {
      setSalvando(false);
    }
  }

  const rodape = (
    <div className="grid gap-2">
      <Aviso texto={msg} />
      {ok && <Aviso tipo="ok" texto="Alterações salvas." />}
      <div className="flex justify-end"><button className="btn btn-blue" disabled={salvando}>{salvando ? "Salvando…" : "Salvar alterações"}</button></div>
    </div>
  );

  if (secao === "garantias") {
    return (
      <div className="grid gap-4">
        <section className="card grid gap-2 p-5">
          <div>
            <h2 className="font-semibold">Prazos de garantia por categoria</h2>
            <p className="text-xs text-gray-500">Prazo padrão de cada categoria. Em cada venda ou serviço ainda dá para ajustar. Use 0 para “sem garantia”.</p>
          </div>
          <ul className="grid">{dados.categorias.map((c) => <LinhaCategoria key={c.id} c={c} depois={recarregar} />)}</ul>
        </section>
        <form onSubmit={salvar} className="card grid gap-4 p-5">
          <h2 className="font-semibold">Aviso de garantia</h2>
          <label className={`${rot} max-w-xs`}>Avisar quantos dias antes de vencer?
            <input className={inputCls} inputMode="numeric" value={form.diasAvisoGarantia} onChange={(e) => setForm({ ...form, diasAvisoGarantia: Number(e.target.value.replace(/\D/g, "")) })} />
          </label>
          <p className="text-xs text-gray-500">As garantias perto de vencer aparecem em Tarefas › Lembretes de garantia.</p>
          {rodape}
        </form>
      </div>
    );
  }
  if (secao === "os") {
    return (
      <form onSubmit={salvar} className="card grid gap-4 p-5">
        <div>
          <h2 className="font-semibold">Condições da ordem de serviço</h2>
          <p className="text-xs text-gray-500">Saem na OS impressa e no link que o cliente abre para aprovar o orçamento.</p>
        </div>
        <label className={rot}>Texto das condições
          <textarea className={`${inputCls} min-h-48 py-3`} maxLength={2000} value={form.condicoesOs ?? ""} onChange={set("condicoesOs")} placeholder="Ex.: Aparelhos não retirados em 90 dias..." />
        </label>
        <p className="text-right text-xs text-gray-400">{(form.condicoesOs ?? "").length}/2000</p>
        {rodape}
      </form>
    );
  }
  return (
    <form onSubmit={salvar} className="card grid gap-4 p-5">
      <div>
        <h2 className="font-semibold">Dados da empresa</h2>
        <p className="text-xs text-gray-500">Aparecem no recibo, na OS, no site e nas respostas da IA.</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={rot}><span>Nome da loja <span className="text-red-600">*</span></span><input className={inputCls} value={form.nome} onChange={set("nome")} required /></label>
        <label className={rot}>WhatsApp (com 55 e DDD)<input className={inputCls} inputMode="numeric" value={form.whatsapp ?? ""} onChange={(e) => setForm({ ...form, whatsapp: e.target.value.replace(/\D/g, "") })} /></label>
        <label className={rot}>Instagram (sem @)<input className={inputCls} value={form.instagram ?? ""} onChange={set("instagram")} /></label>
        <label className={rot}>Cidade<input className={inputCls} value={form.cidade ?? ""} onChange={set("cidade")} /></label>
        <label className={`${rot} sm:col-span-2`}>Endereço<input className={inputCls} value={form.endereco ?? ""} onChange={set("endereco")} /></label>
        <label className={`${rot} sm:col-span-2`}>Horário de atendimento (texto do site)<input className={inputCls} value={form.horarioTexto ?? ""} onChange={set("horarioTexto")} /></label>
      </div>
      <p className="text-xs text-gray-500">O horário que a IA usa para responder vem de “Lojas e horários”.</p>
      {rodape}
    </form>
  );
}

/** Configurações: menu de seções à esquerda (empresa, garantias, OS e o que a IA consulta) e o conteúdo à direita. Só o dono. */
export function Configuracoes({ inicial = "empresa" }: { inicial?: SecaoConfig }) {
  const [secao, setSecao] = useState<SecaoConfig>(inicial);
  useEffect(() => {
    setSecao(inicial);
  }, [inicial]);
  const atual = SECOES.find((s) => s.id === secao)!;

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span aria-hidden className="grid size-11 place-items-center rounded-xl bg-sky text-brand"><Settings size={20} /></span>
          <div>
            <h1 className="text-3xl font-semibold leading-tight">Configurações</h1>
            <p className="text-sm text-gray-500">Dados da empresa, garantias, ordem de serviço e tudo o que a IA consulta antes de responder.</p>
          </div>
        </div>
        <ComoUsar aba="config" />
      </div>
      <div className="grid items-start gap-4 lg:grid-cols-[250px_1fr]">
        <nav aria-label="Seções das configurações" className="card grid gap-1 p-2 lg:sticky lg:top-20">
          {SECOES.map((s) => (
            <button key={s.id} onClick={() => setSecao(s.id)} aria-current={secao === s.id ? "page" : undefined}
              className={`flex items-center gap-3 rounded-xl p-2.5 text-left ${secao === s.id ? "bg-sky text-brand" : "hover:bg-gray-50"}`}>
              <s.Icone size={17} aria-hidden className="shrink-0" />
              <span className="grid"><span className="text-sm font-semibold">{s.nome}</span><span className="text-xs text-gray-500">{s.sub}</span></span>
            </button>
          ))}
        </nav>
        <div className="grid min-w-0 gap-4" aria-label={atual.nome}>
          {(secao === "empresa" || secao === "garantias" || secao === "os") && <FormEmpresa key={secao} secao={secao} />}
          {secao === "lojas" && <Lojas />}
          {secao === "precos" && <Precos />}
          {secao === "base" && <BaseTecnica />}
          {secao === "midias" && <Midias />}
        </div>
      </div>
    </div>
  );
}
