"use client";

import { useCallback, useState } from "react";
import { dados as api } from "@/lib/dados";
import { brl } from "@/lib/datas";
import type { ArtigoLoja, EstoqueLinha, FinalidadeMidia, MidiaLoja, PrecoLoja, RegraVagaLoja, Servico, UnidadeLoja } from "@/lib/tipos";
import { Aviso, Campo, Carregando, Painel, Titulo, inputCls, msgErro, useCarregar } from "./ui";

const DIAS = ["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado", "Domingo"];
const FINALIDADES: Record<FinalidadeMidia, string> = { PROVA_SOCIAL: "Avaliações (prova social)", FACHADA: "Fachada da loja", MAPA: "Mapa" };
const hhmm = (h: string) => h.slice(0, 5);
const vazio = (s: string) => (s.trim() === "" ? null : s.trim());

// ---------- Lojas e horários ----------

function FormLoja({ inicial, pronto }: { inicial: UnidadeLoja; pronto: () => void }) {
  const [u, setU] = useState(inicial);
  const [erro, setErro] = useState("");
  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    setErro("");
    try {
      await api.salvarUnidade({ ...u, referencia: vazio(u.referencia ?? ""), estacionamento: vazio(u.estacionamento ?? ""), mapaUrl: vazio(u.mapaUrl ?? "") });
      pronto();
    } catch (x) {
      setErro(msgErro(x));
    }
  }
  return (
    <form onSubmit={salvar} className="grid gap-3 sm:grid-cols-2">
      <Campo rotulo="Nome da loja"><input className={inputCls} value={u.nome} onChange={(e) => setU({ ...u, nome: e.target.value })} required /></Campo>
      <Campo rotulo="Endereço completo"><input className={inputCls} value={u.endereco} onChange={(e) => setU({ ...u, endereco: e.target.value })} required /></Campo>
      <Campo rotulo="Ponto de referência"><input className={inputCls} value={u.referencia ?? ""} onChange={(e) => setU({ ...u, referencia: e.target.value })} /></Campo>
      <Campo rotulo="Estacionamento"><input className={inputCls} value={u.estacionamento ?? ""} onChange={(e) => setU({ ...u, estacionamento: e.target.value })} /></Campo>
      <Campo rotulo="Link do Google Maps"><input className={inputCls} type="url" value={u.mapaUrl ?? ""} onChange={(e) => setU({ ...u, mapaUrl: e.target.value })} /></Campo>
      <label className="flex items-center gap-3 self-end text-sm font-bold">
        <input type="checkbox" className="size-5" checked={u.ativa} onChange={(e) => setU({ ...u, ativa: e.target.checked })} /> Loja ativa
      </label>
      <div className="sm:col-span-2"><Aviso texto={erro} /></div>
      <button className="btn btn-blue sm:col-span-2">Salvar loja</button>
    </form>
  );
}

function Horarios({ unidade }: { unidade: UnidadeLoja }) {
  const carregar = useCallback(() => api.regras(unidade.id!), [unidade.id]);
  const { dados, erro, recarregar } = useCarregar(carregar);
  const [r, setR] = useState<RegraVagaLoja>({ diaSemana: 1, inicio: "08:00", fim: "18:00", duracaoMin: 30, vagas: 1 });
  const [falha, setFalha] = useState("");
  async function acao(fn: () => Promise<unknown>) {
    setFalha("");
    try {
      await fn();
      recarregar();
    } catch (x) {
      setFalha(msgErro(x));
    }
  }
  if (!dados) return <Carregando erro={erro} />;
  return (
    <div className="grid gap-2">
      <h3 className="text-sm font-bold">Horários de atendimento e vagas</h3>
      {dados.length === 0 && <p className="text-sm text-ink/70">Sem horários cadastrados: a agente não oferece vaga nessa loja.</p>}
      <ul className="grid gap-1 text-sm">
        {dados.map((x) => (
          <li key={x.id} className="flex items-center justify-between gap-2 rounded-lg bg-black/5 px-3 py-1.5">
            <span>{DIAS[x.diaSemana - 1]} · {hhmm(x.inicio)} às {hhmm(x.fim)} · {x.duracaoMin} min · {x.vagas} vaga(s) por horário</span>
            <button className="font-bold underline" onClick={() => acao(() => api.removerRegra(unidade.id!, x.id!))} aria-label={`Remover ${DIAS[x.diaSemana - 1]} ${hhmm(x.inicio)}`}>remover</button>
          </li>
        ))}
      </ul>
      <form onSubmit={(e) => { e.preventDefault(); void acao(() => api.criarRegra(unidade.id!, r)); }} className="grid grid-cols-2 items-end gap-2 sm:grid-cols-6">
        <Campo rotulo="Dia">
          <select className={inputCls} value={r.diaSemana} onChange={(e) => setR({ ...r, diaSemana: Number(e.target.value) })}>
            {DIAS.map((d, i) => <option key={d} value={i + 1}>{d}</option>)}
          </select>
        </Campo>
        <Campo rotulo="Das"><input className={inputCls} type="time" value={r.inicio} onChange={(e) => setR({ ...r, inicio: e.target.value })} required /></Campo>
        <Campo rotulo="Até"><input className={inputCls} type="time" value={r.fim} onChange={(e) => setR({ ...r, fim: e.target.value })} required /></Campo>
        <Campo rotulo="Minutos"><input className={inputCls} type="number" min={5} value={r.duracaoMin} onChange={(e) => setR({ ...r, duracaoMin: Number(e.target.value) })} required /></Campo>
        <Campo rotulo="Vagas"><input className={inputCls} type="number" min={1} value={r.vagas} onChange={(e) => setR({ ...r, vagas: Number(e.target.value) })} required /></Campo>
        <button className="btn btn-line">Adicionar</button>
      </form>
      <Aviso texto={falha} />
    </div>
  );
}

function Lojas() {
  const carregar = useCallback(() => api.unidades(), []);
  const { dados, erro, recarregar } = useCarregar(carregar);
  const [nova, setNova] = useState(false);
  if (!dados) return <Carregando erro={erro} />;
  return (
    <div className="grid gap-4">
      {dados.map((u) => (
        <Painel key={u.id} titulo={u.nome + (u.ativa ? "" : " (inativa)")}>
          <FormLoja inicial={u} pronto={recarregar} />
          <Horarios unidade={u} />
        </Painel>
      ))}
      {nova ? (
        <Painel titulo="Nova loja">
          <FormLoja inicial={{ nome: "", endereco: "", referencia: null, estacionamento: null, mapaUrl: null, ativa: true }} pronto={() => { setNova(false); recarregar(); }} />
        </Painel>
      ) : (
        <button className="btn btn-line" onClick={() => setNova(true)}>+ Cadastrar loja</button>
      )}
    </div>
  );
}

// ---------- Preços ----------

function Precos() {
  const carregar = useCallback(async () => ({ precos: await api.precos(), lojas: await api.unidades() }), []);
  const { dados, erro, recarregar } = useCarregar(carregar);
  const vazioP: PrecoLoja = { servico: "", modelo: "", unidadeId: null, valorMin: 0, valorMax: 0, observacao: null };
  const [p, setP] = useState<PrecoLoja>(vazioP);
  const [falha, setFalha] = useState("");
  if (!dados) return <Carregando erro={erro} />;
  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    setFalha("");
    try {
      await api.salvarPreco({ ...p, observacao: vazio(p.observacao ?? "") });
      setP(vazioP);
      recarregar();
    } catch (x) {
      setFalha(msgErro(x));
    }
  }
  return (
    <Painel titulo="Tabela de preços">
      <p className="text-sm text-ink/70">A agente só informa valor que estiver aqui. Sem linha para o modelo, ela diz que o técnico confirma na avaliação. Valor fixo: mínimo igual ao máximo.</p>
      <ul className="grid gap-1 text-sm">
        {dados.precos.map((x) => (
          <li key={x.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-black/5 px-3 py-1.5">
            <span>
              <b>{x.servico}</b> · {x.modelo} · {x.valorMin === x.valorMax ? brl(x.valorMin) : `${brl(x.valorMin)} a ${brl(x.valorMax)}`}
              {x.unidadeId ? ` · ${dados.lojas.find((l) => l.id === x.unidadeId)?.nome ?? "loja"}` : " · todas as lojas"}
              {x.observacao ? ` · ${x.observacao}` : ""}
            </span>
            <button className="font-bold underline" onClick={() => setP(x)}>editar</button>
          </li>
        ))}
        {dados.precos.length === 0 && <li className="text-ink/70">Nenhum preço cadastrado.</li>}
      </ul>
      <form onSubmit={salvar} className="grid gap-2 sm:grid-cols-3">
        <Campo rotulo="Serviço"><input className={inputCls} value={p.servico} onChange={(e) => setP({ ...p, servico: e.target.value })} placeholder="Troca de tela" required /></Campo>
        <Campo rotulo="Modelo"><input className={inputCls} value={p.modelo} onChange={(e) => setP({ ...p, modelo: e.target.value })} placeholder="iPhone 11" required /></Campo>
        <Campo rotulo="Loja">
          <select className={inputCls} value={p.unidadeId ?? ""} onChange={(e) => setP({ ...p, unidadeId: e.target.value ? Number(e.target.value) : null })}>
            <option value="">Todas</option>
            {dados.lojas.map((l) => <option key={l.id} value={l.id}>{l.nome}</option>)}
          </select>
        </Campo>
        <Campo rotulo="Valor mínimo (R$)"><input className={inputCls} type="number" min={0} step="0.01" value={p.valorMin} onChange={(e) => setP({ ...p, valorMin: Number(e.target.value) })} required /></Campo>
        <Campo rotulo="Valor máximo (R$)"><input className={inputCls} type="number" min={0} step="0.01" value={p.valorMax} onChange={(e) => setP({ ...p, valorMax: Number(e.target.value) })} required /></Campo>
        <Campo rotulo="Observação"><input className={inputCls} value={p.observacao ?? ""} onChange={(e) => setP({ ...p, observacao: e.target.value })} placeholder="confirmado na bancada" /></Campo>
        <div className="sm:col-span-3"><Aviso texto={falha} /></div>
        <button className="btn btn-blue sm:col-span-3">{p.id ? "Salvar alteração" : "Adicionar preço"}</button>
      </form>
    </Painel>
  );
}

// ---------- Base técnica ----------

function BaseTecnica() {
  const carregar = useCallback(() => api.artigos(), []);
  const { dados, erro, recarregar } = useCarregar(carregar);
  const vazioA: ArtigoLoja = { tipoAparelho: "Celular", defeito: "", titulo: "", texto: "" };
  const [a, setA] = useState<ArtigoLoja>(vazioA);
  const [falha, setFalha] = useState("");
  if (!dados) return <Carregando erro={erro} />;
  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    setFalha("");
    try {
      await api.salvarArtigo(a);
      setA(vazioA);
      recarregar();
    } catch (x) {
      setFalha(msgErro(x));
    }
  }
  return (
    <Painel titulo="Base técnica">
      <p className="text-sm text-ink/70">Conhecimento de manutenção que a agente usa para explicar o defeito ao cliente. A primeira frase do artigo é a que ela usa: escreva em tom de “normalmente” e “pode ser”, nunca um diagnóstico definitivo.</p>
      <ul className="grid gap-1 text-sm">
        {dados.map((x) => (
          <li key={x.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-black/5 px-3 py-1.5">
            <span><b>{x.titulo}</b> · {x.tipoAparelho} · {x.defeito}</span>
            <button className="font-bold underline" onClick={() => setA(x)}>editar</button>
          </li>
        ))}
        {dados.length === 0 && <li className="text-ink/70">Nenhum artigo cadastrado.</li>}
      </ul>
      <form onSubmit={salvar} className="grid gap-2 sm:grid-cols-3">
        <Campo rotulo="Tipo de aparelho"><input className={inputCls} value={a.tipoAparelho} onChange={(e) => setA({ ...a, tipoAparelho: e.target.value })} required /></Campo>
        <Campo rotulo="Defeito"><input className={inputCls} value={a.defeito} onChange={(e) => setA({ ...a, defeito: e.target.value })} placeholder="tela com líquido" required /></Campo>
        <Campo rotulo="Título"><input className={inputCls} value={a.titulo} onChange={(e) => setA({ ...a, titulo: e.target.value })} required /></Campo>
        <div className="sm:col-span-3">
          <Campo rotulo="Texto"><textarea className={`${inputCls} min-h-24 py-3`} value={a.texto} maxLength={4000} onChange={(e) => setA({ ...a, texto: e.target.value })} required /></Campo>
        </div>
        <div className="sm:col-span-3"><Aviso texto={falha} /></div>
        <button className="btn btn-blue sm:col-span-3">{a.id ? "Salvar alteração" : "Adicionar artigo"}</button>
      </form>
    </Painel>
  );
}

// ---------- Mídias ----------

function Midias() {
  const carregar = useCallback(async () => ({ midias: await api.midiasLoja(), lojas: await api.unidades() }), []);
  const { dados, erro, recarregar } = useCarregar(carregar);
  const [m, setM] = useState<MidiaLoja>({ unidadeId: null, finalidade: "FACHADA", url: "", legenda: null });
  const [falha, setFalha] = useState("");
  if (!dados) return <Carregando erro={erro} />;
  async function acao(fn: () => Promise<unknown>) {
    setFalha("");
    try {
      await fn();
      recarregar();
    } catch (x) {
      setFalha(msgErro(x));
    }
  }
  return (
    <Painel titulo="Mídias que a agente envia">
      <p className="text-sm text-ink/70">Avaliações reais do Google da loja, foto da fachada e mapa. Use o endereço (link) da imagem. Sem loja escolhida, vale para todas.</p>
      <ul className="grid gap-1 text-sm">
        {dados.midias.map((x) => (
          <li key={x.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-black/5 px-3 py-1.5">
            <span className="min-w-0 truncate">
              <b>{FINALIDADES[x.finalidade]}</b> · {x.unidadeId ? dados.lojas.find((l) => l.id === x.unidadeId)?.nome : "todas as lojas"} ·{" "}
              <a className="underline" href={x.url} target="_blank" rel="noreferrer">{x.url}</a>
            </span>
            <button className="font-bold underline" onClick={() => acao(() => api.removerMidia(x.id!))}>remover</button>
          </li>
        ))}
        {dados.midias.length === 0 && <li className="text-ink/70">Nenhuma mídia cadastrada.</li>}
      </ul>
      <form onSubmit={(e) => { e.preventDefault(); void acao(() => api.criarMidia({ ...m, legenda: vazio(m.legenda ?? "") }).then(() => setM({ ...m, url: "", legenda: null }))); }} className="grid gap-2 sm:grid-cols-2">
        <Campo rotulo="Finalidade">
          <select className={inputCls} value={m.finalidade} onChange={(e) => setM({ ...m, finalidade: e.target.value as FinalidadeMidia })}>
            {(Object.keys(FINALIDADES) as FinalidadeMidia[]).map((f) => <option key={f} value={f}>{FINALIDADES[f]}</option>)}
          </select>
        </Campo>
        <Campo rotulo="Loja">
          <select className={inputCls} value={m.unidadeId ?? ""} onChange={(e) => setM({ ...m, unidadeId: e.target.value ? Number(e.target.value) : null })}>
            <option value="">Todas</option>
            {dados.lojas.map((l) => <option key={l.id} value={l.id}>{l.nome}</option>)}
          </select>
        </Campo>
        <Campo rotulo="Endereço (link) da imagem"><input className={inputCls} type="url" value={m.url} onChange={(e) => setM({ ...m, url: e.target.value })} required /></Campo>
        <Campo rotulo="Legenda (opcional)"><input className={inputCls} value={m.legenda ?? ""} onChange={(e) => setM({ ...m, legenda: e.target.value })} /></Campo>
        <div className="sm:col-span-2"><Aviso texto={falha} /></div>
        <button className="btn btn-blue sm:col-span-2">Adicionar mídia</button>
      </form>
    </Painel>
  );
}

// ---------- Estoque ----------

function Estoque() {
  const carregar = useCallback(async () => ({ produtos: await api.produtos(), lojas: await api.unidades(), linhas: await api.estoque() }), []);
  const { dados, erro, recarregar } = useCarregar(carregar);
  const [falha, setFalha] = useState("");
  const [ok, setOk] = useState("");
  if (!dados) return <Carregando erro={erro} />;
  const quantidade = (produtoId: number, unidadeId: number) => dados.linhas.find((l: EstoqueLinha) => l.produtoId === produtoId && l.unidadeId === unidadeId)?.quantidade;
  async function gravar(produtoId: number, unidadeId: number, texto: string) {
    setFalha("");
    setOk("");
    const q = Number(texto);
    if (texto.trim() === "" || !Number.isInteger(q) || q < 0) return setFalha("Informe uma quantidade inteira, a partir de 0.");
    try {
      await api.definirEstoque({ produtoId, unidadeId, quantidade: q });
      setOk("Estoque salvo.");
      recarregar();
    } catch (x) {
      setFalha(msgErro(x));
    }
  }
  return (
    <Painel titulo="Estoque por loja">
      <p className="text-sm text-ink/70">A agente só diz que tem o produto se houver quantidade aqui. Produto sem número conta como “sem estoque confirmado”: ela chama alguém da equipe para confirmar.</p>
      <Aviso texto={falha} />
      <Aviso tipo="ok" texto={ok} />
      <div className="overflow-x-auto">
        <table className="w-full min-w-[480px] text-left text-sm">
          <thead>
            <tr className="border-b border-line">
              <th className="py-2 pr-3">Produto</th>
              {dados.lojas.map((l) => <th key={l.id} className="py-2 pr-3">{l.nome}</th>)}
            </tr>
          </thead>
          <tbody>
            {dados.produtos.map((p) => (
              <tr key={p.id} className="border-b border-line/60">
                <td className="py-2 pr-3 font-bold">{p.nome}</td>
                {dados.lojas.map((l) => (
                  <td key={l.id} className="py-1 pr-3">
                    <input
                      aria-label={`Estoque de ${p.nome} em ${l.nome}`}
                      className="min-h-11 w-24 rounded-xl border border-line bg-white px-3"
                      type="number"
                      min={0}
                      defaultValue={quantidade(p.id, l.id!) ?? ""}
                      placeholder="—"
                      onBlur={(e) => {
                        const atual = quantidade(p.id, l.id!);
                        if (e.target.value !== String(atual ?? "")) void gravar(p.id, l.id!, e.target.value);
                      }}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {dados.lojas.length === 0 && <p className="text-sm text-ink/70">Cadastre as lojas primeiro.</p>}
    </Painel>
  );
}

const SERVICO_VAZIO: Servico = { nome: "", preco: 0, prazoDias: 1, garantiaDias: 90, ativo: true };

/** Mão de obra usada nos orçamentos das OS (spec 006). */
function Servicos() {
  const carregar = useCallback(() => api.servicos(), []);
  const { dados, erro, recarregar } = useCarregar(carregar);
  const [s, setS] = useState<Servico>(SERVICO_VAZIO);
  const [falha, setFalha] = useState("");
  if (!dados) return <Carregando erro={erro} />;
  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    setFalha("");
    try {
      await api.salvarServico({ ...s, nome: s.nome.trim() });
      setS(SERVICO_VAZIO);
      recarregar();
    } catch (x) {
      setFalha(msgErro(x));
    }
  }
  return (
    <Painel titulo="Serviços (mão de obra)">
      <p className="text-sm text-ink/70">Usados nas opções do orçamento da OS, junto com as peças do estoque. Prazo e garantia são o padrão sugerido.</p>
      <ul className="grid gap-1 text-sm">
        {dados.map((x) => (
          <li key={x.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-black/5 px-3 py-1.5">
            <span className={x.ativo ? "" : "text-ink/50 line-through"}>
              <b>{x.nome}</b> · {brl(x.preco)} · prazo {x.prazoDias} dia(s) · garantia {x.garantiaDias} dias
            </span>
            <button className="font-bold underline" onClick={() => setS(x)}>editar</button>
          </li>
        ))}
        {dados.length === 0 && <li className="text-ink/70">Nenhum serviço cadastrado.</li>}
      </ul>
      <form onSubmit={salvar} className="grid gap-2 sm:grid-cols-4">
        <Campo rotulo="Serviço"><input className={inputCls} value={s.nome} onChange={(e) => setS({ ...s, nome: e.target.value })} placeholder="Troca de tela" maxLength={120} required /></Campo>
        <Campo rotulo="Preço (R$)"><input className={inputCls} type="number" min={0} step="0.01" value={s.preco} onChange={(e) => setS({ ...s, preco: Number(e.target.value) })} required /></Campo>
        <Campo rotulo="Prazo (dias)"><input className={inputCls} type="number" min={0} value={s.prazoDias} onChange={(e) => setS({ ...s, prazoDias: Number(e.target.value) })} /></Campo>
        <Campo rotulo="Garantia (dias)"><input className={inputCls} type="number" min={0} value={s.garantiaDias} onChange={(e) => setS({ ...s, garantiaDias: Number(e.target.value) })} /></Campo>
        <label className="flex min-h-11 items-center gap-2 text-sm font-bold sm:col-span-4">
          <input type="checkbox" className="size-5" checked={s.ativo} onChange={(e) => setS({ ...s, ativo: e.target.checked })} /> Ativo (aparece no orçamento)
        </label>
        <div className="sm:col-span-4"><Aviso texto={falha} /></div>
        <button className="btn btn-blue sm:col-span-4">{s.id ? "Salvar alteração" : "Adicionar serviço"}</button>
      </form>
    </Painel>
  );
}

const SECOES = [
  { id: "lojas", nome: "Lojas e horários" },
  { id: "precos", nome: "Preços" },
  { id: "servicos", nome: "Serviços" },
  { id: "base", nome: "Base técnica" },
  { id: "midias", nome: "Mídias" },
  { id: "estoque", nome: "Estoque" },
] as const;

/** Tudo que a agente consulta para nunca inventar nada. Só o dono. */
export function Cadastros() {
  const [secao, setSecao] = useState<(typeof SECOES)[number]["id"]>("lojas");
  return (
    <div className="grid gap-4">
      <Titulo sub="O que a agente consulta antes de responder">Cadastros do atendimento</Titulo>
      <nav aria-label="Seções dos cadastros" className="flex flex-wrap gap-2">
        {SECOES.map((s) => (
          <button key={s.id} onClick={() => setSecao(s.id)} aria-current={secao === s.id ? "page" : undefined} className={`min-h-11 rounded-full border-2 px-4 text-sm font-bold ${secao === s.id ? "border-brand bg-sky" : "border-line bg-white"}`}>
            {s.nome}
          </button>
        ))}
      </nav>
      {secao === "lojas" && <Lojas />}
      {secao === "precos" && <Precos />}
      {secao === "servicos" && <Servicos />}
      {secao === "base" && <BaseTecnica />}
      {secao === "midias" && <Midias />}
      {secao === "estoque" && <Estoque />}
    </div>
  );
}
