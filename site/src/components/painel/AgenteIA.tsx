"use client";

import { useCallback, useEffect, useState } from "react";
import { dados as api } from "@/lib/dados";
import { formatarTelefone } from "@/lib/datas";
import type { CardKanban, ConfigAgente, Metricas, ModeloMeta, ModoAgente, RunAgente } from "@/lib/tipos";
import { Bot, Clock, FileText, Gauge, MessagesSquare } from "lucide-react";
import { ComoUsar } from "./Ajuda";
import { Aviso, Campo, Carregando, Kpi, Painel, inputCls, msgErro, useCarregar } from "./ui";

const MODOS: { id: ModoAgente; nome: string; texto: string }[] = [
  { id: "SOMBRA", nome: "Sombra", texto: "A agente escreve, mas nada sai: a equipe aprova cada resposta com um clique. Comece por aqui." },
  { id: "PILOTO", nome: "Piloto", texto: "Responde sozinha só fora do horário de funcionamento; no horário comercial deixa rascunho para a equipe." },
  { id: "AUTOMATICO", nome: "Automático", texto: "Responde sozinha sempre. A equipe pode assumir qualquer conversa a qualquer momento." },
];

function duracao(seg: number): string {
  if (seg < 90) return `${seg} s`;
  return `${Math.round(seg / 60)} min`;
}

const usd = (v: number) => `US$ ${v.toLocaleString("pt-BR", { minimumFractionDigits: 4, maximumFractionDigits: 4 })}`;

function Configuracao({ inicial, salvou }: { inicial: ConfigAgente; salvou: () => void }) {
  const [c, setC] = useState<ConfigAgente>(inicial);
  const [erro, setErro] = useState("");
  const [ok, setOk] = useState("");

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    setErro("");
    setOk("");
    try {
      setC(await api.salvarConfigAgente(c));
      setOk("Configuração salva.");
      salvou();
    } catch (x) {
      setErro(msgErro(x));
    }
  }

  return (
    <Painel titulo="Configuração">
      <form onSubmit={salvar} className="grid gap-4">
        <label className="flex items-center gap-3 rounded-xl border border-line p-3 text-sm font-bold">
          <input type="checkbox" className="size-5" checked={c.ativa} onChange={(e) => setC({ ...c, ativa: e.target.checked })} />
          <span>
            Agente ligada
            <span className="block text-xs font-normal text-ink/60">Desligada, ela não responde nada. A configuração começa desligada.</span>
          </span>
        </label>
        <fieldset className="grid gap-2">
          <legend className="mb-1 text-sm font-bold">Modo</legend>
          {MODOS.map((m) => (
            <label key={m.id} className={`flex items-start gap-3 rounded-xl border-2 p-3 text-sm ${c.modo === m.id ? "border-brand bg-sky/50" : "border-line"}`}>
              <input type="radio" name="modo" className="mt-1 size-4" checked={c.modo === m.id} onChange={() => setC({ ...c, modo: m.id })} />
              <span>
                <b>{m.nome}</b>
                <span className="block text-ink/70">{m.texto}</span>
              </span>
            </label>
          ))}
        </fieldset>
        <Campo rotulo="Nome da agente">
          <input className={inputCls} value={c.nomeAgente} maxLength={60} onChange={(e) => setC({ ...c, nomeAgente: e.target.value })} required />
        </Campo>
        <label className="flex items-center gap-3 text-sm font-bold">
          <input type="checkbox" className="size-5" checked={c.avisaAssistenteVirtual} onChange={(e) => setC({ ...c, avisaAssistenteVirtual: e.target.checked })} />
          Avisar o cliente que é uma assistente virtual
        </label>
        <label className="flex items-center gap-3 text-sm font-bold">
          <input type="checkbox" className="size-5" checked={c.orcamentoDireto} onChange={(e) => setC({ ...c, orcamentoDireto: e.target.checked })} />
          <span>
            Orçamento direto
            <span className="block text-xs font-normal text-ink/60">Ligado: passa o valor da tabela de preços antes do cliente aceitar o diagnóstico. Desligado: só depois.</span>
          </span>
        </label>
        <label className="flex items-center gap-3 text-sm font-bold">
          <input type="checkbox" className="size-5" checked={c.pilotoForaDoHorario} onChange={(e) => setC({ ...c, pilotoForaDoHorario: e.target.checked })} />
          No modo piloto, responder sozinha só fora do horário
        </label>
        <Aviso texto={erro} />
        <Aviso tipo="ok" texto={ok} />
        <button className="btn btn-blue">Salvar configuração</button>
      </form>
    </Painel>
  );
}

function Indicadores() {
  const [dias, setDias] = useState(30);
  const [m, setM] = useState<Metricas | null>(null);
  const [erro, setErro] = useState("");
  useEffect(() => {
    api.metricas(dias).then(setM).catch((e) => setErro(msgErro(e)));
  }, [dias]);
  return (
    <Painel
      titulo="Indicadores"
      acao={
        <select className="min-h-11 rounded-xl border border-line bg-white px-3 text-sm" value={dias} onChange={(e) => setDias(Number(e.target.value))} aria-label="Período">
          <option value={7}>Últimos 7 dias</option>
          <option value={30}>Últimos 30 dias</option>
          <option value={90}>Últimos 90 dias</option>
        </select>
      }
    >
      <Aviso texto={erro} />
      {m && (
        <ul className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          <li><Kpi rotulo="Conversas" valor={String(m.conversas)} nota={`${m.respondidas} respondidas`} /></li>
          <li><Kpi rotulo="1ª resposta" valor={m.respondidas ? duracao(m.tempoMedioPrimeiraRespostaSeg) : "—"} nota="tempo médio" tom="bg-sky" /></li>
          <li><Kpi rotulo="Viram agendamento" valor={`${m.percentualAgendamento}%`} nota={`${m.agendamentos} de ${m.conversas}`} /></li>
          <li><Kpi rotulo="Custo por conversa" valor={usd(m.custoPorConversaUsd)} nota="estimado (IA)" /></li>
          <li><Kpi rotulo="Passou para a equipe" valor={`${m.taxaPassagem}%`} nota={`${m.passagensParaEquipe} conversa(s)`} /></li>
          <li><Kpi rotulo="Execuções" valor={String(m.execucoes)} nota={m.execucoesComErro ? `${m.execucoesComErro} com erro` : "sem erros"} tom={m.execucoesComErro ? "bg-red-50" : "bg-white"} /></li>
        </ul>
      )}
    </Painel>
  );
}

function Replay() {
  const carregar = useCallback(async () => (await api.quadro()).colunas.flatMap((c) => c.cards), []);
  const { dados: cards, erro } = useCarregar(carregar);
  const [escolhida, setEscolhida] = useState<CardKanban | null>(null);
  const [runs, setRuns] = useState<RunAgente[] | null>(null);
  const [falha, setFalha] = useState("");

  async function abrir(c: CardKanban) {
    setEscolhida(c);
    setRuns(null);
    setFalha("");
    try {
      setRuns(await api.runsAgente(c.conversaId));
    } catch (x) {
      setFalha(msgErro(x));
    }
  }

  if (!cards) return <Carregando erro={erro} />;
  return (
    <Painel titulo="Replay dos atendimentos">
      <p className="text-sm text-ink/70">Escolha uma conversa para ver, passo a passo, o que a agente entendeu, decidiu e respondeu, quanto gastou e quanto demorou.</p>
      <ul className="flex flex-wrap gap-2">
        {cards.map((c) => (
          <li key={c.id}>
            <button onClick={() => abrir(c)} aria-pressed={escolhida?.id === c.id} className={`rounded-full border-2 px-3 py-1.5 text-sm font-bold ${escolhida?.id === c.id ? "border-brand bg-sky" : "border-line bg-white"}`}>
              {c.nome} <span className="font-normal text-ink/60">{formatarTelefone(c.whatsapp)}</span>
            </button>
          </li>
        ))}
      </ul>
      <Aviso texto={falha} />
      {escolhida && !runs && !falha && <p className="text-sm text-ink/60">Carregando…</p>}
      {runs && runs.length === 0 && <p className="text-sm text-ink/70">A agente ainda não atendeu esta conversa.</p>}
      <ol className="grid gap-2">
        {runs?.map((r) => {
          let baloes: string[] = [];
          try {
            baloes = r.baloes ? (JSON.parse(r.baloes) as string[]) : [];
          } catch {
            baloes = [];
          }
          return (
            <li key={r.id} className="rounded-xl border border-line p-3 text-sm">
              <details>
                <summary className="flex cursor-pointer flex-wrap items-center gap-2 font-bold">
                  {new Date(r.criadoEm).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}
                  <span className="rounded-full bg-black/5 px-2 py-0.5 text-[11px]">{r.modo}</span>
                  <span className="text-ink/70">{r.passoAntes} → {r.passoDepois}</span>
                  {r.handoff && <span className="rounded-full bg-violet-100 px-2 py-0.5 text-[11px] text-violet-900">passou para a equipe</span>}
                  {r.erro && <span className="rounded-full bg-red-100 px-2 py-0.5 text-[11px] text-red-900">erro</span>}
                </summary>
                <div className="mt-2 grid gap-2">
                  <p><b>Cliente disse:</b> {r.entrada ?? "—"}</p>
                  <p><b>Entendeu:</b> <code className="break-all text-xs">{r.extraido ?? "—"}</code></p>
                  <p><b>Fez no CRM:</b> <code className="break-all text-xs">{r.acoes ?? "—"}</code></p>
                  <div>
                    <b>Respondeu:</b>
                    <ul className="ml-4 list-disc">{baloes.map((b, i) => <li key={i} className="whitespace-pre-wrap">{b}</li>)}</ul>
                  </div>
                  <p className="text-xs text-ink/60">{r.tokensIn} tokens de entrada · {r.tokensOut} de saída · {usd(r.custoUsd)} · {r.latenciaMs} ms</p>
                  {r.erro && <Aviso texto={r.erro} />}
                </div>
              </details>
            </li>
          );
        })}
      </ol>
    </Painel>
  );
}

function LinhaModelo({ m, salvou }: { m: ModeloMeta; salvou: () => void }) {
  const [nome, setNome] = useState(m.nomeMeta ?? "");
  const [erro, setErro] = useState("");
  const [ok, setOk] = useState("");
  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    setErro("");
    setOk("");
    try {
      await api.aprovarModelo(m.chave, nome);
      setOk(nome.trim() ? "Modelo marcado como aprovado." : "Aprovação removida.");
      salvou();
    } catch (x) {
      setErro(msgErro(x));
    }
  }
  return (
    <li className="rounded-xl border border-line p-3 text-sm">
      <p className="flex flex-wrap items-center gap-2 font-bold">
        {m.descricao}
        <span className={`rounded-full px-2 py-0.5 text-[11px] ${m.aprovado ? "bg-emerald-100 text-emerald-900" : "bg-amber/30 text-[#5b3d00]"}`}>{m.aprovado ? "aprovado" : "falta aprovar na Meta"}</span>
      </p>
      <p className="mt-1 whitespace-pre-wrap text-ink/70">{m.corpo}</p>
      {m.botoes && <p className="text-xs text-ink/60">Botões: {m.botoes.split("|").join(" · ")}</p>}
      <form onSubmit={salvar} className="mt-2 flex flex-wrap items-end gap-2">
        <Campo rotulo="Nome do modelo aprovado na Meta">
          <input className={inputCls} value={nome} onChange={(e) => setNome(e.target.value)} placeholder="ex.: lembrete_dia_anterior_v1" />
        </Campo>
        <button className="btn btn-line !min-h-12">Salvar</button>
      </form>
      <Aviso texto={erro} />
      <Aviso tipo="ok" texto={ok} />
    </li>
  );
}

/** Modelos de mensagem: fora da janela de 24 h do WhatsApp só saem modelos aprovados pela Meta. */
function ModelosMeta() {
  const carregar = useCallback(() => api.modelosMeta(), []);
  const { dados, erro, recarregar } = useCarregar(carregar);
  if (!dados) return <Carregando erro={erro} />;
  return (
    <Painel titulo="Modelos de mensagem (follow-up)">
      <p className="text-sm text-ink/70">
        Lembretes, reengajamento, falta e pós-venda chegam ao cliente fora da janela de 24 h do WhatsApp, e nesse caso só podem ir por modelos aprovados pela Meta.
        Crie cada modelo no WhatsApp Manager com o texto abaixo, espere a aprovação e anote aqui o nome exato. Sem isso, o envio falha e a equipe é avisada na conversa.
      </p>
      <ul className="grid gap-2">
        {dados.map((m) => <LinhaModelo key={m.chave} m={m} salvou={recarregar} />)}
      </ul>
    </Painel>
  );
}

/** Configuração, indicadores e replay da agente de IA. Só o dono. */
const ABAS = [
  { id: "geral", nome: "Visão geral", Icone: Gauge },
  { id: "atendimentos", nome: "Atendimentos", Icone: MessagesSquare },
  { id: "modelos", nome: "Mensagens automáticas", Icone: FileText },
  { id: "horario", nome: "Horário e limites", Icone: Clock },
] as const;

/** Horário e limites: quando as mensagens automáticas comerciais podem sair e quantas por cliente. A IA responde 24 h, isso não muda. */
function HorarioLimites({ inicial, salvou }: { inicial: ConfigAgente; salvou: () => void }) {
  const hhmm = (s?: string) => (s ?? "").slice(0, 5);
  const [ini, setIni] = useState(hhmm(inicial.envioInicio) || "08:00");
  const [fim, setFim] = useState(hhmm(inicial.envioFim) || "18:00");
  const [domingo, setDomingo] = useState(!!inicial.envioDomingo);
  const [max, setMax] = useState(String(inicial.maxAutoClienteDia ?? 2));
  const [disparos, setDisparos] = useState(String(inicial.disparosPorDia ?? 200));
  const [erro, setErro] = useState("");
  const [ok, setOk] = useState("");
  const [salvando, setSalvando] = useState(false);

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    setErro("");
    setOk("");
    if (ini >= fim) return setErro("O fim precisa ser depois do início.");
    setSalvando(true);
    try {
      await api.salvarConfigAgente({ ...inicial, envioInicio: ini, envioFim: fim, envioDomingo: domingo, maxAutoClienteDia: Number(max), disparosPorDia: Number(disparos) });
      setOk("Horário e limites salvos.");
      salvou();
    } catch (x) {
      setErro(msgErro(x));
    } finally {
      setSalvando(false);
    }
  }

  const rot = "grid gap-1.5 text-xs font-semibold text-gray-600";
  return (
    <form onSubmit={salvar} className="card grid gap-5 p-5">
      <div>
        <h2 className="flex items-center gap-2 font-semibold"><Clock size={16} className="text-brand" aria-hidden /> Horário e limites</h2>
        <p className="text-sm text-gray-500">Quando as mensagens automáticas de venda podem sair. Fora do horário, a mensagem não se perde: vai no começo da próxima janela.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className={rot}>Começa às<input type="time" className={inputCls} value={ini} onChange={(e) => setIni(e.target.value)} required /></label>
        <label className={rot}>Para às<input type="time" className={inputCls} value={fim} onChange={(e) => setFim(e.target.value)} required /></label>
        <label className={rot}>Máximo por cliente por dia
          <input type="number" min={1} max={10} className={inputCls} value={max} onChange={(e) => setMax(e.target.value)} required />
        </label>
        <label className={rot}>Disparos em massa por dia
          <input type="number" min={1} max={1000} className={inputCls} value={disparos} onChange={(e) => setDisparos(e.target.value)} required />
        </label>
      </div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-blue-600" checked={domingo} onChange={(e) => setDomingo(e.target.checked)} /> Enviar também aos domingos</label>
      <div className="grid gap-2 rounded-xl bg-gray-50 p-4 text-sm text-gray-600">
        <p><b>Seguem este horário:</b> reengajamento de quem parou de responder, pós-venda (pedido de avaliação), aviso de aparelho esquecido e disparos em massa.</p>
        <p><b>Saem na hora certa, sempre:</b> lembretes do horário marcado, aviso de falta, orçamento enviado e OS pronta, porque fazem parte do serviço do cliente.</p>
        <p><b>A agente de IA responde 24 h</b> quando o cliente escreve. Isto aqui só vale para as mensagens que a loja manda por conta própria.</p>
      </div>
      <Aviso texto={erro} />
      <Aviso tipo="ok" texto={ok} />
      <div className="flex justify-end"><button className="btn btn-blue" disabled={salvando}>{salvando ? "Salvando…" : "Salvar horário e limites"}</button></div>
    </form>
  );
}

/** Automações: a agente de IA que atende o WhatsApp (configuração, indicadores, histórico de atendimentos e mensagens automáticas). */
export function AgenteIA() {
  const carregar = useCallback(() => api.configAgente(), []);
  const { dados, erro, recarregar } = useCarregar(carregar);
  const [aba, setAba] = useState<(typeof ABAS)[number]["id"]>("geral");
  if (!dados) return <Carregando erro={erro} />;
  const modo = MODOS.find((m) => m.id === dados.modo)?.nome ?? dados.modo;
  return (
    <div className="grid gap-4">
      <div className="card grid gap-3 p-5 pb-0">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span aria-hidden className="grid size-11 place-items-center rounded-xl bg-sky text-brand"><Bot size={20} /></span>
            <div>
              <h1 className="text-3xl font-semibold leading-tight">Automações</h1>
              <p className="text-sm text-gray-500">A agente de IA que atende o WhatsApp da loja: entende o cliente, responde com os dados cadastrados e agenda.</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className={`flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-semibold ${dados.ativa ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}>
              <span aria-hidden className={`size-2 rounded-full ${dados.ativa ? "bg-emerald-500" : "bg-red-500"}`} />
              {dados.ativa ? `Ligada · modo ${modo.toLowerCase()}` : "Desligada"}
            </span>
            <ComoUsar aba="agente" />
          </div>
        </div>
        <nav className="flex gap-4 overflow-x-auto [&>*]:shrink-0 [&>*]:whitespace-nowrap" aria-label="Automações">
          {ABAS.map((a) => (
            <button key={a.id} aria-current={aba === a.id} onClick={() => setAba(a.id)}
              className={`flex items-center gap-1.5 border-b-2 pb-3 text-sm font-semibold ${aba === a.id ? "border-brand text-brand" : "border-transparent text-gray-500 hover:text-gray-800"}`}>
              <a.Icone size={15} aria-hidden /> {a.nome}
            </button>
          ))}
        </nav>
      </div>
      {!dados.ativa && <Aviso texto="A agente está desligada: nenhuma conversa é respondida por ela." />}
      {aba === "geral" && (
        <>
          <Indicadores />
          <Configuracao inicial={dados} salvou={recarregar} />
        </>
      )}
      {aba === "atendimentos" && <Replay />}
      {aba === "modelos" && <ModelosMeta />}
      {aba === "horario" && <HorarioLimites inicial={dados} salvou={recarregar} />}
    </div>
  );
}
