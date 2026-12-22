"use client";

import { useCallback, useEffect, useState } from "react";
import { dados as api } from "@/lib/dados";
import { brl } from "@/lib/datas";
import { NOME_STATUS, type Aparelho, type Cliente, type Ordem, type StatusOrdem, type UnidadeLoja } from "@/lib/tipos";
import { OrdemPagina } from "./OrdemPagina";
import { Aviso, Campo, Carregando, Painel, Titulo, inputCls, msgErro, useCarregar } from "./ui";

function NovaOrdem({ depois }: { depois: (id: number) => void }) {
  const [q, setQ] = useState("");
  const [achados, setAchados] = useState<Cliente[]>([]);
  const [cliente, setCliente] = useState<Cliente | null>(null);
  const [aparelhos, setAparelhos] = useState<Aparelho[]>([]);
  const [aparelhoId, setAparelhoId] = useState(0);
  const [marca, setMarca] = useState("");
  const [modelo, setModelo] = useState("");
  const [defeito, setDefeito] = useState("");
  const [erro, setErro] = useState("");
  const [unidades, setUnidades] = useState<UnidadeLoja[]>([]);
  const [unidadeId, setUnidadeId] = useState<number | null>(null);
  useEffect(() => {
    api.unidades().then((u) => {
      const ativas = u.filter((x) => x.ativa);
      setUnidades(ativas);
      setUnidadeId(ativas[0]?.id ?? null);
    }).catch(() => undefined);
  }, []);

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
      const nova = await api.abrirOrdem({ clienteId: cliente!.id, aparelhoId: id, defeito, unidadeId });
      setCliente(null);
      setQ("");
      setDefeito("");
      setMarca("");
      setModelo("");
      depois(nova.id);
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
          {unidades.length > 1 && (
            <Campo rotulo="Loja">
              <select className={inputCls} value={unidadeId ?? ""} onChange={(e) => setUnidadeId(Number(e.target.value))}>
                {unidades.map((u) => <option key={u.id} value={u.id}>{u.nome}</option>)}
              </select>
            </Campo>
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

const COLUNAS: StatusOrdem[] = ["RECEBIDO", "ORCAMENTO", "AGUARDANDO_APROVACAO", "APROVADO", "EM_CONSERTO", "PRONTO", "ENTREGUE", "RECUSADO"];

function diasDesde(iso?: string | null): number {
  if (!iso) return 0;
  return Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000));
}

/** Painel das OS por situação (spec 006): busca, contagem por coluna, dias na situação, esquecidos e o detalhe de cada OS. */
export function Ordens() {
  const carregar = useCallback(async () => {
    const [ordens, esquecidas] = await Promise.all([api.ordens(), api.esquecidas().catch(() => [] as Ordem[])]);
    return { ordens, esquecidas };
  }, []);
  const { dados, erro, recarregar } = useCarregar(carregar);
  const [aberta, setAberta] = useState<number | null>(null);
  const [busca, setBusca] = useState("");
  const [verEntregues, setVerEntregues] = useState(false);
  if (aberta !== null) return <OrdemPagina ordemId={aberta} voltar={() => setAberta(null)} mudou={recarregar} />;
  if (!dados) return <Carregando erro={erro} />;

  const termo = busca.trim().toLowerCase();
  const filtradas = dados.ordens.filter((o) => !termo || [o.numero, o.cliente, o.aparelho, o.defeito].some((x) => x?.toLowerCase().includes(termo)));
  const colunas = COLUNAS.filter((c) => verEntregues || (c !== "ENTREGUE" && c !== "RECUSADO"));

  return (
    <div className="grid gap-4">
      <Titulo sub="Do orçamento à retirada">Ordens de serviço</Titulo>
      {dados.esquecidas.length > 0 && (
        <p role="status" className="rounded-xl bg-amber/20 p-3 text-sm ring-1 ring-amber">
          <b>{dados.esquecidas.length} aparelho(s) pronto(s) há 3 dias ou mais</b> e ainda não retirado(s): {dados.esquecidas.map((o) => o.numero).join(", ")}. O cliente é lembrado automaticamente aos 3, 7 e 30 dias.
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <input type="search" aria-label="Buscar OS" className={`${inputCls} max-w-sm`} placeholder="Buscar por cliente, aparelho ou número" value={busca} onChange={(e) => setBusca(e.target.value)} />
        <label className="flex min-h-11 items-center gap-2 text-sm font-bold">
          <input type="checkbox" checked={verEntregues} onChange={(e) => setVerEntregues(e.target.checked)} className="size-5" /> Mostrar entregues e recusadas
        </label>
      </div>
      <div className="flex gap-3 overflow-x-auto pb-2">
        {colunas.map((st) => {
          const daColuna = filtradas.filter((o) => o.status === st).sort((a, b) => (a.situacaoDesde ?? "").localeCompare(b.situacaoDesde ?? ""));
          return (
            <section key={st} aria-label={NOME_STATUS[st]} className="card min-w-[250px] flex-1 bg-sky/40 p-3">
              <h2 className="flex items-center justify-between gap-2 font-display text-sm uppercase tracking-wide">
                {NOME_STATUS[st]}
                <span className="rounded-full bg-white px-2 py-0.5 text-xs tabular-nums">{daColuna.length}</span>
              </h2>
              <ul className="mt-3 grid gap-2">
                {daColuna.length === 0 && <li className="text-xs text-ink/50">Nenhuma ordem.</li>}
                {daColuna.map((o) => {
                  const dias = diasDesde(o.situacaoDesde);
                  return (
                    <li key={o.id}>
                      <button className="grid w-full gap-1 rounded-2xl border border-line bg-white p-3 text-left text-sm hover:border-brand" onClick={() => setAberta(o.id)}>
                        <span className="flex flex-wrap items-center gap-1.5 font-bold [overflow-wrap:anywhere]">
                          {o.numero} · {o.cliente ?? "Cliente"}
                          {o.rascunho && <span className="rounded-full bg-amber/30 px-2 py-0.5 text-[10px] font-bold text-[#5b3d00]">Rascunho</span>}
                        </span>
                        <span className="text-ink/70 [overflow-wrap:anywhere]">{o.aparelho} · {o.defeito}</span>
                        <span className="flex justify-between gap-2 text-xs">
                          <span className="tabular-nums">{brl(o.total)}</span>
                          <span className={dias >= 3 && st !== "ENTREGUE" ? "font-bold text-red-700" : "text-ink/50"}>{dias === 0 ? "hoje" : `há ${dias} d`}</span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
      <NovaOrdem depois={(id) => { recarregar(); setAberta(id); }} />
    </div>
  );
}
