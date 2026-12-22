"use client";

import { useCallback, useState } from "react";
import { dados as api } from "@/lib/dados";
import { brl } from "@/lib/datas";
import { STATUS_ORDEM, type Aparelho, type Categoria, type Cliente, type Ordem } from "@/lib/tipos";
import { Aviso, Campo, Carregando, Painel, Titulo, inputCls, msgErro, useCarregar } from "./ui";

const NOME: Record<string, string> = { RECEBIDO: "Recebido", ORCAMENTO: "Orçamento", APROVADO: "Aprovado", PRONTO: "Pronto", ENTREGUE: "Entregue" };

function NovoItem({ ordem, categorias, depois }: { ordem: Ordem; categorias: Categoria[]; depois: () => void }) {
  const [descricao, setDescricao] = useState("");
  const [categoriaId, setCategoriaId] = useState(categorias[0]?.id ?? 0);
  const [valor, setValor] = useState("");
  const [dias, setDias] = useState("");
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (enviando) return;
    setErro("");
    setEnviando(true);
    try {
      await api.itemDeOrdem(ordem.id, { descricao, categoriaId, valor: Number(valor.replace(",", ".")), diasGarantia: dias === "" ? undefined : Number(dias) });
      setDescricao("");
      setValor("");
      setDias("");
      depois();
    } catch (x) {
      setErro(msgErro(x));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <form onSubmit={salvar} className="grid gap-3 rounded-xl bg-sky p-3 sm:grid-cols-2">
      <Campo rotulo="Serviço ou peça">
        <input className={inputCls} value={descricao} onChange={(e) => setDescricao(e.target.value)} required />
      </Campo>
      <Campo rotulo="Categoria (define a garantia)">
        <select className={inputCls} value={categoriaId} onChange={(e) => setCategoriaId(Number(e.target.value))}>
          {categorias.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nome} ({c.garantiaDias} dias)
            </option>
          ))}
        </select>
      </Campo>
      <Campo rotulo="Valor (R$)">
        <input className={inputCls} inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} required />
      </Campo>
      <Campo rotulo="Garantia em dias (opcional)">
        <input className={inputCls} inputMode="numeric" value={dias} onChange={(e) => setDias(e.target.value.replace(/\D/g, ""))} placeholder="usar o da categoria" />
      </Campo>
      <div className="sm:col-span-2">
        <Aviso texto={erro} />
      </div>
      <button className="btn btn-blue sm:col-span-2" disabled={enviando}>
        {enviando ? "Adicionando…" : "Adicionar"}
      </button>
    </form>
  );
}

function NovaOrdem({ depois }: { depois: () => void }) {
  const [q, setQ] = useState("");
  const [achados, setAchados] = useState<Cliente[]>([]);
  const [cliente, setCliente] = useState<Cliente | null>(null);
  const [aparelhos, setAparelhos] = useState<Aparelho[]>([]);
  const [aparelhoId, setAparelhoId] = useState(0);
  const [marca, setMarca] = useState("");
  const [modelo, setModelo] = useState("");
  const [defeito, setDefeito] = useState("");
  const [erro, setErro] = useState("");

  async function escolher(c: Cliente) {
    setCliente(c);
    setAchados([]);
    setErro("");
    try {
      const a = await api.aparelhos(c.id);
      setAparelhos(a);
      setAparelhoId(a[0]?.id ?? 0);
    } catch (x) {
      setErro(msgErro(x));
    }
  }

  async function abrir(e: React.FormEvent) {
    e.preventDefault();
    setErro("");
    try {
      let id = aparelhoId;
      if (!id) id = (await api.criarAparelho(cliente!.id, { marca, modelo })).id;
      await api.abrirOrdem({ clienteId: cliente!.id, aparelhoId: id, defeito });
      setCliente(null);
      setQ("");
      setDefeito("");
      setMarca("");
      setModelo("");
      depois();
    } catch (x) {
      setErro(msgErro(x));
    }
  }

  return (
    <Painel titulo="Nova ordem de serviço">
      <Campo rotulo="Cliente">
        <input
          className={inputCls}
          value={cliente ? cliente.nome : q}
          placeholder="Buscar por nome ou telefone (cadastre em Clientes)"
          onChange={async (e) => {
            setCliente(null);
            setQ(e.target.value);
            setAchados(e.target.value.trim().length >= 2 ? await api.clientes(e.target.value).catch(() => []) : []);
          }}
        />
      </Campo>
      {!cliente && achados.length > 0 && (
        <ul className="grid gap-1">
          {achados.slice(0, 5).map((c) => (
            <li key={c.id}>
              <button type="button" className="min-h-11 w-full rounded-lg bg-sky px-3 text-left text-sm" onClick={() => escolher(c)}>
                {c.nome}
              </button>
            </li>
          ))}
        </ul>
      )}
      {cliente && (
        <form onSubmit={abrir} className="grid gap-3">
          <Campo rotulo="Aparelho">
            <select className={inputCls} value={aparelhoId} onChange={(e) => setAparelhoId(Number(e.target.value))}>
              {aparelhos.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.marca} {a.modelo}
                </option>
              ))}
              <option value={0}>Outro aparelho (novo)</option>
            </select>
          </Campo>
          {aparelhoId === 0 && (
            <div className="grid gap-3 sm:grid-cols-2">
              <Campo rotulo="Marca">
                <input className={inputCls} value={marca} onChange={(e) => setMarca(e.target.value)} required />
              </Campo>
              <Campo rotulo="Modelo">
                <input className={inputCls} value={modelo} onChange={(e) => setModelo(e.target.value)} required />
              </Campo>
            </div>
          )}
          <Campo rotulo="Defeito relatado">
            <textarea className={`${inputCls} min-h-24 py-3`} value={defeito} onChange={(e) => setDefeito(e.target.value)} required />
          </Campo>
          <Aviso texto={erro} />
          <button className="btn btn-blue">Abrir ordem</button>
        </form>
      )}
    </Painel>
  );
}

export function Ordens() {
  const carregar = useCallback(async () => {
    const [ordens, clientes, categorias] = await Promise.all([api.ordens(), api.clientes(""), api.categorias()]);
    return { ordens, clientes, categorias };
  }, []);
  const { dados, erro, recarregar } = useCarregar(carregar);
  const [aberta, setAberta] = useState<number | null>(null);
  const [avancandoId, setAvancandoId] = useState<number | null>(null);
  const [msg, setMsg] = useState("");
  if (!dados) return <Carregando erro={erro} />;

  async function avancar(o: Ordem) {
    if (avancandoId !== null) return;
    setMsg("");
    setAvancandoId(o.id);
    try {
      await api.statusDaOrdem(o.id, STATUS_ORDEM[STATUS_ORDEM.indexOf(o.status) + 1]);
      recarregar();
    } catch (e) {
      setMsg(msgErro(e));
    } finally {
      setAvancandoId(null);
    }
  }

  return (
    <div className="grid gap-4">
      <Titulo sub="Ordens de serviço por fase">Ordens & Kanban</Titulo>
      <Aviso texto={msg} />
      {/* shortcut: avançar por botão, sem arrastar e soltar; upgrade se a bancada pedir */}
      <div className="flex gap-3 overflow-x-auto pb-2">
        {STATUS_ORDEM.map((st) => {
          const doStatus = dados.ordens.filter((o) => o.status === st).reverse();
          const proximo = STATUS_ORDEM[STATUS_ORDEM.indexOf(st) + 1];
          return (
            <section key={st} aria-label={NOME[st]} className="card min-w-[260px] flex-1 bg-sky/40 p-3">
              <h2 className="flex items-center justify-between font-display text-sm uppercase tracking-wide">
                {NOME[st]}
                <span className="rounded-full bg-white px-2 py-0.5 text-xs tabular-nums">{doStatus.length}</span>
              </h2>
              <ul className="mt-3 grid gap-3">
                {doStatus.length === 0 && <li className="text-xs text-ink/50">Nenhuma ordem.</li>}
                {doStatus.map((o) => (
                  <li key={o.id} className="grid gap-2 rounded-2xl border border-line bg-white p-3 text-sm">
                    <p className="flex flex-wrap items-center gap-1.5 font-bold [overflow-wrap:anywhere]">
                      <span>{o.numero ?? `#${o.id}`} · {dados.clientes.find((c) => c.id === o.clienteId)?.nome ?? "Cliente"}</span>
                      {o.rascunho && <span className="rounded-full bg-amber/30 px-2 py-0.5 text-[10px] font-bold text-[#5b3d00]">Rascunho</span>}
                    </p>
                    <p className="text-ink/70 [overflow-wrap:anywhere]">{o.defeito}</p>
                    <p className="tabular-nums">Total: {brl(o.total)}</p>
                    <div className="flex flex-wrap gap-2">
                      {proximo && (
                        <button className="btn btn-blue !min-h-10 !px-4 !text-sm" disabled={avancandoId === o.id} onClick={() => avancar(o)}>
                          {avancandoId === o.id ? "Salvando…" : `${NOME[proximo]} →`}
                        </button>
                      )}
                      {st !== "ENTREGUE" && (
                        <button className="btn btn-line !min-h-10 !px-4 !text-sm" onClick={() => setAberta(aberta === o.id ? null : o.id)}>
                          + Serviço
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
      {aberta && dados.ordens.find((o) => o.id === aberta) && (
        <Painel titulo={`Adicionar serviço ou peça · ordem #${aberta}`}>
          <NovoItem ordem={dados.ordens.find((o) => o.id === aberta)!} categorias={dados.categorias} depois={recarregar} />
        </Painel>
      )}
      <NovaOrdem depois={recarregar} />
    </div>
  );
}
