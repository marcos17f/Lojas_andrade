"use client";

import { AlarmClock, Flame, UserPlus, UserX, Users } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { dados as api } from "@/lib/dados";
import { brl, formatarTelefone } from "@/lib/datas";
import type { CardKanban, Quadro, TagKanban } from "@/lib/tipos";
import { ComoUsar } from "./Ajuda";
import { Conversa, desde } from "./Atendimentos";
import { Aviso, Carregando, inputCls, msgErro, useCarregar } from "./ui";

const PRIORIDADES = ["Urgente", "Alta", "Média", "Baixa"] as const;
const ORIGENS = ["WhatsApp", "Instagram", "Indicação", "Loja física", "Anúncio", "Site", "Cadastro manual"];
const POR_PAGINA = 20;
const hoje = () => new Date().toISOString().slice(0, 10);

type Filtro = { nome: string; busca: string; etapa: string; prioridade: string; origem: string; responsavel: string; etiqueta: string };
// shortcut: filtros salvos ficam no navegador de quem salvou; levar para a API se a equipe quiser compartilhar
const CHAVE_FILTROS = "la_filtros_leads";
function lerFiltros(): Filtro[] {
  try {
    return JSON.parse(localStorage.getItem(CHAVE_FILTROS) ?? "[]");
  } catch {
    return [];
  }
}
function gravarFiltros(f: Filtro[]) {
  try {
    localStorage.setItem(CHAVE_FILTROS, JSON.stringify(f));
  } catch {
    // sem armazenamento (aba anônima): o filtro vale só nesta visita
  }
}

type Lead = CardKanban & { etapa: string; prioridade: string; origem: string; retorno: string; proxima: string };

function leadsDe(q: Quadro): Lead[] {
  return q.colunas.flatMap((c) => c.cards.map((k) => ({
    ...k,
    etapa: c.nome,
    prioridade: k.campos["Prioridade"] || (k.tags.some((t) => t.nome === "Lead Quente") ? "Alta" : "Média"),
    origem: k.campos["Origem"] || "WhatsApp",
    retorno: k.campos["Retorno"] || "",
    proxima: k.campos["Próxima ação"] || "",
  })));
}

const COR_PRIORIDADE: Record<string, string> = {
  Urgente: "bg-red-100 text-red-800",
  Alta: "bg-orange-100 text-orange-800",
  Média: "bg-sky text-brand",
  Baixa: "bg-gray-100 text-gray-700",
};

function Rotulo({ texto, obrigatorio, children }: { texto: string; obrigatorio?: boolean; children: React.ReactNode }) {
  return (
    <label className="grid gap-1.5 text-xs font-semibold text-gray-600">
      <span>{texto}{obrigatorio && <span className="text-red-600"> *</span>}</span>
      {children}
    </label>
  );
}

/** Formulário "Novo lead": dados principais, contato e localização, oportunidade. Vira um card do funil com os campos extras. */
function NovoLead({ quadro, equipe, voltar, pronto }: { quadro: Quadro; equipe: string[]; voltar: () => void; pronto: () => void }) {
  const [f, setF] = useState({
    nome: "", contato: "", etapa: String(quadro.colunas[0]?.id ?? ""), prioridade: "Média", responsavel: "", origem: "Cadastro manual",
    whatsapp: "", email: "", instagram: "", cidade: "", uf: "", bairro: "", valor: "", chance: "", proxima: "", retorno: "", obs: "",
  });
  const [erro, setErro] = useState("");
  const [salvando, setSalvando] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });

  async function criar(e: React.FormEvent) {
    e.preventDefault();
    if (salvando) return;
    setErro("");
    setSalvando(true);
    try {
      const valor = f.valor.trim() ? Number(f.valor.replace(/\./g, "").replace(",", ".")) : undefined;
      const card = await api.novoCard({ nome: f.nome.trim(), whatsapp: f.whatsapp.replace(/\D/g, ""), colunaId: Number(f.etapa), valor });
      const campos: Record<string, string> = {
        Prioridade: f.prioridade, Origem: f.origem, "Nome do contato": f.contato, "E-mail": f.email, Instagram: f.instagram,
        Cidade: f.cidade, UF: f.uf.toUpperCase(), Bairro: f.bairro, "Chance de fechamento (%)": f.chance, "Próxima ação": f.proxima,
        Retorno: f.retorno, Observações: f.obs,
      };
      await api.gravarCampos(card.id, Object.fromEntries(Object.entries(campos).filter(([, v]) => v.trim())));
      if (f.responsavel) await api.atribuirCard(card.id, f.responsavel);
      pronto();
    } catch (x) {
      setErro(msgErro(x));
    } finally {
      setSalvando(false);
    }
  }

  return (
    <form onSubmit={criar} className="grid gap-4">
      <nav className="text-sm text-gray-500"><button type="button" className="font-semibold text-brand" onClick={voltar}>Leads</button> › Novo lead</nav>
      <div className="card flex flex-wrap items-center justify-between gap-3 p-5">
        <h1 className="text-2xl font-semibold">Novo lead</h1>
        <div className="flex gap-2">
          <button type="button" className="btn btn-line" onClick={voltar}>Cancelar</button>
          <button className="btn btn-blue" disabled={salvando}>{salvando ? "Criando…" : "Criar lead"}</button>
        </div>
        <p className="w-full text-right text-xs text-gray-500">* Campos obrigatórios</p>
      </div>
      <Aviso texto={erro} />
      <section className="card grid gap-4 p-5">
        <div>
          <h2 className="font-semibold">Dados principais</h2>
          <p className="text-xs text-gray-500">Preencha os dados essenciais e complemente a qualificação quando necessário.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <Rotulo texto="Nome do cliente" obrigatorio><input className={inputCls} value={f.nome} onChange={set("nome")} placeholder="Pessoa ou empresa" required maxLength={120} /></Rotulo>
          <Rotulo texto="Nome do contato"><input className={inputCls} value={f.contato} onChange={set("contato")} placeholder="Com quem falar (opcional)" /></Rotulo>
          <Rotulo texto="Etapa do funil" obrigatorio>
            <select className={inputCls} value={f.etapa} onChange={set("etapa")}>{quadro.colunas.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select>
          </Rotulo>
          <Rotulo texto="Prioridade"><select className={inputCls} value={f.prioridade} onChange={set("prioridade")}>{PRIORIDADES.map((p) => <option key={p}>{p}</option>)}</select></Rotulo>
          <Rotulo texto="Responsável">
            <select className={inputCls} value={f.responsavel} onChange={set("responsavel")}>
              <option value="">Não atribuído</option>
              {equipe.map((n) => <option key={n}>{n}</option>)}
            </select>
          </Rotulo>
          <Rotulo texto="Origem"><select className={inputCls} value={f.origem} onChange={set("origem")}>{ORIGENS.map((o) => <option key={o}>{o}</option>)}</select></Rotulo>
        </div>
      </section>
      <section className="card grid gap-4 p-5">
        <h2 className="font-semibold">Contato e localização</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <Rotulo texto="WhatsApp" obrigatorio><input className={inputCls} inputMode="tel" value={f.whatsapp} onChange={set("whatsapp")} placeholder="(89) 99999-9999" required /></Rotulo>
          <Rotulo texto="E-mail"><input className={inputCls} type="email" value={f.email} onChange={set("email")} /></Rotulo>
          <Rotulo texto="Instagram"><input className={inputCls} value={f.instagram} onChange={set("instagram")} placeholder="@perfil" /></Rotulo>
          <Rotulo texto="Cidade"><input className={inputCls} value={f.cidade} onChange={set("cidade")} /></Rotulo>
          <Rotulo texto="UF"><input className={inputCls} value={f.uf} onChange={set("uf")} maxLength={2} /></Rotulo>
          <Rotulo texto="Bairro"><input className={inputCls} value={f.bairro} onChange={set("bairro")} /></Rotulo>
        </div>
      </section>
      <section className="card grid gap-4 p-5">
        <div>
          <h2 className="font-semibold">Oportunidade</h2>
          <p className="text-xs text-gray-500">Valor e próxima ação ajudam a priorizar o funil; podem ser ajustados depois.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-4">
          <Rotulo texto="Valor estimado (R$)"><input className={inputCls} inputMode="decimal" value={f.valor} onChange={set("valor")} /></Rotulo>
          <Rotulo texto="Chance de fechamento (%)"><input className={inputCls} inputMode="numeric" value={f.chance} onChange={set("chance")} maxLength={3} /></Rotulo>
          <Rotulo texto="Próxima ação"><input className={inputCls} value={f.proxima} onChange={set("proxima")} placeholder="Ex.: ligar com o orçamento" /></Rotulo>
          <Rotulo texto="Retorno"><input className={inputCls} type="date" value={f.retorno} onChange={set("retorno")} /></Rotulo>
        </div>
        <Rotulo texto="Observações"><textarea className={`${inputCls} min-h-24 py-3`} value={f.obs} onChange={set("obs")} maxLength={1000} /></Rotulo>
      </section>
      <div className="sticky bottom-0 z-20 flex justify-end gap-2 rounded-t-2xl border-t border-line bg-white/95 p-3 backdrop-blur">
        <button type="button" className="btn btn-line" onClick={voltar}>Cancelar</button>
        <button className="btn btn-blue" disabled={salvando}>{salvando ? "Criando…" : "Criar lead"}</button>
      </div>
    </form>
  );
}

/** Leads: os contatos do funil, com qualificação (prioridade, origem, retorno), filtros, lista e cadastro. */
export function Leads() {
  const carregar = useCallback(() => api.quadro(), []);
  const { dados: quadro, erro, recarregar } = useCarregar(carregar);
  const [tags, setTags] = useState<TagKanban[]>([]);
  const [equipe, setEquipe] = useState<string[]>([]);
  const [novo, setNovo] = useState(false);
  const [aberto, setAberto] = useState<number | null>(null);
  const [busca, setBusca] = useState("");
  const [etapa, setEtapa] = useState("");
  const [prioridade, setPrioridade] = useState("");
  const [origem, setOrigem] = useState("");
  const [responsavel, setResponsavel] = useState("");
  const [etiqueta, setEtiqueta] = useState("");
  const [salvos, setSalvos] = useState<Filtro[]>([]);
  const [atalho, setAtalho] = useState<"" | "prioritarios" | "semResp" | "atrasados">("");
  const [ordem, setOrdem] = useState<"recentes" | "valor" | "nome">("recentes");
  const [pagina, setPagina] = useState(1);

  useEffect(() => {
    api.tagsKanban().then(setTags).catch(() => undefined);
    setSalvos(lerFiltros());
    api.equipe().then((u) => setEquipe(u.filter((x) => x.ativo).map((x) => x.nome))).catch(() => undefined);
  }, []);
  useEffect(() => setPagina(1), [busca, etapa, prioridade, origem, responsavel, etiqueta, atalho, ordem]);

  if (!quadro) return <Carregando erro={erro} />;
  if (novo) return <NovoLead quadro={quadro} equipe={equipe} voltar={() => setNovo(false)} pronto={() => { setNovo(false); recarregar(); }} />;

  const todos = leadsDe(quadro);
  const atrasado = (l: Lead) => !!l.retorno && l.retorno < hoje();
  const prioritario = (l: Lead) => l.prioridade === "Urgente" || l.prioridade === "Alta";
  const termo = busca.trim().toLowerCase();
  const dig = busca.replace(/\D/g, "");
  const filtrados = todos
    .filter((l) => !termo || l.nome.toLowerCase().includes(termo) || (dig.length >= 3 && l.whatsapp.includes(dig)))
    .filter((l) => !etapa || l.etapa === etapa)
    .filter((l) => !prioridade || l.prioridade === prioridade)
    .filter((l) => !origem || l.origem === origem)
    .filter((l) => !responsavel || (responsavel === "-" ? !l.responsavel : l.responsavel === responsavel))
    .filter((l) => !etiqueta || l.tags.some((t) => t.nome === etiqueta))
    .filter((l) => (atalho === "prioritarios" ? prioritario(l) : atalho === "semResp" ? !l.responsavel : atalho === "atrasados" ? atrasado(l) : true))
    .sort((a, b) => (ordem === "valor" ? (b.valor ?? 0) - (a.valor ?? 0) : ordem === "nome" ? a.nome.localeCompare(b.nome) : b.atualizadoEm.localeCompare(a.atualizadoEm)));
  const paginas = Math.max(1, Math.ceil(filtrados.length / POR_PAGINA));
  const pag = filtrados.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA);
  const responsaveis = [...new Set([...equipe, ...todos.map((l) => l.responsavel).filter((r): r is string => !!r)])];
  const cardAberto = todos.find((l) => l.id === aberto) ?? null;

  const temFiltro = !!(busca || etapa || prioridade || origem || responsavel || etiqueta);
  function aplicar(f: Filtro) {
    setBusca(f.busca); setEtapa(f.etapa); setPrioridade(f.prioridade); setOrigem(f.origem); setResponsavel(f.responsavel); setEtiqueta(f.etiqueta);
  }
  function salvarFiltro() {
    const nome = window.prompt("Nome do filtro", "")?.trim();
    if (!nome) return;
    const novos = [...salvos.filter((f) => f.nome !== nome), { nome, busca, etapa, prioridade, origem, responsavel, etiqueta }];
    setSalvos(novos);
    gravarFiltros(novos);
  }
  function apagarFiltro(nome: string) {
    const novos = salvos.filter((f) => f.nome !== nome);
    setSalvos(novos);
    gravarFiltros(novos);
  }

  function exportar() {
    const linhas = [["Nome", "WhatsApp", "Etapa", "Prioridade", "Origem", "Responsável", "Retorno", "Valor"],
      ...filtrados.map((l) => [l.nome, l.whatsapp, l.etapa, l.prioridade, l.origem, l.responsavel ?? "", l.retorno, l.valor == null ? "" : l.valor.toFixed(2).replace(".", ",")])];
    const csv = linhas.map((x) => x.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(";")).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([`﻿${csv}`], { type: "text/csv;charset=utf-8" }));
    a.download = `leads-${hoje()}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  const cartoes = [
    { id: "" as const, nome: "Leads no funil", n: todos.length, Icone: Users, cor: "bg-sky text-brand" },
    { id: "prioritarios" as const, nome: "Prioritários", n: todos.filter(prioritario).length, Icone: Flame, cor: "bg-orange-100 text-orange-700" },
    { id: "semResp" as const, nome: "Sem responsável", n: todos.filter((l) => !l.responsavel).length, Icone: UserX, cor: "bg-amber/30 text-[#5b3d00]" },
    { id: "atrasados" as const, nome: "Retornos atrasados", n: todos.filter(atrasado).length, Icone: AlarmClock, cor: "bg-red-100 text-red-700" },
  ];

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span aria-hidden className="grid size-11 place-items-center rounded-xl bg-sky text-brand"><Users size={20} /></span>
          <div>
            <h1 className="text-3xl font-semibold leading-tight">Leads</h1>
            <p className="text-sm text-gray-500">Acompanhe e qualifique os contatos interessados antes de virarem clientes.</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <ComoUsar aba="leads" acao={() => setNovo(true)} />
          <button className="btn btn-line" onClick={exportar}>⇩ Exportar</button>
          <button className="btn btn-blue" onClick={() => setNovo(true)}><UserPlus size={16} aria-hidden /> Novo lead</button>
        </div>
      </div>

      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {cartoes.map((c) => (
          <li key={c.nome}>
            <button aria-pressed={atalho === c.id} onClick={() => setAtalho(atalho === c.id ? "" : c.id)}
              className={`card flex w-full items-center gap-3 p-4 text-left ${atalho === c.id && c.id ? "!border-brand ring-1 ring-brand" : ""}`}>
              <span aria-hidden className={`grid size-9 place-items-center rounded-lg ${c.cor}`}><c.Icone size={16} /></span>
              <span className="grid"><span className="text-xs text-gray-500">{c.nome}</span><span className="text-xl font-bold tabular-nums">{c.n}</span></span>
            </button>
          </li>
        ))}
      </ul>

      <div className="card flex flex-wrap items-center gap-2 p-3">
        <input type="search" aria-label="Buscar leads" placeholder="Buscar leads por nome ou telefone" className="h-10 w-64 px-3 text-sm" value={busca} onChange={(e) => setBusca(e.target.value)} />
        <select aria-label="Etapa" className="h-10 text-sm" value={etapa} onChange={(e) => setEtapa(e.target.value)}>
          <option value="">Todas as etapas</option>{quadro.colunas.map((c) => <option key={c.id}>{c.nome}</option>)}
        </select>
        <select aria-label="Prioridade" className="h-10 text-sm" value={prioridade} onChange={(e) => setPrioridade(e.target.value)}>
          <option value="">Todas as prioridades</option>{PRIORIDADES.map((p) => <option key={p}>{p}</option>)}
        </select>
        <select aria-label="Origem" className="h-10 text-sm" value={origem} onChange={(e) => setOrigem(e.target.value)}>
          <option value="">Todas as origens</option>{ORIGENS.map((o) => <option key={o}>{o}</option>)}
        </select>
        <select aria-label="Responsável" className="h-10 text-sm" value={responsavel} onChange={(e) => setResponsavel(e.target.value)}>
          <option value="">Todos os responsáveis</option><option value="-">Sem responsável</option>{responsaveis.map((r) => <option key={r}>{r}</option>)}
        </select>
        <select aria-label="Etiqueta" className="h-10 text-sm" value={etiqueta} onChange={(e) => setEtiqueta(e.target.value)}>
          <option value="">Todas as etiquetas</option>{tags.map((t) => <option key={t.id}>{t.nome}</option>)}
        </select>
        {temFiltro && (
          <>
            <button className="btn btn-line !min-h-10" onClick={salvarFiltro}>Salvar filtro</button>
            <button className="text-sm font-semibold text-gray-500 hover:text-gray-800" onClick={() => aplicar({ nome: "", busca: "", etapa: "", prioridade: "", origem: "", responsavel: "", etiqueta: "" })}>Limpar</button>
          </>
        )}
        {salvos.length > 0 && (
          <div className="flex w-full flex-wrap items-center gap-1.5 text-sm">
            <span className="text-xs font-semibold text-gray-500">Filtros salvos:</span>
            {salvos.map((f) => (
              <span key={f.nome} className="inline-flex items-center gap-1 rounded-full bg-sky px-3 py-1 text-brand">
                <button className="font-semibold" onClick={() => aplicar(f)}>{f.nome}</button>
                <button aria-label={`Apagar filtro ${f.nome}`} className="text-brand/60 hover:text-red-700" onClick={() => apagarFiltro(f.nome)}>×</button>
              </span>
            ))}
          </div>
        )}
      </div>

      <section className="card grid gap-2 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">Lista de leads</h2>
          <div className="flex items-center gap-2 text-sm text-gray-500">
            {filtrados.length} lead{filtrados.length === 1 ? "" : "s"}
            <select aria-label="Ordenar leads" className="h-9 text-sm" value={ordem} onChange={(e) => setOrdem(e.target.value as typeof ordem)}>
              <option value="recentes">Mais recentes</option><option value="valor">Maior valor</option><option value="nome">Nome (A–Z)</option>
            </select>
          </div>
        </div>
        {filtrados.length === 0 ? (
          <div className="grid justify-items-center gap-2 py-10 text-center">
            <p className="font-semibold">Nenhum lead encontrado</p>
            <p className="text-sm text-gray-500">Cadastre o primeiro lead ou aguarde os contatos do WhatsApp.</p>
            <button className="btn btn-blue" onClick={() => setNovo(true)}>Novo lead</button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-sm">
              <thead className="text-left text-xs text-gray-500">
                <tr><th className="p-2 font-normal">Lead</th><th className="p-2 font-normal">Etapa</th><th className="p-2 font-normal">Prioridade</th><th className="p-2 font-normal">Origem</th><th className="p-2 font-normal">Responsável</th><th className="p-2 font-normal">Retorno</th><th className="p-2 text-right font-normal">Valor</th></tr>
              </thead>
              <tbody>
                {pag.map((l) => (
                  <tr key={l.id} className="cursor-pointer border-t border-line hover:bg-gray-50" onClick={() => setAberto(l.id)}>
                    <td className="p-2"><b>{l.nome}</b><br /><span className="text-xs text-gray-500">{formatarTelefone(l.whatsapp)} · {desde(l.atualizadoEm)}</span></td>
                    <td className="p-2">{l.etapa}</td>
                    <td className="p-2"><span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${COR_PRIORIDADE[l.prioridade] ?? ""}`}>{l.prioridade}</span></td>
                    <td className="p-2 text-gray-600">{l.origem}</td>
                    <td className="p-2 text-gray-600">{l.responsavel ?? "—"}</td>
                    <td className={`p-2 ${atrasado(l) ? "font-semibold text-red-700" : "text-gray-600"}`}>{l.retorno ? new Date(`${l.retorno}T00:00:00`).toLocaleDateString("pt-BR") : "—"}</td>
                    <td className="p-2 text-right tabular-nums">{l.valor == null ? "—" : brl(l.valor)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="flex items-center justify-end gap-2 text-sm">
          <button className="btn btn-line !min-h-9" disabled={pagina <= 1} onClick={() => setPagina(pagina - 1)}>Anterior</button>
          <span className="tabular-nums text-gray-500">{pagina} / {paginas}</span>
          <button className="btn btn-line !min-h-9" disabled={pagina >= paginas} onClick={() => setPagina(pagina + 1)}>Próxima</button>
        </div>
      </section>
      {cardAberto && <Conversa key={cardAberto.id} card={cardAberto} quadro={quadro} tags={tags} detalhesAbertos fechar={() => setAberto(null)} mudou={recarregar} />}
    </div>
  );
}
