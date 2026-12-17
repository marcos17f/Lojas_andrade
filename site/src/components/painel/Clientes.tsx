"use client";

import { useCallback, useState } from "react";
import { dados as api } from "@/lib/dados";
import { formatarData, formatarTelefone } from "@/lib/datas";
import type { Aparelho, Cliente, Garantia } from "@/lib/tipos";
import { Aviso, Campo, ChipGarantia, Painel, inputCls, msgErro, useCarregar } from "./ui";

function Detalhe({ cliente }: { cliente: Cliente }) {
  const carregar = useCallback(async () => {
    const [aparelhos, garantias] = await Promise.all([api.aparelhos(cliente.id), api.garantias()]);
    return { aparelhos, garantias: garantias.filter((g: Garantia) => g.clienteId === cliente.id) };
  }, [cliente.id]);
  const { dados, recarregar } = useCarregar(carregar);
  const [marca, setMarca] = useState("");
  const [modelo, setModelo] = useState("");
  const [erro, setErro] = useState("");

  async function novo(e: React.FormEvent) {
    e.preventDefault();
    setErro("");
    try {
      await api.criarAparelho(cliente.id, { marca, modelo });
      setMarca("");
      setModelo("");
      recarregar();
    } catch (x) {
      setErro(msgErro(x));
    }
  }

  return (
    <div className="grid gap-3 rounded-xl bg-sky p-3 text-sm">
      <p className="font-bold">Aparelhos</p>
      <ul>{dados?.aparelhos.map((a: Aparelho) => <li key={a.id}>{a.marca} {a.modelo}</li>)}</ul>
      <form onSubmit={novo} className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
        <input className={inputCls} placeholder="Marca" value={marca} onChange={(e) => setMarca(e.target.value)} required aria-label="Marca" />
        <input className={inputCls} placeholder="Modelo" value={modelo} onChange={(e) => setModelo(e.target.value)} required aria-label="Modelo" />
        <button className="btn btn-blue !min-h-12">Adicionar</button>
      </form>
      <Aviso texto={erro} />
      <p className="font-bold">Garantias</p>
      {dados?.garantias.length === 0 && <p className="text-ink/60">Nenhuma garantia.</p>}
      <ul className="grid gap-1">
        {dados?.garantias.map((g: Garantia) => (
          <li key={g.id} className="flex flex-wrap items-center justify-between gap-2">
            <span>
              {g.descricao} · <span className="font-mono">{g.codigo}</span> · até {formatarData(g.fim)}
            </span>
            <ChipGarantia status={g.status} />
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Clientes() {
  const [q, setQ] = useState("");
  const carregar = useCallback(() => api.clientes(q), [q]);
  const { dados, recarregar } = useCarregar(carregar);
  const [aberto, setAberto] = useState<number | null>(null);
  const [nome, setNome] = useState("");
  const [zap, setZap] = useState("");
  const [consent, setConsent] = useState(false);
  const [msg, setMsg] = useState("");

  async function criar(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    try {
      await api.criarCliente({ nome, whatsapp: zap || undefined, consentimento: consent });
      setNome("");
      setZap("");
      setConsent(false);
      recarregar();
    } catch (x) {
      setMsg(msgErro(x));
    }
  }

  return (
    <div className="grid gap-4">
      <Painel titulo="Novo cliente">
        <form onSubmit={criar} className="grid gap-3 sm:grid-cols-2">
          <Campo rotulo="Nome">
            <input className={inputCls} value={nome} onChange={(e) => setNome(e.target.value)} required />
          </Campo>
          <Campo rotulo="WhatsApp (com DDD)">
            <input className={inputCls} type="tel" inputMode="tel" value={zap} onChange={(e) => setZap(e.target.value)} placeholder="(89) 99999-9999" />
          </Campo>
          <label className="flex items-start gap-3 text-sm sm:col-span-2">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1 h-5 w-5" />
            O cliente concordou em receber avisos de garantia pelo WhatsApp (LGPD).
          </label>
          <div className="sm:col-span-2">
            <Aviso texto={msg} />
          </div>
          <button className="btn btn-blue sm:col-span-2">Cadastrar cliente</button>
        </form>
      </Painel>
      <Painel titulo="Clientes">
        <input className={inputCls} placeholder="Buscar por nome ou telefone" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar cliente" />
        <ul className="grid gap-2">
          {dados?.map((c) => (
            <li key={c.id} className="grid gap-2">
              <button className="flex min-h-14 w-full items-center justify-between gap-3 rounded-xl border border-line bg-white px-4 text-left" onClick={() => setAberto(aberto === c.id ? null : c.id)}>
                <span className="min-w-0 font-bold [overflow-wrap:anywhere]">{c.nome}</span>
                <span className="shrink-0 text-sm tabular-nums text-ink/70">{formatarTelefone(c.whatsapp)}</span>
              </button>
              {aberto === c.id && <Detalhe cliente={c} />}
            </li>
          ))}
        </ul>
        {dados?.length === 0 && <p className="text-ink/70">Nenhum cliente encontrado.</p>}
      </Painel>
    </div>
  );
}
