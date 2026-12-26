"use client";

import { Bell, Building2, ChevronDown, Globe, LifeBuoy, ListChecks, LogOut, Moon, Search, Settings, Sun, User, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { dados as api } from "@/lib/dados";
import { ITENS } from "@/lib/menu";
import { avisosDesligados } from "@/lib/notificacoes";
import type { Cliente, Ordem, Papel, Usuario } from "@/lib/tipos";
import { PrimeirosPassos, montarPassos } from "./PrimeirosPassos";

type Alerta = { id: string; titulo: string; texto: string; aba: string };
const LIDAS_KEY = "painel-alertas-lidos";
const TEMA_KEY = "painel-tema";

function ler<T>(chave: string, padrao: T): T {
  try {
    const v = localStorage.getItem(chave);
    return v ? (JSON.parse(v) as T) : padrao;
  } catch {
    return padrao;
  }
}
function gravar(chave: string, v: unknown) {
  try {
    localStorage.setItem(chave, JSON.stringify(v));
  } catch {
    // sem armazenamento: vale só nesta visita
  }
}

/** Tema claro/escuro do painel: guarda a escolha neste navegador e aplica a classe no contêiner do painel. */
export function useTemaPainel() {
  const [escuro, setEscuro] = useState(false);
  useEffect(() => setEscuro(ler(TEMA_KEY, false)), []);
  const alternar = useCallback(() => {
    setEscuro((v) => {
      gravar(TEMA_KEY, !v);
      return !v;
    });
  }, []);
  return { escuro, alternar };
}

/** Alertas do sino, montados do que já existe, menos os tipos que a pessoa desligou em Minha conta › Notificações. */
async function montarAlertas(papel: Papel): Promise<Alerta[]> {
  const alertas: Alerta[] = [];
  const off = avisosDesligados();
  const quer = (id: string) => !off.includes(id);
  const dono = papel === "DONO";
  const balcao = dono || papel === "ATENDENTE";
  const hoje = new Date().toLocaleDateString("sv-SE");
  const [quadro, ordens, esquecidas, whats, tarefas, propostas, contratos, resumo, saude] = await Promise.all([
    balcao && quer("mensagens") ? api.quadro().catch(() => null) : Promise.resolve(null),
    api.ordens().catch(() => [] as Ordem[]),
    api.esquecidas().catch(() => [] as Ordem[]),
    dono && quer("whatsapp") ? api.whatsappStatus().catch(() => null) : Promise.resolve(null),
    quer("tarefas") ? api.tarefas(false).catch(() => []) : Promise.resolve([]),
    balcao && quer("propostas") ? api.propostas().catch(() => []) : Promise.resolve([]),
    balcao && quer("contratos") ? api.contratos().catch(() => []) : Promise.resolve([]),
    dono && quer("contas") ? api.resumo(hoje.slice(0, 7)).catch(() => null) : Promise.resolve(null),
    // não dá para desligar: é o que avisa que a loja está perdendo cliente
    dono ? api.saudeSistema().catch(() => null) : Promise.resolve(null),
  ]);
  for (const p of saude?.problemas ?? []) {
    alertas.push({ id: `sistema-${hoje}-${p}`, titulo: "Sistema precisa de atenção", texto: p, aba: p.includes("WhatsApp desconectado") ? "whatsapp" : "chat" });
  }
  if (whats?.configurado && whats.estado !== "open") {
    alertas.push({ id: `whats-${whats.estado}`, titulo: "WhatsApp exige atenção", texto: "A conexão do WhatsApp precisa ser refeita pelo QR code.", aba: "whatsapp" });
  }
  const naoLidas = quadro?.colunas.flatMap((c) => c.cards).filter((c) => c.naoLida) ?? [];
  for (const c of naoLidas.slice(0, 5)) {
    alertas.push({ id: `msg-${c.conversaId}-${c.atualizadoEm}`, titulo: `Mensagem de ${c.nome}`, texto: "Conversa com mensagem nova no WhatsApp.", aba: "chat" });
  }
  for (const o of (quer("aprovadas") ? ordens : []).filter((x) => x.status === "APROVADO").slice(0, 5)) {
    alertas.push({ id: `aprov-${o.id}-${o.decididaEm ?? ""}`, titulo: `${o.numero} aprovada`, texto: `${o.cliente ?? "Cliente"} aprovou o orçamento. Pode começar o conserto.`, aba: "ordens" });
  }
  for (const o of (quer("esquecidos") ? esquecidas : []).slice(0, 5)) {
    alertas.push({ id: `esq-${o.id}`, titulo: `${o.numero}: aparelho esquecido`, texto: `${o.cliente ?? "Cliente"} ainda não retirou o ${o.aparelho ?? "aparelho"}.`, aba: "ordens" });
  }
  const pendentes = tarefas.filter((t) => t.prazo && t.prazo <= hoje);
  if (pendentes.length) {
    const atrasadas = pendentes.filter((t) => t.prazo! < hoje).length;
    alertas.push({ id: `tarefas-${hoje}-${pendentes.length}`, titulo: `${pendentes.length} tarefa(s) para hoje${atrasadas ? `, ${atrasadas} atrasada(s)` : ""}`, texto: pendentes.slice(0, 2).map((t) => t.titulo).join(" · "), aba: "lembretes" });
  }
  for (const p of propostas.filter((x) => x.situacao === "ABERTA" && x.aceitaClienteEm).slice(0, 5)) {
    alertas.push({ id: `prop-${p.id}`, titulo: `${p.clienteNome ?? "Cliente"} aceitou a proposta`, texto: `${p.numero}: gere o pedido de venda.`, aba: "propostas" });
  }
  const em30 = new Date(Date.now() + 30 * 86400000).toLocaleDateString("sv-SE");
  for (const c of contratos.filter((x) => !x.cancelado && x.fim && x.fim >= hoje && x.fim <= em30).slice(0, 5)) {
    alertas.push({ id: `ct-${c.id}-${c.fim}`, titulo: `Contrato vencendo: ${c.clienteNome ?? c.numero}`, texto: `${c.titulo} vence em ${new Date(`${c.fim}T00:00:00`).toLocaleDateString("pt-BR")}.`, aba: "contratos" });
  }
  if (resumo?.atrasadas) {
    alertas.push({ id: `contas-${hoje}-${resumo.atrasadas}`, titulo: `${resumo.atrasadas} conta(s) atrasada(s)`, texto: "Contas a pagar ou a receber vencidas no Financeiro.", aba: "financeiro" });
  }
  return alertas;
}

type Props = {
  eu: Usuario;
  nomePapel: string;
  liberadas: string[] | "todas";
  irPara: (aba: string) => void;
  sair: () => void;
  escuro: boolean;
  alternarTema: () => void;
};

/** Barra do topo do painel: busca global (Ctrl K), loja, tema, notificações e menu da conta. */
export function Topo({ eu, nomePapel, liberadas, irPara, sair, escuro, alternarTema }: Props) {
  const [loja, setLoja] = useState("");
  const [busca, setBusca] = useState(false);
  const [sino, setSino] = useState(false);
  const [conta, setConta] = useState(false);
  const [passos, setPassos] = useState(false);
  const [progresso, setProgresso] = useState<string>("");
  const [alertas, setAlertas] = useState<Alerta[]>([]);
  const [lidas, setLidas] = useState<string[]>([]);

  useEffect(() => {
    api.loja().then((l) => setLoja(l.nome)).catch(() => undefined);
    setLidas(ler<string[]>(LIDAS_KEY, []));
  }, []);
  // "x de 8" do Primeiros passos, conferido quando o menu da conta abre
  useEffect(() => {
    if (conta && eu.papel === "DONO") montarPassos().then((p) => setProgresso(`${p.filter((x) => x.feito).length} de ${p.length}`)).catch(() => undefined);
  }, [conta, eu.papel]);

  useEffect(() => {
    const carregar = () => montarAlertas(eu.papel).then(setAlertas).catch(() => undefined);
    carregar();
    const t = setInterval(carregar, 60_000);
    return () => clearInterval(t);
  }, [eu.papel]);

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setBusca(true);
      }
      if (e.key === "Escape") {
        setSino(false);
        setConta(false);
      }
    };
    document.addEventListener("keydown", tecla);
    return () => document.removeEventListener("keydown", tecla);
  }, []);

  const novos = alertas.filter((a) => !lidas.includes(a.id));
  function marcarLidas() {
    const todas = [...new Set([...lidas, ...alertas.map((a) => a.id)])].slice(-300);
    setLidas(todas);
    gravar(LIDAS_KEY, todas);
  }
  const pode = (aba: string) => aba.startsWith("conta") || liberadas === "todas" || liberadas.includes(aba);
  const inicial = eu.nome.trim()[0]?.toUpperCase() ?? "?";

  return (
    <>
      <header className="topo-painel sticky top-0 z-20 hidden h-16 items-center gap-3 border-b border-line bg-white px-6 md:flex">
        <button onClick={() => setBusca(true)} aria-label="Abrir busca global"
          className="flex h-10 w-full max-w-md items-center gap-2 rounded-xl border border-line bg-white px-3 text-left text-sm text-gray-500 hover:border-gray-300">
          <Search size={16} aria-hidden /> <span className="flex-1 truncate">Buscar clientes, ordens e áreas do painel</span>
          <kbd className="rounded-md border border-line px-1.5 py-0.5 text-[11px] text-gray-500">Ctrl K</kbd>
        </button>
        <div className="ml-auto flex items-center gap-1">
          <span className="mr-2 hidden text-sm font-bold lg:inline">{loja}</span>
          <button onClick={alternarTema} aria-label={escuro ? "Usar tema claro" : "Usar tema escuro"} title={escuro ? "Tema claro" : "Tema escuro"}
            className="grid size-10 place-items-center rounded-lg text-gray-600 hover:bg-gray-50">
            {escuro ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          <div className="relative">
            <button onClick={() => { setSino((v) => !v); setConta(false); }} aria-label="Notificações" aria-expanded={sino}
              className="relative grid size-10 place-items-center rounded-lg text-gray-600 hover:bg-gray-50">
              <Bell size={18} />
              {novos.length > 0 && <span className="absolute right-1.5 top-1.5 grid min-w-4 place-items-center rounded-full bg-brand px-1 text-[10px] font-bold text-white">{novos.length}</span>}
            </button>
            {sino && (
              <div role="dialog" aria-label="Notificações" className="absolute right-0 top-12 z-40 w-[360px] rounded-xl border border-line bg-white shadow-xl">
                <div className="flex items-start justify-between gap-2 border-b border-line p-4">
                  <div>
                    <p className="font-bold">Notificações</p>
                    <p className="text-xs text-gray-500">Notificações recentes e alertas do painel.</p>
                  </div>
                  <button className="text-xs font-bold text-brand" onClick={marcarLidas}>✓ Marcar lidas</button>
                </div>
                <ul className="max-h-[60vh] overflow-y-auto">
                  {alertas.length === 0 && <li className="p-4 text-sm text-gray-500">Nada novo por aqui.</li>}
                  {alertas.map((a) => (
                    <li key={a.id}>
                      <button className="grid w-full gap-0.5 border-b border-line px-4 py-3 text-left hover:bg-gray-50" onClick={() => { setSino(false); irPara(a.aba); }}>
                        <span className="flex items-center gap-2 text-sm font-bold">{a.titulo}{!lidas.includes(a.id) && <span className="size-2 rounded-full bg-brand" aria-label="nova" />}</span>
                        <span className="text-xs text-gray-500">{a.texto}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
          <div className="relative">
            <button onClick={() => { setConta((v) => !v); setSino(false); }} aria-label={`Menu da conta de ${eu.nome}`} aria-expanded={conta}
              className="flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-gray-50">
              <span className="grid size-8 place-items-center rounded-full bg-ink text-sm font-bold text-white">{inicial}</span>
              <span className="hidden text-left leading-tight lg:block">
                <span className="block max-w-[160px] truncate text-sm font-bold">{eu.nome}</span>
                <span className="block text-xs text-gray-500">{nomePapel}</span>
              </span>
              <ChevronDown size={16} className="text-gray-500" />
            </button>
            {conta && (
              <div role="menu" aria-label="Conta" className="absolute right-0 top-12 z-40 w-[280px] rounded-xl border border-line bg-white py-2 shadow-xl">
                <div className="flex items-center gap-3 border-b border-line px-4 pb-3">
                  <span className="grid size-9 place-items-center rounded-full bg-ink font-bold text-white">{inicial}</span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold">{eu.nome}</p>
                    <p className="truncate text-xs text-gray-500">{eu.login}</p>
                    <p className="text-xs text-gray-500">{nomePapel} · {loja}</p>
                  </div>
                </div>
                {([
                  ["conta", "Minha conta", User],
                  ["conta:notificacoes", "Notificações", Bell],
                  ["conta:idioma", "Idioma e moeda", Globe],
                  ["suporte", "Suporte", LifeBuoy],
                ] as const).filter(([aba]) => pode(aba)).map(([aba, nome, Icone]) => (
                  <button key={aba} role="menuitem" className="flex w-full items-center gap-3 px-4 py-2 text-sm hover:bg-gray-50" onClick={() => { setConta(false); irPara(aba); }}>
                    <Icone size={16} className="text-gray-500" /> {nome}
                  </button>
                ))}
                {eu.papel === "DONO" && (
                  <>
                    <div className="my-1 border-t border-line" />
                    <button role="menuitem" className="flex w-full items-center gap-3 px-4 py-2 text-sm hover:bg-gray-50" onClick={() => { setConta(false); setPassos(true); }}>
                      <ListChecks size={16} className="text-gray-500" /> <span className="flex-1 text-left">Primeiros passos</span> <span className="text-xs text-gray-400">{progresso}</span>
                    </button>
                    <div className="my-1 border-t border-line" />
                    <button role="menuitem" className="flex w-full items-center gap-3 px-4 py-2 text-sm hover:bg-gray-50" onClick={() => { setConta(false); irPara("config"); }}>
                      <Building2 size={16} className="text-gray-500" /> Empresa
                    </button>
                  </>
                )}
                <div className="my-1 border-t border-line" />
                <button role="menuitem" className="flex w-full items-center gap-3 px-4 py-2 text-sm text-red-600 hover:bg-red-50" onClick={sair}>
                  <LogOut size={16} /> Sair
                </button>
              </div>
            )}
          </div>
        </div>
      </header>
      {(sino || conta) && <div className="fixed inset-0 z-10" onClick={() => { setSino(false); setConta(false); }} aria-hidden />}
      {passos && <PrimeirosPassos fechar={() => setPassos(false)} irPara={irPara} />}
      {busca && <BuscaGlobal fechar={() => setBusca(false)} irPara={irPara} pode={pode} />}
    </>
  );
}

/** Busca global (Ctrl K): atalhos das telas, clientes e ordens de serviço. */
function BuscaGlobal({ fechar, irPara, pode }: { fechar: () => void; irPara: (aba: string) => void; pode: (aba: string) => boolean }) {
  const [q, setQ] = useState("");
  const [filtro, setFiltro] = useState<"tudo" | "atalhos" | "clientes" | "ordens">("tudo");
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [ordens, setOrdens] = useState<Ordem[]>([]);
  const campo = useRef<HTMLInputElement>(null);

  useEffect(() => {
    campo.current?.focus();
    api.ordens().then(setOrdens).catch(() => undefined);
  }, []);
  useEffect(() => {
    if (q.trim().length < 2) return setClientes([]);
    const t = setTimeout(() => api.clientes(q).then(setClientes).catch(() => setClientes([])), 250);
    return () => clearTimeout(t);
  }, [q]);

  const termo = q.trim().toLowerCase();
  const atalhos = useMemo(() => ITENS.filter((i) => i.aba && pode(i.aba)).filter((i) => !termo || i.nome.toLowerCase().includes(termo)), [termo, pode]);
  const os = termo.length >= 2 ? ordens.filter((o) => [o.numero, o.cliente, o.aparelho].some((x) => x?.toLowerCase().includes(termo))).slice(0, 6) : [];
  const ir = (aba: string) => { fechar(); irPara(aba); };

  return (
    <div className="fixed inset-0 z-50 grid place-items-start bg-black/40 p-4 pt-[10vh]" onClick={fechar}>
      <div role="dialog" aria-label="Busca global" className="mx-auto w-full max-w-xl rounded-2xl bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-2 border-b border-line p-5">
          <div>
            <p className="text-lg font-bold">Busca global</p>
            <p className="text-sm text-gray-500">Encontre telas, clientes e ordens de serviço. Atalho: <b>Ctrl+K</b>.</p>
          </div>
          <button aria-label="Fechar" onClick={fechar} className="grid size-9 place-items-center rounded-lg hover:bg-gray-50"><X size={18} /></button>
        </div>
        <div className="grid gap-3 p-5 pb-3">
          <label className="flex items-center gap-2 rounded-xl border border-line px-3">
            <Search size={16} className="text-gray-500" aria-hidden />
            <input ref={campo} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar atalhos, clientes, ordens…" aria-label="Buscar"
              className="h-11 flex-1 border-0 bg-transparent text-sm outline-none" style={{ boxShadow: "none" }} />
          </label>
          <div className="flex flex-wrap gap-2">
            {([["tudo", "Tudo"], ["atalhos", "Atalhos"], ["clientes", "Clientes"], ["ordens", "Ordens"]] as const).map(([id, nome]) => (
              <button key={id} aria-pressed={filtro === id} onClick={() => setFiltro(id)}
                className={`rounded-full border px-3 py-1 text-xs font-bold ${filtro === id ? "border-brand bg-sky text-brand-dark" : "border-line"}`}>{nome}</button>
            ))}
          </div>
        </div>
        <div className="max-h-[50vh] overflow-y-auto px-2 pb-2">
          {(filtro === "tudo" || filtro === "atalhos") && atalhos.length > 0 && (
            <Grupo titulo="Atalhos">
              {atalhos.map((i) => <Linha key={i.chave} Icone={i.icone} titulo={i.nome} onClick={() => ir(i.aba!)} />)}
            </Grupo>
          )}
          {(filtro === "tudo" || filtro === "clientes") && clientes.length > 0 && (
            <Grupo titulo="Clientes">
              {clientes.slice(0, 6).map((c) => <Linha key={c.id} Icone={User} titulo={c.nome} texto={c.whatsapp ?? ""} onClick={() => ir("clientes")} />)}
            </Grupo>
          )}
          {(filtro === "tudo" || filtro === "ordens") && os.length > 0 && (
            <Grupo titulo="Ordens de serviço">
              {os.map((o) => <Linha key={o.id} Icone={Settings} titulo={`${o.numero} · ${o.cliente ?? ""}`} texto={o.aparelho ?? ""} onClick={() => ir("ordens")} />)}
            </Grupo>
          )}
          {termo.length >= 2 && atalhos.length + clientes.length + os.length === 0 && <p className="p-4 text-sm text-gray-500">Nada encontrado para “{q}”.</p>}
        </div>
        <p className="border-t border-line px-5 py-3 text-xs text-gray-500">Mostra só as telas que você pode abrir. Clientes e ordens aparecem conforme a sua busca.</p>
      </div>
    </div>
  );
}

function Grupo({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <div className="py-1">
      <p className="px-3 py-1 text-xs font-bold text-gray-500">{titulo}</p>
      <ul>{children}</ul>
    </div>
  );
}

function Linha({ Icone, titulo, texto, onClick }: { Icone: React.ComponentType<{ size?: number; className?: string }>; titulo: string; texto?: string; onClick: () => void }) {
  return (
    <li>
      <button onClick={onClick} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-gray-50">
        <span className="grid size-9 place-items-center rounded-lg border border-line"><Icone size={16} className="text-gray-600" /></span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-bold">{titulo}</span>
          {texto && <span className="block truncate text-xs text-gray-500">{texto}</span>}
        </span>
        <span className="text-gray-400" aria-hidden>→</span>
      </button>
    </li>
  );
}
