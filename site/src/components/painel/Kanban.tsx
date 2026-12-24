"use client";

import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  pointerWithin,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { CheckSquare, Clock, Columns3, Filter, Info, ListFilter, MoreVertical, Phone, Search, Trash2, User, UserPlus, Workflow, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { dados as api } from "@/lib/dados";
import { brl, formatarTelefone } from "@/lib/datas";
import type { CardKanban, ColunaKanban, FunilKanban, Quadro, TagKanban, Usuario } from "@/lib/tipos";
import { ComoUsar } from "./Ajuda";
import { Conversa, Etiqueta, desde } from "./Atendimentos";
import { Aviso, Campo, Carregando, inputCls, msgErro } from "./ui";

const LIMITE_COLUNA = 40;
const CORES_COLUNA = ["#4b5563", "#f97316", "#2563eb", "#16a34a", "#84cc16", "#a3a635", "#dc2626", "#7c3aed", "#0ea5e9", "#f59e0b"];
const TAGS_CONHECIDAS = new Set(["Oficial", "Lead Quente", "Lead Morno", "Lead Frio", "IA Pausada", "Suporte", "Agendado", "Não qualificado", "Não fechado"]);
const TEMPERATURAS = ["Lead Quente", "Lead Morno", "Lead Frio"];

type Ordem = "ultima" | "criacao" | "valor" | "nome" | "manual";
const ORDENS: { id: Ordem; nome: string }[] = [
  { id: "ultima", nome: "Padrão (última mensagem)" },
  { id: "criacao", nome: "Criação (mais novos)" },
  { id: "valor", nome: "Valor (maior primeiro)" },
  { id: "nome", nome: "Nome (A a Z)" },
  { id: "manual", nome: "Manual (arrastar)" },
];
type Filtros = { tag: string; temperatura: string; unidade: string; responsavel: string };
const SEM_FILTRO: Filtros = { tag: "", temperatura: "", unidade: "", responsavel: "" };

function ordenar(cards: CardKanban[], modo: Ordem): CardKanban[] {
  const c = [...cards];
  switch (modo) {
    case "criacao":
      return c.sort((a, b) => b.ticket - a.ticket);
    case "valor":
      return c.sort((a, b) => (b.valor ?? -1) - (a.valor ?? -1));
    case "nome":
      return c.sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
    case "manual":
      return c.sort((a, b) => (a.posicao ?? 1e9) - (b.posicao ?? 1e9) || b.atualizadoEm.localeCompare(a.atualizadoEm));
    default:
      return c.sort((a, b) => b.atualizadoEm.localeCompare(a.atualizadoEm));
  }
}

function Modal({ titulo, fechar, children }: { titulo: string; fechar: () => void; children: React.ReactNode }) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && fechar();
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [fechar]);
  return (
    <div className="fixed inset-0 z-[60] grid place-items-center bg-black/40 p-4" onClick={fechar}>
      <div role="dialog" aria-modal="true" aria-label={titulo} className="card grid max-h-[90vh] w-full max-w-md gap-4 overflow-y-auto p-5" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg">{titulo}</h2>
          <button onClick={fechar} aria-label="Fechar" className="flex size-8 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-50">
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function ModalColuna({ inicial, funilId, fechar, pronto }: { inicial?: ColunaKanban; funilId?: number; fechar: () => void; pronto: () => void }) {
  const [nome, setNome] = useState(inicial?.nome ?? "");
  const [info, setInfo] = useState(inicial?.info ?? "");
  const [cor, setCor] = useState(inicial?.cor ?? CORES_COLUNA[0]);
  const [erro, setErro] = useState("");
  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    try {
      if (inicial) await api.editarColuna(inicial.id, { nome, info: info.trim() || null, cor });
      else await api.novaColuna({ nome, info: info.trim() || undefined, cor, funilId });
      pronto();
    } catch (x) {
      setErro(msgErro(x));
    }
  }
  return (
    <Modal titulo={inicial ? "Editar coluna" : "Nova coluna"} fechar={fechar}>
      <form onSubmit={salvar} className="grid gap-3">
        <Campo rotulo="Nome da coluna"><input className={inputCls} value={nome} onChange={(e) => setNome(e.target.value)} maxLength={80} required /></Campo>
        <Campo rotulo="Descrição (aparece no ⓘ)"><input className={inputCls} value={info} onChange={(e) => setInfo(e.target.value)} maxLength={300} /></Campo>
        <div className="grid gap-1.5">
          <span className="text-sm font-bold">Cor da barra</span>
          <div className="flex flex-wrap items-center gap-2">
            {CORES_COLUNA.map((c) => (
              <button type="button" key={c} onClick={() => setCor(c)} aria-label={`Cor ${c}`} aria-pressed={cor === c} className={`size-7 rounded-full border-2 ${cor === c ? "border-gray-900" : "border-white shadow"}`} style={{ backgroundColor: c }} />
            ))}
            <input type="color" aria-label="Outra cor" value={cor} onChange={(e) => setCor(e.target.value)} className="size-8 cursor-pointer rounded-lg p-0.5" />
          </div>
        </div>
        <Aviso texto={erro} />
        <button className="btn btn-blue">{inicial ? "Salvar coluna" : "Criar coluna"}</button>
      </form>
    </Modal>
  );
}

function ModalCard({ colunas, tags, fechar, pronto }: { colunas: ColunaKanban[]; tags: TagKanban[]; fechar: () => void; pronto: () => void }) {
  const [nome, setNome] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [colunaId, setColunaId] = useState<number>(colunas[0]?.id ?? 0);
  const [valor, setValor] = useState("");
  const [marcadas, setMarcadas] = useState<number[]>([]);
  const [erro, setErro] = useState("");
  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    setErro("");
    const v = valor.trim() === "" ? undefined : Number(valor.replace(",", "."));
    if (v !== undefined && (Number.isNaN(v) || v < 0)) return setErro("Informe um valor válido.");
    try {
      const card = await api.novoCard({ nome, whatsapp, colunaId, valor: v });
      for (const t of marcadas) await api.alternarTag(card.id, t, true);
      pronto();
    } catch (x) {
      setErro(msgErro(x));
    }
  }
  return (
    <Modal titulo="Novo card" fechar={fechar}>
      <form onSubmit={salvar} className="grid gap-3">
        <Campo rotulo="Nome do contato"><input className={inputCls} value={nome} onChange={(e) => setNome(e.target.value)} required /></Campo>
        <Campo rotulo="WhatsApp com DDD"><input className={inputCls} inputMode="tel" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} required /></Campo>
        <Campo rotulo="Coluna">
          <select className={inputCls} value={colunaId} onChange={(e) => setColunaId(Number(e.target.value))}>
            {colunas.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
          </select>
        </Campo>
        <Campo rotulo="Valor (R$)"><input className={inputCls} inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} placeholder="opcional" /></Campo>
        <div className="grid gap-1.5">
          <span className="text-sm font-bold">Etiquetas</span>
          <div className="flex flex-wrap gap-1.5">
            {tags.filter((t) => t.nome !== "IA Pausada").map((t) => (
              <button type="button" key={t.id} aria-pressed={marcadas.includes(t.id)} onClick={() => setMarcadas(marcadas.includes(t.id) ? marcadas.filter((x) => x !== t.id) : [...marcadas, t.id])} className={`rounded-full border-2 px-2.5 py-0.5 text-xs font-bold ${marcadas.includes(t.id) ? "border-brand bg-sky" : "border-line bg-white"}`}>
                {t.nome}
              </button>
            ))}
          </div>
        </div>
        <Aviso texto={erro} />
        <button className="btn btn-blue">Criar card</button>
      </form>
    </Modal>
  );
}

function CartaoVisual({ card }: { card: CardKanban }) {
  return (
    <div className="w-[272px] rounded-xl border border-line bg-white p-3.5 shadow-lg">
      <p className="font-bold">{card.nome}</p>
      <p className="text-sm text-gray-500">{card.whatsapp}</p>
    </div>
  );
}

function CardView(props: {
  card: CardKanban;
  selecionando: boolean;
  selecionado: boolean;
  alternarSelecao: () => void;
  abrir: (detalhes: boolean) => void;
  salvarValor: (valor: number | null) => Promise<void>;
}) {
  const { card, selecionando, selecionado, alternarSelecao, abrir, salvarValor } = props;
  const drag = useDraggable({ id: `card-${card.id}`, disabled: selecionando });
  const drop = useDroppable({ id: `card-${card.id}` });
  // o card contém botões e uma caixa de seleção: sem role="button" nem aria-disabled do arrastar, que os deixariam aninhados ou desabilitados
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { role: _papel, "aria-disabled": _desabilitado, ...atributos } = drag.attributes;
  const [editando, setEditando] = useState(false);
  const [valor, setValor] = useState(card.valor === null ? "" : String(card.valor));
  const [verTodos, setVerTodos] = useState(false);
  const entradas = Object.entries(card.campos);
  const aMostrar = verTodos ? entradas : entradas.slice(0, 1);
  const restantes = entradas.length - aMostrar.length;

  async function gravar() {
    setEditando(false);
    const v = valor.trim() === "" ? null : Number(valor.replace(",", "."));
    if (v !== null && (Number.isNaN(v) || v < 0)) return setValor(card.valor === null ? "" : String(card.valor));
    if (v !== card.valor) await salvarValor(v);
  }

  return (
    <div
      ref={(el) => {
        drag.setNodeRef(el);
        drop.setNodeRef(el);
      }}
      {...drag.listeners}
      {...atributos}
      aria-label={`Card de ${card.nome}`}
      className={`relative rounded-xl border bg-white p-3.5 shadow-sm ${drag.isDragging ? "opacity-40" : ""} ${drop.isOver ? "border-brand" : "border-line"} ${selecionado ? "ring-2 ring-brand" : ""}`}
    >
      {card.naoLida && <span aria-label="Mensagem nova" title="Mensagem nova" className="absolute right-3 top-1/2 size-2.5 rounded-full bg-emerald-500" />}
      <div className="flex items-start justify-between gap-2">
        <span className="flex min-w-0 items-center gap-2">
          {selecionando && <input type="checkbox" aria-label={`Selecionar ${card.nome}`} checked={selecionado} onChange={alternarSelecao} className="size-4 shrink-0" />}
          <span className="truncate font-bold text-gray-900">{card.nome}</span>
        </span>
        <span className="shrink-0 text-right text-[10px] leading-3 text-gray-400">
          Ticket nº<br />
          <span className="text-gray-500">{card.ticket}</span>
        </span>
      </div>
      <p className="mt-2 text-[13px] text-gray-700">{card.nome === card.whatsapp ? "" : card.whatsapp}</p>
      {editando ? (
        <input autoFocus aria-label="Valor do negócio" inputMode="decimal" className="mt-0.5 h-8 w-32 px-2 text-sm" value={valor} onChange={(e) => setValor(e.target.value)} onBlur={gravar} onKeyDown={(e) => e.key === "Enter" && gravar()} onPointerDown={(e) => e.stopPropagation()} />
      ) : (
        <button onClick={() => { setValor(card.valor === null ? "" : String(card.valor)); setEditando(true); }} onPointerDown={(e) => e.stopPropagation()} className="mt-0.5 text-[13px] font-bold text-brand">
          {card.valor === null ? "+ Valor" : brl(card.valor)}
        </button>
      )}
      <p className="mt-1 flex items-center gap-1 text-xs text-gray-500">
        <Clock size={12} aria-hidden /> Atualizado {desde(card.atualizadoEm)}
      </p>
      {card.responsavel && (
        <p className="mt-1 flex items-center gap-1 text-xs text-gray-500">
          <User size={12} aria-hidden /> {card.responsavel}
        </p>
      )}
      {card.tags.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1">
          {card.tags.map((t) => <Etiqueta key={t.id} tag={t} />)}
        </div>
      )}
      {card.resumo && <p className="mt-2 line-clamp-2 text-xs text-gray-500">Resumo da conversa: {card.resumo}</p>}
      {aMostrar.map(([k, v]) => <p key={k} className="mt-0.5 text-xs text-gray-500">{k}: {v}</p>)}
      {(restantes > 0 || verTodos) && (
        <button onClick={() => setVerTodos(!verTodos)} onPointerDown={(e) => e.stopPropagation()} className="mt-0.5 text-[11px] text-gray-400 hover:text-gray-600">
          {verTodos ? "mostrar menos" : `+${restantes} campos · clique para ver`}
        </button>
      )}
      <div className="mt-3 flex items-center gap-2" onPointerDown={(e) => e.stopPropagation()}>
        <button onClick={() => abrir(false)} className="btn btn-blue !min-h-9 !px-4">Conversa</button>
        <button onClick={() => abrir(true)} className="rounded-lg px-3 py-1.5 text-sm font-semibold text-gray-600 hover:bg-gray-50">Detalhes</button>
        <a href={`tel:+${card.whatsapp}`} aria-label={`Ligar para ${card.nome}`} title={formatarTelefone(card.whatsapp)} className="flex size-8 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-50">
          <Phone size={16} />
        </a>
      </div>
    </div>
  );
}

function ColunaView(props: {
  col: ColunaKanban;
  cards: CardKanban[];
  pos: number;
  total: number;
  selecionando: boolean;
  selecionados: Set<number>;
  alternar: (id: number) => void;
  abrir: (c: CardKanban, detalhes: boolean) => void;
  salvarValor: (id: number, v: number | null) => Promise<void>;
  editar: () => void;
  mover: (indice: number) => void;
  excluir: () => Promise<void>;
  largura: number;
}) {
  const { col, cards, pos, total, selecionando, selecionados, alternar, abrir, salvarValor, editar, mover, excluir, largura } = props;
  const { setNodeRef, isOver } = useDroppable({ id: `col-${col.id}` });
  const [menu, setMenu] = useState(false);
  const [confirmar, setConfirmar] = useState(false);
  const [limite, setLimite] = useState(LIMITE_COLUNA);
  const [erro, setErro] = useState("");
  return (
    <section aria-label={col.nome} className="shrink-0" style={{ width: largura }}>
      <div className="h-[3px] rounded-full" style={{ backgroundColor: col.cor ?? "#4b5563" }} />
      <header className="relative px-1 pb-2 pt-3">
        <div className="flex items-start justify-between gap-2">
          <h2 className="flex min-w-0 items-center gap-1.5 text-[15px] font-bold text-gray-900">
            <span className="truncate">{col.nome}</span>
            {col.info && <span title={col.info} aria-label={`Sobre a coluna: ${col.info}`} className="flex shrink-0 text-gray-500"><Info size={15} /></span>}
          </h2>
          <button onClick={() => { setMenu(!menu); setConfirmar(false); }} aria-label={`Opções da coluna ${col.nome}`} aria-expanded={menu} className="flex size-7 shrink-0 items-center justify-center rounded-md text-gray-500 hover:bg-gray-200/60">
            <MoreVertical size={16} />
          </button>
        </div>
        <p className="text-xs text-gray-500">Total: {brl(col.total)}</p>
        <p className="text-xs text-gray-500">{col.quantidade} {col.quantidade === 1 ? "negócio" : "negócios"}</p>
        {menu && (
          <div role="menu" className="absolute right-0 top-9 z-20 grid w-52 gap-0.5 rounded-xl border border-line bg-white p-1.5 text-sm shadow-lg">
            <button role="menuitem" className="rounded-lg px-3 py-2 text-left hover:bg-gray-50" onClick={() => { setMenu(false); editar(); }}>Editar (nome, cor, descrição)</button>
            <button role="menuitem" disabled={pos === 0} className="rounded-lg px-3 py-2 text-left hover:bg-gray-50 disabled:text-gray-300" onClick={() => { setMenu(false); mover(pos - 1); }}>Mover para a esquerda</button>
            <button role="menuitem" disabled={pos === total - 1} className="rounded-lg px-3 py-2 text-left hover:bg-gray-50 disabled:text-gray-300" onClick={() => { setMenu(false); mover(pos + 1); }}>Mover para a direita</button>
            {confirmar ? (
              <button role="menuitem" className="rounded-lg bg-red-50 px-3 py-2 text-left font-bold text-red-700" onClick={async () => { try { await excluir(); } catch (x) { setErro(msgErro(x)); } setMenu(false); setConfirmar(false); }}>
                Confirmar exclusão
              </button>
            ) : (
              <button role="menuitem" className="flex items-center gap-2 rounded-lg px-3 py-2 text-left text-red-600 hover:bg-red-50" onClick={() => setConfirmar(true)}><Trash2 size={14} /> Excluir coluna</button>
            )}
          </div>
        )}
        <Aviso texto={erro} />
      </header>
      <div ref={setNodeRef} className={`rolagem-fina grid max-h-[calc(100vh-300px)] min-h-24 content-start gap-3 overflow-y-auto rounded-xl pb-2 pr-1 ${isOver ? "bg-indigo-50/70" : ""}`}>
        {cards.slice(0, limite).map((c) => (
          <CardView key={c.id} card={c} selecionando={selecionando} selecionado={selecionados.has(c.id)} alternarSelecao={() => alternar(c.id)} abrir={(d) => abrir(c, d)} salvarValor={(v) => salvarValor(c.id, v)} />
        ))}
        {cards.length > limite && <button onClick={() => setLimite(limite + LIMITE_COLUNA)} className="rounded-lg py-2 text-sm font-semibold text-brand hover:bg-white">Mostrar mais ({cards.length - limite})</button>}
        {cards.length === 0 && <p className="px-2 py-6 text-center text-sm text-gray-400">Sem negócios</p>}
      </div>
    </section>
  );
}

/** O Kanban de atendimentos: colunas com cor, cards arrastáveis, seleção em massa, filtros e tempo real. */
export function Kanban() {
  const [quadro, setQuadro] = useState<Quadro | null>(null);
  const [funis, setFunis] = useState<FunilKanban[]>([]);
  const [funilId, setFunilId] = useState<number | undefined>(undefined);
  const [tags, setTags] = useState<TagKanban[]>([]);
  const [eu, setEu] = useState<Usuario | null>(null);
  const [loja, setLoja] = useState("");
  const [equipe, setEquipe] = useState<string[]>([]);
  const [erro, setErro] = useState("");
  const [busca, setBusca] = useState("");
  const [ordem, setOrdem] = useState<Ordem>("ultima");
  const [filtros, setFiltros] = useState<Filtros>(SEM_FILTRO);
  const [filtroAberto, setFiltroAberto] = useState(false);
  const [selecionando, setSelecionando] = useState(false);
  const [selecionados, setSelecionados] = useState<Set<number>>(new Set());
  const [processandoMassa, setProcessandoMassa] = useState(false);
  const [aberto, setAberto] = useState<{ id: number; detalhes: boolean } | null>(null);
  const [modal, setModal] = useState<null | "coluna" | "card" | "modelo" | "funil" | { editar: ColunaKanban }>(null);
  const [funisAberto, setFunisAberto] = useState(false);
  const [arrastando, setArrastando] = useState<CardKanban | null>(null);
  const [visao, setVisao] = useState<"kanban" | "lista">("kanban");
  const [tamanho, setTamanho] = useState<"menor" | "padrao" | "maior">("padrao");
  const [etapa, setEtapa] = useState("");
  const [situacao, setSituacao] = useState<"todas" | "quentes" | "semResp" | "aguardando" | "naoLidas">("todas");
  const funilRef = useRef<number | undefined>(undefined);
  funilRef.current = funilId;

  const sensores = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } }),
    useSensor(KeyboardSensor),
  );

  const carregar = useCallback(() => {
    api
      .quadro(funilRef.current)
      .then((q) => {
        setQuadro(q);
        setErro("");
      })
      .catch((e) => setErro(msgErro(e)));
    api.funis().then(setFunis).catch(() => undefined);
  }, []);

  useEffect(() => {
    carregar();
  }, [carregar, funilId]);

  useEffect(() => {
    api.tagsKanban().then(setTags).catch(() => undefined);
    api
      .eu()
      .then((u) => {
        setEu(u);
        if (u.papel === "DONO") api.equipe().then((l) => setEquipe(l.filter((x) => x.ativo).map((x) => x.nome))).catch(() => undefined);
      })
      .catch(() => undefined);
    api.loja().then((l) => setLoja(l.nome)).catch(() => undefined);
    // tempo real: o servidor avisa quando algo muda (recarrega com uma pequena espera para juntar avisos seguidos); consulta a cada 30 s como reserva
    let espera: ReturnType<typeof setTimeout> | undefined;
    const parar = api.escutarQuadro(() => {
      clearTimeout(espera);
      espera = setTimeout(carregar, 250);
    });
    const t = setInterval(carregar, 30_000);
    return () => {
      parar();
      clearTimeout(espera);
      clearInterval(t);
    };
  }, [carregar]);

  const todosOsCards = useMemo(() => quadro?.colunas.flatMap((c) => c.cards) ?? [], [quadro]);
  const unidadesDasTags = useMemo(() => [...new Set(todosOsCards.flatMap((c) => c.tags.map((t) => t.nome)).filter((n) => !TAGS_CONHECIDAS.has(n) && !n.startsWith("Retirado em loja")))].sort(), [todosOsCards]);
  const responsaveis = useMemo(() => [...new Set(todosOsCards.map((c) => c.responsavel).filter((r): r is string => !!r))].sort(), [todosOsCards]);

  const q = busca.trim().toLowerCase();
  const digitos = q.replace(/\D/g, "");
  const combina = (c: CardKanban) =>
    (!q || c.nome.toLowerCase().includes(q) || (digitos !== "" && c.whatsapp.includes(digitos)) || String(c.ticket) === q) &&
    (!filtros.tag || c.tags.some((t) => t.nome === filtros.tag)) &&
    (!filtros.temperatura || c.tags.some((t) => t.nome === filtros.temperatura)) &&
    (!filtros.unidade || c.tags.some((t) => t.nome === filtros.unidade)) &&
    (!filtros.responsavel || c.responsavel === filtros.responsavel) &&
    (situacao === "todas" ||
      (situacao === "quentes" && c.tags.some((t) => t.nome === "Lead Quente")) ||
      (situacao === "semResp" && !c.responsavel) ||
      (situacao === "aguardando" && c.aguardandoHumano) ||
      (situacao === "naoLidas" && c.naoLida));
  const filtrosAtivos = Object.values(filtros).filter(Boolean).length;

  function aplicarMovimento(cardId: number, colunaId: number, indice: number | undefined) {
    setQuadro((atual) => {
      if (!atual) return atual;
      const card = atual.colunas.flatMap((c) => c.cards).find((c) => c.id === cardId);
      if (!card) return atual;
      const colunas = atual.colunas.map((col) => {
        const sem = col.cards.filter((c) => c.id !== cardId);
        const cards = col.id === colunaId ? [...sem.slice(0, indice ?? 0), card, ...sem.slice(indice ?? 0)] : sem;
        return { ...col, cards, quantidade: cards.length, total: cards.reduce((t, c) => t + (c.valor ?? 0), 0) };
      });
      return { ...atual, colunas };
    });
  }

  async function moverCard(cardId: number, colunaId: number, indice?: number) {
    const manual = ordem === "manual";
    aplicarMovimento(cardId, colunaId, manual ? indice : 0);
    try {
      await api.moverCard(cardId, colunaId, manual ? indice : undefined);
    } catch (x) {
      setErro(msgErro(x));
    }
    carregar();
  }

  function aoSoltar(e: DragEndEvent) {
    setArrastando(null);
    if (!e.over || !quadro) return;
    const cardId = Number(String(e.active.id).replace("card-", ""));
    const alvo = String(e.over.id);
    if (alvo.startsWith("col-")) {
      const col = quadro.colunas.find((c) => c.id === Number(alvo.slice(4)));
      if (col) void moverCard(cardId, col.id, col.cards.filter((c) => c.id !== cardId).length);
    } else {
      const sobre = Number(alvo.replace("card-", ""));
      if (sobre === cardId) return;
      const col = quadro.colunas.find((c) => c.cards.some((k) => k.id === sobre));
      if (!col) return;
      const lista = ordenar(col.cards.filter(combina), ordem).filter((c) => c.id !== cardId);
      void moverCard(cardId, col.id, Math.max(0, lista.findIndex((c) => c.id === sobre)));
    }
  }

  async function salvarValor(id: number, valor: number | null) {
    const card = todosOsCards.find((c) => c.id === id);
    try {
      await api.editarCard(id, { valor, resumo: card?.resumo ?? "" });
    } catch (x) {
      setErro(msgErro(x));
    }
    carregar();
  }

  async function abrir(c: CardKanban, detalhes: boolean) {
    setAberto({ id: c.id, detalhes });
    if (c.naoLida) api.marcarLida(c.conversaId).then(carregar).catch(() => undefined);
  }

  async function emMassa(fn: (id: number) => Promise<unknown>) {
    if (processandoMassa) return;
    setErro("");
    setProcessandoMassa(true);
    try {
      for (const id of selecionados) await fn(id);
    } catch (x) {
      setErro(msgErro(x));
    } finally {
      setProcessandoMassa(false);
      setSelecionados(new Set());
      carregar();
    }
  }

  function exportar() {
    if (!quadro) return;
    const linhas = [["Ticket", "Nome", "WhatsApp", "Etapa", "Responsável", "Valor", "Etiquetas"],
      ...quadro.colunas.flatMap((col) => col.cards.map((c) => [String(c.ticket), c.nome, c.whatsapp, col.nome, c.responsavel ?? "", c.valor == null ? "" : c.valor.toFixed(2).replace(".", ","), c.tags.map((t) => t.nome).join(", ")]))];
    const csv = linhas.map((l) => l.map((x) => `"${String(x).replace(/"/g, '""')}"`).join(";")).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" }));
    a.download = `crm-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  if (!quadro) return <Carregando erro={erro} />;
  const cardAberto = todosOsCards.find((c) => c.id === aberto?.id) ?? null;
  const nomeUsuario = eu?.nome ?? "";

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span aria-hidden className="grid size-11 place-items-center rounded-xl bg-sky text-brand"><Columns3 size={20} /></span>
          <div>
            <h1 className="text-3xl font-bold leading-tight">CRM</h1>
            <p className="text-sm text-gray-500">Funis e oportunidades da {loja || "loja"}{nomeUsuario ? ` · ${nomeUsuario}` : ""}.</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <ComoUsar aba="atendimentos" acao={() => setModal("card")} />
          <button onClick={() => setModal("coluna")} className="btn btn-line"><Workflow size={16} aria-hidden /> Configurar funil</button>
          <button onClick={() => setModal("funil")} className="btn btn-line">+ Novo funil <span className="text-xs text-gray-500">{funis.length}/15</span></button>
          <button onClick={exportar} className="btn btn-line">⇩ Exportar</button>
          <button onClick={() => setModal("card")} className="btn btn-blue"><UserPlus size={16} aria-hidden /> Nova oportunidade</button>
        </div>
      </div>

      <nav aria-label="Funis" className="flex gap-4 overflow-x-auto [&>*]:shrink-0 [&>*]:whitespace-nowrap border-b border-line">
        <span className="-mb-px border-b-2 border-brand px-1 pb-2 text-sm font-bold text-brand">Funil ativo</span>
      </nav>

      <div className="card flex flex-wrap items-center gap-2 p-3">
        <span className="rounded-lg border border-line px-2 py-1 text-xs font-bold">{funis.find((f) => f.id === (funilId ?? quadro.funilId))?.nome ?? quadro.funil}</span>
        <span className="text-sm text-gray-500">Oportunidades ligadas às conversas do WhatsApp e às ordens de serviço.</span>
        <div className="ml-auto flex flex-wrap gap-2">
          <div role="group" aria-label="Visão" className="flex rounded-lg ring-1 ring-line">
            {([["kanban", "Kanban"], ["lista", "Lista"]] as const).map(([id, nome]) => (
              <button key={id} aria-pressed={visao === id} onClick={() => setVisao(id)} className={`h-9 px-3 text-sm font-semibold first:rounded-l-lg last:rounded-r-lg ${visao === id ? "bg-sky text-brand" : "text-gray-600"}`}>{nome}</button>
            ))}
          </div>
          {visao === "kanban" && (
            <div role="group" aria-label="Tamanho das colunas" className="flex rounded-lg ring-1 ring-line">
              {([["menor", "Menor"], ["padrao", "Padrão"], ["maior", "Maior"]] as const).map(([id, nome]) => (
                <button key={id} aria-pressed={tamanho === id} onClick={() => setTamanho(id)} className={`h-9 px-3 text-sm font-semibold first:rounded-l-lg last:rounded-r-lg ${tamanho === id ? "bg-sky text-brand" : "text-gray-600"}`}>{nome}</button>
              ))}
            </div>
          )}
        </div>
      </div>

      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {([
          ["todas", "Oportunidades", todosOsCards.length, "Todas as oportunidades deste funil", "bg-sky text-brand"],
          ["quentes", "Mais quentes", todosOsCards.filter((c) => c.tags.some((t) => t.nome === "Lead Quente")).length, "Leads marcados como quentes", "bg-orange-100 text-orange-700"],
          ["aguardando", "Aguardando a equipe", todosOsCards.filter((c) => c.aguardandoHumano).length, "A agente pediu apoio da loja", "bg-red-100 text-red-700"],
          ["semResp", "Sem responsável", todosOsCards.filter((c) => !c.responsavel).length, "Ainda não atribuídos a ninguém", "bg-amber/30 text-[#5b3d00]"],
        ] as const).map(([id, nome, n, nota, cor]) => (
          <li key={id}>
            <button aria-pressed={situacao === id} onClick={() => setSituacao(situacao === id && id !== "todas" ? "todas" : id)}
              className={`card flex w-full items-center gap-3 p-4 text-left ${situacao === id ? "!border-brand ring-1 ring-brand" : ""}`}>
              <span aria-hidden className={`grid size-9 place-items-center rounded-lg ${cor}`}><User size={16} /></span>
              <span className="grid">
                <span className="text-xs text-gray-500">{nome}</span>
                <span className="text-xl font-bold tabular-nums">{n}</span>
                <span className="text-[11px] text-gray-400">{nota}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" aria-hidden />
          <input type="search" aria-label="Buscar oportunidade" placeholder="Buscar por nome, telefone ou ticket…" value={busca} onChange={(e) => setBusca(e.target.value)} className="h-10 w-72 pl-9 pr-3 text-sm" />
        </div>
        <select aria-label="Etapa" value={etapa} onChange={(e) => setEtapa(e.target.value)} className="h-10 text-sm">
          <option value="">Todas as etapas</option>
          {quadro.colunas.map((c) => <option key={c.id} value={String(c.id)}>{c.nome}</option>)}
        </select>
        <select aria-label="Oportunidades" value={situacao} onChange={(e) => setSituacao(e.target.value as typeof situacao)} className="h-10 text-sm">
          <option value="todas">Todas as oportunidades</option>
          <option value="naoLidas">Com mensagem nova</option>
          <option value="quentes">Mais quentes</option>
          <option value="aguardando">Aguardando a equipe</option>
          <option value="semResp">Sem responsável</option>
        </select>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative">
          <button onClick={() => setFunisAberto(!funisAberto)} aria-expanded={funisAberto} className="btn btn-line"><Workflow size={16} aria-hidden /> Funis</button>
          {funisAberto && (
            <div role="menu" className="absolute left-0 top-11 z-30 grid w-60 gap-0.5 rounded-xl border border-line bg-white p-1.5 text-sm shadow-lg">
              {funis.map((f) => (
                <button key={f.id} role="menuitem" onClick={() => { setFunilId(f.id); setFunisAberto(false); }} aria-current={(funilId ?? quadro.funilId) === f.id ? "true" : undefined} className={`rounded-lg px-3 py-2 text-left hover:bg-gray-50 ${(funilId ?? quadro.funilId) === f.id ? "bg-sky font-semibold text-brand" : ""}`}>{f.nome}</button>
              ))}
              <button role="menuitem" onClick={() => { setModal("funil"); setFunisAberto(false); }} className="rounded-lg px-3 py-2 text-left font-semibold text-brand hover:bg-gray-50">+ Novo funil</button>
            </div>
          )}
        </div>
        <button onClick={() => setModal("coluna")} className="btn btn-line"><Columns3 size={16} aria-hidden /> Nova etapa</button>
        <button onClick={() => setModal("modelo")} className="btn btn-line"><Columns3 size={16} aria-hidden /> Usar um modelo</button>
        <button onClick={() => { setSelecionando(!selecionando); setSelecionados(new Set()); }} aria-pressed={selecionando} className={`btn btn-line ${selecionando ? "!border-brand !text-brand" : ""}`}><CheckSquare size={16} className="text-brand" aria-hidden /> Selecionar</button>

        <div className="ml-auto flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2 text-xs text-gray-500">
            Ordenar
            <select aria-label="Ordenar" value={ordem} onChange={(e) => setOrdem(e.target.value as Ordem)} className="h-10 text-sm font-semibold text-gray-800">
              {ORDENS.map((o) => <option key={o.id} value={o.id}>{o.nome}</option>)}
            </select>
          </label>
          <button onClick={() => setFiltroAberto(!filtroAberto)} aria-label="Filtros" aria-expanded={filtroAberto} className="btn btn-line relative !px-3">
            <Filter size={16} />
            {filtrosAtivos > 0 && <span className="absolute -right-1 -top-1 grid size-4 place-items-center rounded-full bg-brand text-[10px] text-white">{filtrosAtivos}</span>}
          </button>
        </div>
      </div>

      {filtroAberto && (
        <div className="card grid gap-3 p-3 sm:grid-cols-5">
          {([["tag", "Etiqueta", tags.map((t) => t.nome)], ["temperatura", "Temperatura", TEMPERATURAS], ["unidade", "Unidade", unidadesDasTags], ["responsavel", "Responsável", responsaveis]] as const).map(([chave, rotulo, opcoes]) => (
            <label key={chave} className="grid gap-1 text-xs font-bold text-gray-500">
              {rotulo}
              <select value={filtros[chave]} onChange={(e) => setFiltros({ ...filtros, [chave]: e.target.value })} className="h-10 text-sm font-normal text-gray-800">
                <option value="">Todos</option>
                {opcoes.map((o) => <option key={o} value={o}>{o}</option>)}
              </select>
            </label>
          ))}
          <button onClick={() => setFiltros(SEM_FILTRO)} className="btn btn-line self-end"><ListFilter size={15} aria-hidden /> Limpar</button>
        </div>
      )}

      {selecionando && (
        <div role="region" aria-label="Ações em massa" className="card flex flex-wrap items-center gap-2 p-3 text-sm">
          <b>{selecionados.size} selecionado(s)</b>
          <select aria-label="Mover selecionados para" disabled={selecionados.size === 0 || processandoMassa} value="" onChange={(e) => { const v = e.target.value; if (v) void emMassa((id) => api.moverCard(id, Number(v))); }} className="h-10 text-sm">
            <option value="">Mover para…</option>
            {quadro.colunas.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
          </select>
          <select aria-label="Aplicar etiqueta" disabled={selecionados.size === 0 || processandoMassa} value="" onChange={(e) => { const v = e.target.value; if (v) void emMassa((id) => api.alternarTag(id, Number(v), true)); }} className="h-10 text-sm">
            <option value="">Aplicar etiqueta…</option>
            {tags.filter((t) => t.nome !== "IA Pausada").map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}
          </select>
          <select aria-label="Atribuir a" disabled={selecionados.size === 0 || processandoMassa} value="" onChange={(e) => { const v = e.target.value; if (v) void emMassa((id) => api.atribuirCard(id, v)); }} className="h-10 text-sm">
            <option value="">Atribuir a…</option>
            {(equipe.length ? equipe : eu ? [eu.nome] : []).map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
          <button disabled={selecionados.size === 0 || processandoMassa} onClick={() => emMassa((id) => api.excluirCard(id))} className="btn btn-line !text-red-600"><Trash2 size={15} aria-hidden /> Excluir</button>
          <button disabled={processandoMassa} onClick={() => { setSelecionando(false); setSelecionados(new Set()); }} className="btn btn-line">Cancelar</button>
        </div>
      )}

      <Aviso texto={erro} />

      {visao === "lista" ? (
        <div className="card overflow-x-auto p-2">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="text-left text-xs text-gray-500">
              <tr><th className="p-2 font-normal">Oportunidade</th><th className="p-2 font-normal">Etapa</th><th className="p-2 font-normal">Responsável</th><th className="p-2 font-normal">Etiquetas</th><th className="p-2 font-normal">Atualizado</th><th className="p-2 text-right font-normal">Valor</th></tr>
            </thead>
            <tbody>
              {quadro.colunas.filter((col) => !etapa || String(col.id) === etapa).flatMap((col) => ordenar(col.cards.filter(combina), ordem).map((c) => (
                <tr key={c.id} className="cursor-pointer border-t border-line hover:bg-gray-50" onClick={() => abrir(c, false)}>
                  <td className="p-2"><b>{c.nome}</b><br /><span className="text-xs text-gray-500">{formatarTelefone(c.whatsapp)} · ticket {c.ticket}</span></td>
                  <td className="p-2">{col.nome}</td>
                  <td className="p-2 text-gray-600">{c.responsavel ?? "—"}</td>
                  <td className="p-2"><span className="flex flex-wrap gap-1">{c.tags.map((t) => <Etiqueta key={t.id} tag={t} />)}</span></td>
                  <td className="p-2 text-gray-500">{desde(c.atualizadoEm)}</td>
                  <td className="p-2 text-right tabular-nums">{c.valor == null ? "—" : brl(c.valor)}</td>
                </tr>
              )))}
            </tbody>
          </table>
          {todosOsCards.filter(combina).length === 0 && <p className="p-6 text-center text-sm text-gray-500">Nenhuma oportunidade com esse filtro.</p>}
        </div>
      ) : (
      <DndContext sensors={sensores} collisionDetection={pointerWithin} onDragStart={(e: DragStartEvent) => setArrastando(todosOsCards.find((c) => `card-${c.id}` === e.active.id) ?? null)} onDragEnd={aoSoltar} onDragCancel={() => setArrastando(null)}>
        <div className="rolagem-fina flex items-start gap-4 overflow-x-auto pb-4" aria-label="Colunas do funil">
          {quadro.colunas.filter((col) => !etapa || String(col.id) === etapa).map((col, i) => (
            <ColunaView
              key={col.id}
              largura={tamanho === "menor" ? 248 : tamanho === "maior" ? 360 : 300}
              col={col}
              cards={ordenar(col.cards.filter(combina), ordem)}
              pos={i}
              total={quadro.colunas.length}
              selecionando={selecionando}
              selecionados={selecionados}
              alternar={(id) => setSelecionados((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; })}
              abrir={abrir}
              salvarValor={salvarValor}
              editar={() => setModal({ editar: col })}
              mover={(indice) => api.moverColuna(col.id, indice).then(carregar).catch((x) => setErro(msgErro(x)))}
              excluir={async () => { await api.excluirColuna(col.id); carregar(); }}
            />
          ))}
        </div>
        <DragOverlay>{arrastando ? <CartaoVisual card={arrastando} /> : null}</DragOverlay>
      </DndContext>
      )}

      {modal === "coluna" && <ModalColuna funilId={quadro.funilId} fechar={() => setModal(null)} pronto={() => { setModal(null); carregar(); }} />}
      {typeof modal === "object" && modal && "editar" in modal && <ModalColuna inicial={modal.editar} fechar={() => setModal(null)} pronto={() => { setModal(null); carregar(); }} />}
      {modal === "card" && <ModalCard colunas={quadro.colunas} tags={tags} fechar={() => setModal(null)} pronto={() => { setModal(null); carregar(); }} />}
      {modal === "funil" && <ModalFunil fechar={() => setModal(null)} pronto={(f) => { setModal(null); setFunilId(f.id); }} />}
      {modal === "modelo" && <ModalModelo fechar={() => setModal(null)} pronto={(f) => { setModal(null); setFunilId(f.id); }} />}
      {cardAberto && <Conversa key={`${cardAberto.id}-${aberto?.detalhes}`} card={cardAberto} quadro={quadro} tags={tags} detalhesAbertos={aberto?.detalhes} fechar={() => setAberto(null)} mudou={carregar} />}
    </div>
  );
}

function ModalFunil({ fechar, pronto }: { fechar: () => void; pronto: (f: FunilKanban) => void }) {
  const [nome, setNome] = useState("");
  const [erro, setErro] = useState("");
  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    try {
      pronto(await api.criarFunil(nome));
    } catch (x) {
      setErro(msgErro(x));
    }
  }
  return (
    <Modal titulo="Novo funil" fechar={fechar}>
      <form onSubmit={salvar} className="grid gap-3">
        <Campo rotulo="Nome do funil"><input className={inputCls} value={nome} onChange={(e) => setNome(e.target.value)} maxLength={80} required /></Campo>
        <Aviso texto={erro} />
        <button className="btn btn-blue">Criar funil</button>
      </form>
    </Modal>
  );
}

function ModalModelo({ fechar, pronto }: { fechar: () => void; pronto: (f: FunilKanban) => void }) {
  const [erro, setErro] = useState("");
  const [criando, setCriando] = useState(false);
  async function criar() {
    setCriando(true);
    try {
      pronto(await api.modeloAssistencia());
    } catch (x) {
      setErro(msgErro(x));
      setCriando(false);
    }
  }
  return (
    <Modal titulo="Usar um modelo" fechar={fechar}>
      <p className="text-sm text-gray-600">
        Cria um funil novo de <b>assistência técnica</b>: Em aberto, Suporte, Agendado, depois Orçamento enviado, Pronto para retirada e Retirado em loja
        (uma coluna de cada para cada loja cadastrada), Não qualificado e Não fechado. Os funis que você já tem não mudam.
      </p>
      <Aviso texto={erro} />
      <button onClick={criar} disabled={criando} className="btn btn-blue">{criando ? "Criando…" : "Criar funil de assistência técnica"}</button>
    </Modal>
  );
}
