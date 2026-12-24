"use client";

import { Building2, CalendarClock, CalendarX, Cake, CheckCircle2, FileSpreadsheet, Truck, UserPlus } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { dados as api } from "@/lib/dados";
import { formatarData, formatarTelefone } from "@/lib/datas";
import type { Aparelho, Cliente, ClienteEntrada, Garantia } from "@/lib/tipos";
import { ComoUsar } from "./Ajuda";
import { ImportarPlanilha, type Coluna } from "./ImportarPlanilha";

const COLUNAS_CLIENTE: Coluna[] = [
  { campo: "nome", rotulo: "Nome", nomes: ["nome", "cliente", "nome completo", "razao social"], obrigatoria: true },
  { campo: "whatsapp", rotulo: "WhatsApp", nomes: ["whatsapp", "telefone", "celular", "fone", "contato", "telefone celular"] },
  { campo: "email", rotulo: "E-mail", nomes: ["email", "e mail"] },
  { campo: "documento", rotulo: "CPF/CNPJ", nomes: ["cpf", "cnpj", "cpf cnpj", "documento"] },
  { campo: "cidade", rotulo: "Cidade", nomes: ["cidade", "municipio"] },
  { campo: "uf", rotulo: "UF", nomes: ["uf", "estado"] },
  { campo: "nascimento", rotulo: "Nascimento", nomes: ["nascimento", "data de nascimento", "aniversario", "data nascimento"] },
  { campo: "origem", rotulo: "Origem", nomes: ["origem", "como conheceu"] },
  { campo: "observacoes", rotulo: "Observações", nomes: ["observacoes", "observacao", "obs"] },
  { campo: "tipo", rotulo: "Tipo", nomes: ["tipo"] },
];
import { Aviso, ChipGarantia, Carregando, inputCls, msgErro, useCarregar } from "./ui";

const ORIGENS = ["WhatsApp", "Instagram", "Indicação", "Loja física", "Anúncio", "Site", "Cadastro manual"];
const POR_PAGINA = 20;
const ETAPAS = ["Dados principais", "Contato", "Endereço", "Comercial", "Aparelhos e garantias", "Observações"] as const;
const hoje = () => new Date().toISOString().slice(0, 10);
const em7 = () => new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10);

function vazio(tipo: "CLIENTE" | "FORNECEDOR"): ClienteEntrada {
  return { nome: "", whatsapp: "", consentimento: false, tipo, documento: "", email: "", nascimento: null, cep: "", endereco: "", numero: "", bairro: "", cidade: "", uf: "", origem: "Cadastro manual", proximoContato: null, liberado: false, observacoes: "" };
}

function Rotulo({ texto, obrigatorio, children, largo }: { texto: string; obrigatorio?: boolean; children: React.ReactNode; largo?: boolean }) {
  return (
    <label className={`grid gap-1.5 text-xs font-semibold text-gray-600 ${largo ? "sm:col-span-2" : ""}`}>
      <span>{texto}{obrigatorio && <span className="text-red-600"> *</span>}</span>
      {children}
    </label>
  );
}

/** Aparelhos e garantias do cliente (parte própria da assistência técnica). */
function AparelhosEGarantias({ clienteId }: { clienteId: number }) {
  const carregar = useCallback(async () => {
    const [aparelhos, garantias] = await Promise.all([api.aparelhos(clienteId), api.garantias()]);
    return { aparelhos, garantias: garantias.filter((g: Garantia) => g.clienteId === clienteId) };
  }, [clienteId]);
  const { dados, recarregar } = useCarregar(carregar);
  const [marca, setMarca] = useState("");
  const [modelo, setModelo] = useState("");
  const [erro, setErro] = useState("");

  async function novo() {
    setErro("");
    try {
      await api.criarAparelho(clienteId, { marca, modelo });
      setMarca("");
      setModelo("");
      recarregar();
    } catch (x) {
      setErro(msgErro(x));
    }
  }
  return (
    <div className="grid gap-3 text-sm">
      <ul className="grid gap-1">{dados?.aparelhos.length === 0 && <li className="text-gray-500">Nenhum aparelho cadastrado.</li>}
        {dados?.aparelhos.map((a: Aparelho) => <li key={a.id} className="rounded-lg bg-black/5 px-3 py-2">{a.marca} {a.modelo}</li>)}</ul>
      <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
        <input className={inputCls} placeholder="Marca" value={marca} onChange={(e) => setMarca(e.target.value)} aria-label="Marca" />
        <input className={inputCls} placeholder="Modelo" value={modelo} onChange={(e) => setModelo(e.target.value)} aria-label="Modelo" />
        <button type="button" className="btn btn-line" disabled={!marca.trim() || !modelo.trim()} onClick={novo}>+ Aparelho</button>
      </div>
      <Aviso texto={erro} />
      <p className="font-semibold">Garantias</p>
      {dados?.garantias.length === 0 && <p className="text-gray-500">Nenhuma garantia.</p>}
      <ul className="grid gap-1">
        {dados?.garantias.map((g: Garantia) => (
          <li key={g.id} className="flex flex-wrap items-center justify-between gap-2">
            <span>{g.descricao} · <span className="font-mono">{g.codigo}</span> · até {formatarData(g.fim)}</span>
            <ChipGarantia status={g.status} />
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Cadastro em etapas (dados principais, contato, endereço, comercial, aparelhos e garantias, observações). */
function Cadastro({ inicial, id, voltar, pronto }: { inicial: ClienteEntrada; id?: number; voltar: () => void; pronto: () => void }) {
  const [f, setF] = useState<ClienteEntrada>(inicial);
  const [etapa, setEtapa] = useState(0);
  const [erro, setErro] = useState("");
  const [salvando, setSalvando] = useState(false);
  const set = (k: keyof ClienteEntrada) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setF({ ...f, [k]: e.target.type === "checkbox" ? (e.target as HTMLInputElement).checked : e.target.value || (e.target.type === "date" ? null : "") });
  const fornecedor = f.tipo === "FORNECEDOR";
  const etapas = ETAPAS.filter((e) => e !== "Aparelhos e garantias" || id);

  async function salvar(e?: React.FormEvent) {
    e?.preventDefault();
    if (salvando) return;
    if (!f.nome.trim()) {
      setEtapa(0);
      return setErro("Informe o nome.");
    }
    setErro("");
    setSalvando(true);
    try {
      const corpo = { ...f, whatsapp: f.whatsapp?.trim() || null };
      if (id) await api.editarCliente(id, corpo);
      else await api.criarCliente(corpo);
      pronto();
    } catch (x) {
      setErro(msgErro(x));
    } finally {
      setSalvando(false);
    }
  }

  const nomeEtapa = etapas[etapa];
  return (
    <form onSubmit={salvar} className="grid gap-4">
      <nav className="text-sm text-gray-500"><button type="button" className="font-semibold text-brand" onClick={voltar}>Clientes</button> › {id ? f.nome : fornecedor ? "Cadastrar novo fornecedor" : "Cadastrar novo cliente"}</nav>
      <div className="grid gap-4 lg:grid-cols-[240px_1fr]">
        <aside className="card h-fit p-4" aria-label="Etapas do cadastro">
          <p className="text-sm font-semibold">Etapas do cadastro</p>
          <p className="mb-3 text-xs text-gray-500">Navegue entre as etapas do cadastro.</p>
          <ol className="grid gap-1">
            {etapas.map((nome, i) => (
              <li key={nome}>
                <button type="button" onClick={() => setEtapa(i)} aria-current={i === etapa ? "step" : undefined}
                  className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm ${i === etapa ? "bg-sky font-semibold text-brand" : "text-gray-600 hover:bg-gray-50"}`}>
                  <span className={`grid size-5 place-items-center rounded-full text-[11px] ${i < etapa ? "bg-brand text-white" : i === etapa ? "bg-brand text-white" : "bg-black/10"}`}>{i < etapa ? "✓" : i + 1}</span>
                  {nome}{i > 0 && <span className="text-[11px] text-gray-400">(opcional)</span>}
                </button>
              </li>
            ))}
          </ol>
          <button type="button" className="btn btn-line mt-3 w-full !min-h-9 !text-xs" onClick={() => setEtapa(etapas.length - 1)}>Ver o cadastro completo</button>
        </aside>
        <section className="card grid content-start gap-4 p-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h1 className="text-xl font-semibold">{id ? "Editar cadastro" : fornecedor ? "Cadastrar novo fornecedor" : "Cadastrar novo cliente"}</h1>
              <p className="text-sm font-semibold text-gray-600">{nomeEtapa}</p>
            </div>
            <span className="text-xs text-gray-500">* Campos obrigatórios</span>
          </div>
          <Aviso texto={erro} />
          {nomeEtapa === "Dados principais" && (
            <div className="grid gap-3 sm:grid-cols-2">
              <Rotulo texto={fornecedor ? "Nome ou razão social" : "Nome ou razão social"} obrigatorio><input className={inputCls} value={f.nome} onChange={set("nome")} maxLength={120} required /></Rotulo>
              <Rotulo texto="Tipo de cadastro">
                <select className={inputCls} value={f.tipo} onChange={set("tipo")}>
                  <option value="CLIENTE">Cliente</option><option value="FORNECEDOR">Fornecedor</option><option value="AMBOS">Cliente e fornecedor</option>
                </select>
              </Rotulo>
              <Rotulo texto="CPF ou CNPJ"><input className={inputCls} value={f.documento ?? ""} onChange={set("documento")} maxLength={20} /></Rotulo>
              <Rotulo texto="Data de nascimento"><input className={inputCls} type="date" value={f.nascimento ?? ""} onChange={set("nascimento")} /></Rotulo>
            </div>
          )}
          {nomeEtapa === "Contato" && (
            <div className="grid gap-3 sm:grid-cols-2">
              <Rotulo texto="WhatsApp (com DDD)"><input className={inputCls} type="tel" inputMode="tel" value={f.whatsapp ?? ""} onChange={set("whatsapp")} placeholder="(89) 99999-9999" /></Rotulo>
              <Rotulo texto="E-mail"><input className={inputCls} type="email" value={f.email ?? ""} onChange={set("email")} maxLength={120} /></Rotulo>
              <label className="flex items-start gap-3 text-sm sm:col-span-2">
                <input type="checkbox" checked={f.consentimento} onChange={set("consentimento")} className="mt-1 size-5" />
                Concordou em receber avisos (garantia, retirada, promoções) pelo WhatsApp (LGPD).
              </label>
            </div>
          )}
          {nomeEtapa === "Endereço" && (
            <div className="grid gap-3 sm:grid-cols-4">
              <Rotulo texto="CEP"><input className={inputCls} value={f.cep ?? ""} onChange={set("cep")} maxLength={9} inputMode="numeric" /></Rotulo>
              <Rotulo texto="Endereço" largo><input className={inputCls} value={f.endereco ?? ""} onChange={set("endereco")} maxLength={200} /></Rotulo>
              <Rotulo texto="Número"><input className={inputCls} value={f.numero ?? ""} onChange={set("numero")} maxLength={20} /></Rotulo>
              <Rotulo texto="Bairro"><input className={inputCls} value={f.bairro ?? ""} onChange={set("bairro")} maxLength={80} /></Rotulo>
              <Rotulo texto="Cidade" largo><input className={inputCls} value={f.cidade ?? ""} onChange={set("cidade")} maxLength={80} /></Rotulo>
              <Rotulo texto="UF"><input className={inputCls} value={f.uf ?? ""} onChange={set("uf")} maxLength={2} /></Rotulo>
            </div>
          )}
          {nomeEtapa === "Comercial" && (
            <div className="grid gap-3 sm:grid-cols-2">
              <Rotulo texto="Origem"><select className={inputCls} value={f.origem ?? ""} onChange={set("origem")}>{ORIGENS.map((o) => <option key={o}>{o}</option>)}</select></Rotulo>
              <Rotulo texto="Próximo contato"><input className={inputCls} type="date" value={f.proximoContato ?? ""} onChange={set("proximoContato")} /></Rotulo>
              <label className="flex items-start gap-3 text-sm sm:col-span-2">
                <input type="checkbox" checked={!!f.liberado} onChange={set("liberado")} className="mt-1 size-5" />
                Liberado (pagamento confirmado ou acordo fechado)
              </label>
            </div>
          )}
          {nomeEtapa === "Aparelhos e garantias" && id && <AparelhosEGarantias clienteId={id} />}
          {nomeEtapa === "Observações" && (
            <Rotulo texto="Observações"><textarea className={`${inputCls} min-h-32 py-3`} value={f.observacoes ?? ""} onChange={set("observacoes")} maxLength={1000} /></Rotulo>
          )}
          <div className="flex flex-wrap justify-between gap-2 border-t border-line pt-4">
            <button type="button" className="btn btn-line" onClick={voltar}>Cancelar</button>
            <div className="flex gap-2">
              {etapa > 0 && <button type="button" className="btn btn-line" onClick={() => setEtapa(etapa - 1)}>Voltar</button>}
              {etapa < etapas.length - 1 && <button type="button" className="btn btn-line" onClick={() => setEtapa(etapa + 1)}>Avançar</button>}
              <button className="btn btn-blue" disabled={salvando}>{salvando ? "Salvando…" : "Salvar"}</button>
            </div>
          </div>
        </section>
      </div>
    </form>
  );
}

/** Clientes e fornecedores numa lista só: cartões, filtros (inclusive aniversariantes do mês), lista paginada e cadastro em etapas. */
export function Clientes({ dono = false }: { dono?: boolean }) {
  const carregar = useCallback(() => api.clientes(""), []);
  const { dados, erro, recarregar } = useCarregar(carregar);
  const [editando, setEditando] = useState<{ id?: number; inicial: ClienteEntrada } | null>(null);
  const [busca, setBusca] = useState("");
  const [importando, setImportando] = useState(false);
  const [tipo, setTipo] = useState("");
  const [origem, setOrigem] = useState("");
  const [contato, setContato] = useState("");
  const [atalho, setAtalho] = useState<"" | "liberados" | "vencido" | "em7" | "aniversario">("");
  const [pagina, setPagina] = useState(1);
  useEffect(() => setPagina(1), [busca, tipo, origem, contato, atalho]);

  if (editando) return <Cadastro inicial={editando.inicial} id={editando.id} voltar={() => setEditando(null)} pronto={() => { setEditando(null); recarregar(); }} />;
  if (!dados) return <Carregando erro={erro} />;

  const mes = String(new Date().getMonth() + 1).padStart(2, "0");
  const aniversario = (c: Cliente) => !!c.nascimento && c.nascimento.slice(5, 7) === mes;
  const vencido = (c: Cliente) => !!c.proximoContato && c.proximoContato < hoje();
  const proximo7 = (c: Cliente) => !!c.proximoContato && c.proximoContato >= hoje() && c.proximoContato <= em7();
  const termo = busca.trim().toLowerCase();
  const dig = busca.replace(/\D/g, "");
  const filtrados = dados
    .filter((c) => !termo || c.nome.toLowerCase().includes(termo) || (dig.length >= 3 && (c.whatsapp ?? "").includes(dig)) || (c.documento ?? "").includes(termo))
    .filter((c) => !tipo || (c.tipo ?? "CLIENTE") === tipo)
    .filter((c) => !origem || c.origem === origem)
    .filter((c) => (contato === "vencido" ? vencido(c) : contato === "em7" ? proximo7(c) : contato === "sem" ? !c.proximoContato : true))
    .filter((c) => (atalho === "liberados" ? c.liberado : atalho === "vencido" ? vencido(c) : atalho === "em7" ? proximo7(c) : atalho === "aniversario" ? aniversario(c) : true))
    .sort((a, b) => (b.criadoEm ?? "").localeCompare(a.criadoEm ?? "") || b.id - a.id);
  const paginas = Math.max(1, Math.ceil(filtrados.length / POR_PAGINA));
  const pag = filtrados.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA);
  const abrir = (c: Cliente) => setEditando({ id: c.id, inicial: { ...vazio("CLIENTE"), ...c } });

  function exportar() {
    const linhas = [["Nome", "Tipo", "CPF/CNPJ", "WhatsApp", "E-mail", "Cidade", "UF", "Origem", "Próximo contato"],
      ...filtrados.map((c) => [c.nome, c.tipo ?? "CLIENTE", c.documento ?? "", c.whatsapp ?? "", c.email ?? "", c.cidade ?? "", c.uf ?? "", c.origem ?? "", c.proximoContato ?? ""])];
    const csv = linhas.map((x) => x.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(";")).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([`﻿${csv}`], { type: "text/csv;charset=utf-8" }));
    a.download = `clientes-${hoje()}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  const cartoes = [
    { id: "" as const, nome: "Clientes", n: dados.filter((c) => (c.tipo ?? "CLIENTE") !== "FORNECEDOR").length, Icone: Building2, cor: "bg-sky text-brand" },
    { id: "liberados" as const, nome: "Liberados", n: dados.filter((c) => c.liberado).length, Icone: CheckCircle2, cor: "bg-emerald-100 text-emerald-700" },
    { id: "vencido" as const, nome: "Contato vencido", n: dados.filter(vencido).length, Icone: CalendarX, cor: "bg-red-100 text-red-700" },
    { id: "em7" as const, nome: "Contato em 7 dias", n: dados.filter(proximo7).length, Icone: CalendarClock, cor: "bg-amber/30 text-[#5b3d00]" },
  ];

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span aria-hidden className="grid size-11 place-items-center rounded-xl bg-sky text-brand"><Building2 size={20} /></span>
          <div>
            <h1 className="text-3xl font-semibold leading-tight">Clientes e fornecedores</h1>
            <p className="text-sm text-gray-500">Clientes, fornecedores e relacionamento numa lista só.</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <ComoUsar aba="clientes" acao={() => setEditando({ inicial: vazio("CLIENTE") })} />
          <button className="btn btn-line" onClick={exportar}>⇩ Exportar</button>
          {dono && <button className="btn btn-line" onClick={() => setImportando(true)}><FileSpreadsheet size={16} aria-hidden /> Importar</button>}
          <button className="btn btn-line" onClick={() => setEditando({ inicial: vazio("FORNECEDOR") })}><Truck size={16} aria-hidden /> Novo fornecedor</button>
          <button className="btn btn-blue" onClick={() => setEditando({ inicial: vazio("CLIENTE") })}><UserPlus size={16} aria-hidden /> Novo cliente</button>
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
        <input type="search" aria-label="Buscar clientes e fornecedores" placeholder="Buscar por nome, telefone ou documento" className="h-10 w-64 px-3 text-sm" value={busca} onChange={(e) => setBusca(e.target.value)} />
        <select aria-label="Tipo" className="h-10 text-sm" value={tipo} onChange={(e) => setTipo(e.target.value)}>
          <option value="">Clientes e fornecedores ({dados.length})</option><option value="CLIENTE">Só clientes</option><option value="FORNECEDOR">Só fornecedores</option><option value="AMBOS">Cliente e fornecedor</option>
        </select>
        <select aria-label="Origem" className="h-10 text-sm" value={origem} onChange={(e) => setOrigem(e.target.value)}>
          <option value="">Todas as origens</option>{ORIGENS.map((o) => <option key={o}>{o}</option>)}
        </select>
        <select aria-label="Próximo contato" className="h-10 text-sm" value={contato} onChange={(e) => setContato(e.target.value)}>
          <option value="">Todos os próximos contatos</option><option value="vencido">Contato vencido</option><option value="em7">Nos próximos 7 dias</option><option value="sem">Sem próximo contato</option>
        </select>
        <button aria-pressed={atalho === "aniversario"} onClick={() => setAtalho(atalho === "aniversario" ? "" : "aniversario")}
          className={`btn btn-line !min-h-10 ${atalho === "aniversario" ? "!border-brand !text-brand" : ""}`}><Cake size={15} aria-hidden /> Aniversariantes do mês <b>{dados.filter(aniversario).length}</b></button>
      </div>

      <section className="card grid gap-2 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">Lista de clientes e fornecedores</h2>
          <span className="text-sm text-gray-500">{filtrados.length} cadastro{filtrados.length === 1 ? "" : "s"} · mais recentes primeiro</span>
        </div>
        {filtrados.length === 0 ? (
          <div className="grid justify-items-center gap-2 py-10 text-center">
            <p className="font-semibold">Nenhum cadastro encontrado</p>
            <p className="text-sm text-gray-500">Cadastre o primeiro cliente ou ajuste os filtros.</p>
            <button className="btn btn-blue" onClick={() => setEditando({ inicial: vazio("CLIENTE") })}>Novo cliente</button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead className="text-left text-xs text-gray-500">
                <tr><th className="p-2 font-normal">Nome</th><th className="p-2 font-normal">Tipo</th><th className="p-2 font-normal">WhatsApp</th><th className="p-2 font-normal">Cidade</th><th className="p-2 font-normal">Origem</th><th className="p-2 font-normal">Próximo contato</th></tr>
              </thead>
              <tbody>
                {pag.map((c) => (
                  <tr key={c.id} className="cursor-pointer border-t border-line hover:bg-gray-50" onClick={() => abrir(c)}>
                    <td className="p-2"><b>{c.nome}</b>{c.liberado && <span className="ml-2 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">liberado</span>}{aniversario(c) && <span className="ml-1" title="Aniversariante do mês">🎂</span>}<br /><span className="text-xs text-gray-500">{c.documento ?? c.email ?? ""}</span></td>
                    <td className="p-2 text-gray-600">{c.tipo === "FORNECEDOR" ? "Fornecedor" : c.tipo === "AMBOS" ? "Cliente e fornecedor" : "Cliente"}</td>
                    <td className="p-2 tabular-nums">{formatarTelefone(c.whatsapp)}</td>
                    <td className="p-2 text-gray-600">{[c.cidade, c.uf].filter(Boolean).join(" / ") || "—"}</td>
                    <td className="p-2 text-gray-600">{c.origem ?? "—"}</td>
                    <td className={`p-2 ${vencido(c) ? "font-semibold text-red-700" : "text-gray-600"}`}>{c.proximoContato ? formatarData(c.proximoContato) : "—"}</td>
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
      {importando && (
        <ImportarPlanilha titulo="Importar clientes" colunas={COLUNAS_CLIENTE} exemplo={"Nome;WhatsApp;Cidade;Nascimento;Origem\nMaria Souza;(89) 99999-0000;Bom Jesus;15/03/1990;Instagram"}
          enviar={api.importarClientes} fechar={() => setImportando(false)} concluido={recarregar} />
      )}
    </div>
  );
}
