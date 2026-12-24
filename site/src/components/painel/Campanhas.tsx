"use client";

import { CalendarClock, History, Megaphone, Plus, Send, TriangleAlert, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { dados as api } from "@/lib/dados";
import { formatarTelefone } from "@/lib/datas";
import type { Campanha, Cliente, DestinatarioDisparo } from "@/lib/tipos";
import { ComoUsar } from "./Ajuda";
import { Aviso, Carregando, inputCls, msgErro, useCarregar } from "./ui";

const RODAPE = "Responda SAIR para não receber mais mensagens como esta.";
const MAX = 1000;
const MODELOS = [
  { nome: "Promoção de película", titulo: "Promoção de películas", texto: "Oi {nome}! Esta semana a película 3D está com instalação grátis na Lojas Andrade. Quer reservar a sua?" },
  { nome: "Revisão pós-reparo", titulo: "Revisão do seu aparelho", texto: "Oi {nome}! Faz um tempo que consertamos seu celular. Quer uma revisão gratuita para garantir que está tudo certo?" },
  { nome: "Acessórios novos", titulo: "Chegaram acessórios novos", texto: "Oi {nome}! Chegaram carregadores, capinhas e caixinhas de som novas na Lojas Andrade. Quer que eu te mande as fotos?" },
];

type Situacao = "agendado" | "enviando" | "concluido" | "cancelado";
function situacao(c: Campanha): Situacao {
  if (c.pendentes > 0) return c.agendadaPara && new Date(c.agendadaPara) > new Date() && c.pendentes === c.destinatarios ? "agendado" : "enviando";
  return c.enviados + c.falhas === 0 && c.cancelados > 0 ? "cancelado" : "concluido";
}
const NOME_SITUACAO: Record<Situacao, [string, string]> = {
  agendado: ["Agendado", "bg-sky text-brand"],
  enviando: ["Enviando", "bg-amber/30 text-[#5b3d00]"],
  concluido: ["Concluído", "bg-emerald-50 text-emerald-700"],
  cancelado: ["Cancelado", "bg-gray-100 text-gray-500"],
};
const NOME_STATUS: Record<DestinatarioDisparo["status"], string> = { PENDENTE: "Na fila", ENVIADO: "Enviado", CANCELADO: "Cancelado", FALHOU: "Falhou" };
const quando = (s: string) => new Date(s).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
const primeiroNome = (n: string) => n.trim().split(/\s+/)[0] ?? "";

/** "Novo disparo": nome, público (só quem aceitou), fila, mensagem com {nome}, prévia e início agora ou agendado. */
function NovoDisparo({ publico, voltar, pronto }: { publico: Cliente[]; voltar: () => void; pronto: (c: Campanha) => void }) {
  const [titulo, setTitulo] = useState("");
  const [texto, setTexto] = useState("");
  const [busca, setBusca] = useState("");
  const [fila, setFila] = useState<number[]>([]);
  const [agendar, setAgendar] = useState(false);
  const [quandoEnviar, setQuandoEnviar] = useState("");
  const [erro, setErro] = useState("");
  const [salvando, setSalvando] = useState(false);
  const termo = busca.trim().toLowerCase();
  const dig = busca.replace(/\D/g, "");
  const lista = publico.filter((c) => !termo || c.nome.toLowerCase().includes(termo) || (dig.length >= 3 && (c.whatsapp ?? "").includes(dig)));
  const naFila = fila.map((id) => publico.find((c) => c.id === id)).filter((c): c is Cliente => !!c);
  const alternar = (id: number) => setFila((f) => (f.includes(id) ? f.filter((x) => x !== id) : [...f, id]));
  const exemplo = naFila[0]?.nome ?? "Maria";
  const previa = texto.replaceAll("{nome}", primeiroNome(exemplo)).trim();

  async function criar(e: React.FormEvent) {
    e.preventDefault();
    if (salvando) return;
    if (!fila.length) return setErro("Marque pelo menos um contato para a fila.");
    if (agendar && !quandoEnviar) return setErro("Escolha a data e a hora do agendamento.");
    setErro("");
    setSalvando(true);
    try {
      pronto(await api.criarCampanha({ titulo: titulo.trim(), texto: texto.trim(), clienteIds: fila, agendarPara: agendar ? `${quandoEnviar}:00` : null }));
    } catch (x) {
      setErro(msgErro(x));
    } finally {
      setSalvando(false);
    }
  }

  const rot = "grid gap-1.5 text-xs font-semibold text-gray-600";
  return (
    <form onSubmit={criar} className="grid gap-4">
      <nav className="text-sm text-gray-500"><button type="button" className="font-semibold text-brand" onClick={voltar}>Disparos</button> › Novo disparo</nav>
      <section className="card grid gap-5 p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h1 className="text-2xl font-semibold">Novo disparo</h1>
            <p className="text-xs text-gray-500">Uma mensagem para vários clientes, com ritmo seguro e opção de saída. Horário de Brasília.</p>
          </div>
          <p className="text-xs text-gray-500"><span className="text-red-600">*</span> Campos obrigatórios</p>
        </div>
        <p className="flex gap-2 rounded-xl bg-amber/20 p-3 text-sm text-[#5b3d00]">
          <TriangleAlert size={16} className="mt-0.5 shrink-0" aria-hidden />
          Envio em massa para quem não pediu pode fazer o WhatsApp restringir ou bloquear o número da loja. Envie só para clientes que conhecem a loja, evite repetir a mesma mensagem e respeite quem pedir para sair.
        </p>
        <label className={rot}><span>Nome do disparo <span className="text-red-600">*</span></span>
          <input className={inputCls} value={titulo} onChange={(e) => setTitulo(e.target.value)} required maxLength={80} placeholder="Ex.: Promoção de Natal" />
        </label>

        <div className="grid gap-4 lg:grid-cols-2">
          <div className="grid content-start gap-2 rounded-2xl border border-line p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="font-semibold">Público</p>
              <span className="text-xs text-gray-500">{lista.length} contato{lista.length === 1 ? "" : "s"}</span>
            </div>
            <p className="text-xs text-gray-500">Só aparecem clientes com WhatsApp que aceitaram receber mensagens.</p>
            <input type="search" className={inputCls} value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar por nome ou número" aria-label="Buscar contatos" />
            <div className="flex gap-3 text-xs font-semibold text-brand">
              <button type="button" onClick={() => setFila((f) => [...new Set([...f, ...lista.map((c) => c.id)])])}>Marcar todos da lista</button>
              <button type="button" onClick={() => setFila([])}>Limpar fila</button>
            </div>
            <ul className="grid max-h-72 overflow-y-auto rounded-xl border border-line">
              {lista.length === 0 ? <li className="p-3 text-sm text-gray-500">Nenhum cliente com WhatsApp e consentimento com esse filtro.</li> : lista.map((c) => (
                <li key={c.id} className="border-b border-line last:border-0">
                  <label className="flex cursor-pointer items-center gap-3 p-2.5 text-sm hover:bg-gray-50">
                    <input type="checkbox" className="h-4 w-4" checked={fila.includes(c.id)} onChange={() => alternar(c.id)} />
                    <span className="min-w-0 flex-1 truncate">{c.nome}</span>
                    <span className="text-xs text-gray-500">{formatarTelefone(c.whatsapp ?? "")}</span>
                  </label>
                </li>
              ))}
            </ul>
          </div>
          <div className="grid content-start gap-2 rounded-2xl border border-line p-4">
            <p className="font-semibold">Fila do disparo ({naFila.length})</p>
            {naFila.length === 0 ? <p className="text-sm text-gray-500">Marque os contatos na lista. Eles aparecem aqui, na ordem de envio.</p> : (
              <ol className="grid max-h-56 gap-1 overflow-y-auto text-sm">
                {naFila.map((c, i) => (
                  <li key={c.id} className="flex items-center justify-between gap-2 rounded-lg bg-gray-50 px-2 py-1">
                    <span className="truncate"><span className="text-gray-400">{i + 1}.</span> {c.nome}</span>
                    <button type="button" aria-label={`Tirar ${c.nome} da fila`} onClick={() => alternar(c.id)} className="text-gray-400 hover:text-gray-700"><X size={14} /></button>
                  </li>
                ))}
              </ol>
            )}
            <p className="text-xs text-gray-500">Uma mensagem a cada 90 a 180 segundos, até 200 por dia, de segunda a sábado das 8h às 18h. Quem responder SAIR não recebe os próximos.</p>
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <div className="grid content-start gap-2">
            <label className={rot}>
              <span className="flex justify-between"><span>Mensagem <span className="text-red-600">*</span></span><span className="font-normal text-gray-400">{texto.length}/{MAX}</span></span>
              <textarea className={`${inputCls} min-h-36 py-3`} value={texto} onChange={(e) => setTexto(e.target.value)} required maxLength={MAX} />
            </label>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <button type="button" className="rounded-full border border-line px-3 py-1 font-semibold hover:border-brand" onClick={() => setTexto((t) => `${t}{nome}`)}>Inserir {"{nome}"}</button>
              {MODELOS.map((m) => <button key={m.nome} type="button" className="rounded-full border border-line px-3 py-1 hover:border-brand" onClick={() => { setTexto(m.texto); if (!titulo) setTitulo(m.titulo); }}>{m.nome}</button>)}
            </div>
            <p className="text-xs text-gray-500">{"{nome}"} vira o primeiro nome do cliente. Mensagens curtas, com o nome e uma pergunta no final, recebem mais respostas.</p>
          </div>
          <div className="grid content-start gap-2">
            <p className="text-xs font-semibold text-gray-600">Prévia da mensagem</p>
            <div className="rounded-2xl bg-[#e7f8e9] p-3 text-sm">
              <p className="whitespace-pre-wrap">{previa || <span className="text-gray-500">Escreva a mensagem ao lado.</span>}</p>
              <p className="mt-2 text-xs text-gray-600">{RODAPE}</p>
            </div>
          </div>
        </div>

        <div className="grid gap-2">
          <p className="text-xs font-semibold text-gray-600">Início</p>
          <div className="flex flex-wrap items-center gap-2">
            <div className="grid grid-cols-2 gap-1 rounded-xl bg-gray-100 p-1" role="radiogroup" aria-label="Início do disparo">
              {[false, true].map((v) => (
                <button key={String(v)} type="button" role="radio" aria-checked={agendar === v} onClick={() => setAgendar(v)}
                  className={`rounded-lg px-4 py-1.5 text-sm font-semibold ${agendar === v ? "bg-white shadow-sm" : "text-gray-500"}`}>{v ? "Agendar" : "Agora"}</button>
              ))}
            </div>
            {agendar && <input type="datetime-local" aria-label="Data e hora do disparo" className="h-10 px-2 text-sm" value={quandoEnviar} onChange={(e) => setQuandoEnviar(e.target.value)} />}
          </div>
        </div>
        <Aviso texto={erro} />
      </section>
      <div className="sticky bottom-0 z-20 flex justify-between gap-2 rounded-t-2xl border-t border-line bg-white/95 p-3 backdrop-blur">
        <button type="button" className="btn btn-line" onClick={voltar}>Cancelar</button>
        <button className="btn btn-blue" disabled={salvando || !fila.length}><Send size={15} aria-hidden /> {salvando ? "Criando…" : `Criar disparo (${fila.length})`}</button>
      </div>
    </form>
  );
}

/** Detalhe de um disparo: situação de cada destinatário e cancelar os que ainda estão na fila. */
function Detalhe({ c, fechar, mudou }: { c: Campanha; fechar: () => void; mudou: () => void }) {
  const carregar = useCallback(() => api.destinatariosCampanha(c.id), [c.id]);
  const { dados, erro, recarregar } = useCarregar(carregar);
  const [falha, setFalha] = useState("");
  async function cancelar() {
    setFalha("");
    try {
      await api.cancelarCampanha(c.id);
      recarregar();
      mudou();
    } catch (x) {
      setFalha(msgErro(x));
    }
  }
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/30 p-4" role="dialog" aria-modal aria-label={c.titulo}>
      <div className="card grid max-h-[90vh] w-full max-w-2xl gap-3 overflow-y-auto p-5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold">{c.titulo}</h2>
            <p className="text-xs text-gray-500">Criado em {quando(c.criadaEm)}{c.agendadaPara ? ` · agendado para ${quando(c.agendadaPara)}` : ""}</p>
          </div>
          <button aria-label="Fechar" className="text-gray-400 hover:text-gray-700" onClick={fechar}><X size={18} /></button>
        </div>
        <p className="whitespace-pre-wrap rounded-xl bg-gray-50 p-3 text-sm">{c.texto}</p>
        <Aviso texto={falha} />
        {!dados ? <Carregando erro={erro} /> : (
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-gray-500"><tr><th className="p-2 font-normal">Cliente</th><th className="p-2 font-normal">Situação</th><th className="p-2 font-normal">Horário</th></tr></thead>
            <tbody>
              {dados.map((d) => (
                <tr key={d.clienteId} className="border-t border-line">
                  <td className="p-2">{d.nome ?? `Cliente #${d.clienteId}`}</td>
                  <td className="p-2" title={d.detalhe ?? undefined}>{NOME_STATUS[d.status]}{d.detalhe && <span className="block text-xs text-gray-500">{d.detalhe}</span>}</td>
                  <td className="p-2 text-gray-600">{quando(d.executadoEm ?? d.executarEm)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <div className="flex justify-end gap-2">
          {dados?.some((d) => d.status === "PENDENTE") && <button className="btn btn-line !text-red-700" onClick={cancelar}>Cancelar envios na fila</button>}
          <button className="btn btn-blue" onClick={fechar}>Fechar</button>
        </div>
      </div>
    </div>
  );
}

/** Disparos e Programações: mensagens de WhatsApp para vários clientes (só quem aceitou), em ritmo seguro, agora ou agendadas. */
export function Campanhas() {
  const carregar = useCallback(async () => {
    const [lista, publico] = await Promise.all([api.campanhas(), api.publicoCampanha()]);
    return { lista, publico };
  }, []);
  const { dados, erro, recarregar } = useCarregar(carregar);
  const [aba, setAba] = useState<"todos" | "programadas" | "historico">("todos");
  const [filtro, setFiltro] = useState<"" | Situacao>("");
  const [novo, setNovo] = useState(false);
  const [aberto, setAberto] = useState<number | null>(null);
  const [ok, setOk] = useState("");

  // atualiza a situação enquanto houver disparo na fila
  const temFila = dados?.lista.some((c) => c.pendentes > 0);
  useEffect(() => {
    if (!temFila) return;
    const t = setInterval(recarregar, 30000);
    return () => clearInterval(t);
  }, [temFila, recarregar]);

  if (!dados) return <Carregando erro={erro} />;
  if (novo) return <NovoDisparo publico={dados.publico} voltar={() => setNovo(false)} pronto={(c) => { setNovo(false); setOk(`Disparo "${c.titulo}" criado para ${c.destinatarios} cliente(s).`); recarregar(); }} />;

  const programadas = dados.lista.filter((c) => situacao(c) === "agendado");
  const historico = dados.lista.filter((c) => ["concluido", "cancelado"].includes(situacao(c)));
  const base = aba === "programadas" ? programadas : aba === "historico" ? historico : dados.lista;
  const lista = base.filter((c) => !filtro || situacao(c) === filtro);
  const abas = [
    { id: "todos" as const, nome: "Disparos em massa", Icone: Megaphone, n: dados.lista.length },
    { id: "programadas" as const, nome: "Programadas", Icone: CalendarClock, n: programadas.length },
    { id: "historico" as const, nome: "Histórico", Icone: History, n: historico.length },
  ];
  const campanhaAberta = dados.lista.find((c) => c.id === aberto) ?? null;

  return (
    <div className="grid gap-4">
      <div className="card grid gap-3 p-5 pb-0">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span aria-hidden className="grid size-11 place-items-center rounded-xl bg-sky text-brand"><Send size={20} /></span>
            <div>
              <h1 className="text-3xl font-semibold leading-tight">Disparos e Programações</h1>
              <p className="text-sm text-gray-500">Mensagens do WhatsApp para os clientes que aceitaram receber, com a situação de cada envio.</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <ComoUsar aba="campanhas" acao={() => setNovo(true)} />
            <button className="btn btn-blue" onClick={() => setNovo(true)}><Plus size={16} aria-hidden /> Novo disparo</button>
          </div>
        </div>
        <nav className="flex gap-4 overflow-x-auto [&>*]:shrink-0 [&>*]:whitespace-nowrap" aria-label="Disparos">
          {abas.map((a) => (
            <button key={a.id} aria-current={aba === a.id} onClick={() => setAba(a.id)}
              className={`flex items-center gap-1.5 border-b-2 pb-3 text-sm font-semibold ${aba === a.id ? "border-brand text-brand" : "border-transparent text-gray-500 hover:text-gray-800"}`}>
              <a.Icone size={15} aria-hidden /> {a.nome} <span className="text-xs font-normal text-gray-400">{a.n}</span>
            </button>
          ))}
        </nav>
      </div>
      <Aviso tipo="ok" texto={ok} />

      <section className="card grid gap-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-semibold">{abas.find((a) => a.id === aba)?.nome}</h2>
            <p className="text-xs text-gray-500">Até 200 por dia, de segunda a sábado, das 8h às 18h · {dados.publico.length} cliente(s) podem receber</p>
          </div>
          <select aria-label="Filtrar disparos por situação" className="h-9 text-sm" value={filtro} onChange={(e) => setFiltro(e.target.value as typeof filtro)}>
            <option value="">Todas as situações</option>
            {(Object.keys(NOME_SITUACAO) as Situacao[]).map((s) => <option key={s} value={s}>{NOME_SITUACAO[s][0]}</option>)}
          </select>
        </div>
        {lista.length === 0 ? (
          <div className="grid justify-items-center gap-2 py-10 text-center">
            <p className="font-semibold">Nenhum disparo {aba === "programadas" ? "programado" : aba === "historico" ? "concluído" : "ainda"}</p>
            <p className="text-sm text-gray-500">Escolha os clientes e envie uma mensagem para todos eles com ritmo seguro.</p>
            <button className="btn btn-blue" onClick={() => setNovo(true)}><Plus size={16} aria-hidden /> Novo disparo</button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-sm">
              <thead className="text-left text-xs text-gray-500">
                <tr><th className="p-2 font-normal">Disparo</th><th className="p-2 font-normal">Início</th><th className="p-2 font-normal">Situação</th><th className="p-2 text-right font-normal">Enviados</th><th className="p-2 text-right font-normal">Na fila</th><th className="p-2 text-right font-normal">Falhas</th></tr>
              </thead>
              <tbody>
                {lista.map((c) => {
                  const [nome, cor] = NOME_SITUACAO[situacao(c)];
                  return (
                    <tr key={c.id} className="cursor-pointer border-t border-line hover:bg-gray-50" onClick={() => setAberto(c.id)}>
                      <td className="p-2"><b>{c.titulo}</b><br /><span className="text-xs text-gray-500">{c.destinatarios} cliente(s)</span></td>
                      <td className="p-2 text-gray-600">{quando(c.agendadaPara ?? c.criadaEm)}</td>
                      <td className="p-2"><span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${cor}`}>{nome}</span></td>
                      <td className="p-2 text-right tabular-nums">{c.enviados}</td>
                      <td className="p-2 text-right tabular-nums">{c.pendentes}</td>
                      <td className={`p-2 text-right tabular-nums ${c.falhas ? "font-semibold text-red-700" : ""}`}>{c.falhas}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
      {campanhaAberta && <Detalhe c={campanhaAberta} fechar={() => setAberto(null)} mudou={recarregar} />}
    </div>
  );
}
