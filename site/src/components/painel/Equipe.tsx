"use client";

import { ShieldCheck, UserCheck, UserPlus, UserX, Users, Wrench, X } from "lucide-react";
import { useCallback, useState } from "react";
import { dados as api } from "@/lib/dados";
import type { Papel, Usuario } from "@/lib/tipos";
import { ComoUsar } from "./Ajuda";
import { Aviso, Carregando, inputCls, msgErro, useCarregar } from "./ui";

export const NOME_PAPEL: Record<Papel, string> = { DONO: "Dono", TECNICO: "Técnico", ATENDENTE: "Atendente / balcão" };
const PAPEIS = Object.keys(NOME_PAPEL) as Papel[];
const ACESSO: Record<Papel, string> = {
  DONO: "Tudo, inclusive Financeiro, Configurações, Automações e Equipe.",
  ATENDENTE: "CRM, Leads, WhatsApp, Clientes, Produtos, Estoque, Pedidos de venda, Ordens, Tarefas e Disparos.",
  TECNICO: "Ordens de serviço, Clientes e Tarefas.",
};
const COR_PAPEL: Record<Papel, string> = { DONO: "bg-violet-50 text-violet-700", ATENDENTE: "bg-sky text-brand", TECNICO: "bg-amber/30 text-[#5b3d00]" };

type Form = { id?: number; nome: string; login: string; papel: Papel; ativo: boolean; senha: string; equipe: string; cargo: string };

/** Janela "Novo usuário / Editar usuário". O login não muda depois de criado; senha em branco mantém a atual. */
function Editor({ inicial, equipes, fechar, salvo }: { inicial: Form; equipes: string[]; fechar: () => void; salvo: () => void }) {
  const [f, setF] = useState(inicial);
  const [erro, setErro] = useState("");
  const [salvando, setSalvando] = useState(false);
  const novo = f.id == null;

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (salvando) return;
    setErro("");
    setSalvando(true);
    try {
      await api.salvarUsuario({ id: f.id, nome: f.nome.trim(), login: f.login.trim().toLowerCase(), papel: f.papel, ativo: f.ativo, senha: f.senha || undefined,
        equipe: f.equipe.trim(), cargo: f.cargo.trim() });
      salvo();
    } catch (x) {
      setErro(msgErro(x));
    } finally {
      setSalvando(false);
    }
  }

  const rot = "grid gap-1.5 text-xs font-semibold text-gray-600";
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/30 p-4" role="dialog" aria-modal aria-label={novo ? "Novo usuário" : "Editar usuário"}>
      <form onSubmit={salvar} className="card grid max-h-[90vh] w-full max-w-lg gap-4 overflow-y-auto p-5">
        <div className="flex items-start justify-between gap-2">
          <h2 className="text-lg font-semibold">{novo ? "Novo usuário" : "Editar usuário"}</h2>
          <button type="button" aria-label="Fechar" className="text-gray-400 hover:text-gray-700" onClick={fechar}><X size={18} /></button>
        </div>
        <label className={rot}><span>Nome <span className="text-red-600">*</span></span>
          <input className={inputCls} value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} required maxLength={120} autoFocus />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className={rot}><span>Login <span className="text-red-600">*</span></span>
            <input className={inputCls} value={f.login} onChange={(e) => setF({ ...f, login: e.target.value })} autoCapitalize="none" required disabled={!novo} pattern="[a-zA-Z0-9._\-]{3,30}" title="De 3 a 30 letras, números, ponto, hífen ou _" />
          </label>
          <label className={rot}><span>{novo ? "Senha" : "Nova senha"} {novo && <span className="text-red-600">*</span>}</span>
            <input className={inputCls} type="password" minLength={8} value={f.senha} onChange={(e) => setF({ ...f, senha: e.target.value })} autoComplete="new-password" required={novo} placeholder={novo ? "Mínimo 8 caracteres" : "Em branco mantém a atual"} />
          </label>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className={rot}>Equipe
            <input className={inputCls} list="equipes-loja" value={f.equipe} maxLength={60} onChange={(e) => setF({ ...f, equipe: e.target.value })} placeholder="Ex.: Balcão, Bancada" />
            <datalist id="equipes-loja">{equipes.map((e) => <option key={e} value={e} />)}</datalist>
          </label>
          <label className={rot}>Função
            <input className={inputCls} value={f.cargo} maxLength={60} onChange={(e) => setF({ ...f, cargo: e.target.value })} placeholder="Ex.: Técnico líder, Vendedora" />
          </label>
        </div>
        <p className="-mt-2 text-xs text-gray-500">Equipe e função organizam a lista e os relatórios. O que a pessoa pode ver no painel depende só do perfil abaixo.</p>
        <div className={rot}>
          <span>Perfil</span>
          <div className="grid gap-2" role="radiogroup" aria-label="Perfil">
            {PAPEIS.map((p) => (
              <button key={p} type="button" role="radio" aria-checked={f.papel === p} onClick={() => setF({ ...f, papel: p })}
                className={`grid gap-0.5 rounded-xl border p-3 text-left ${f.papel === p ? "border-brand bg-sky" : "border-line"}`}>
                <span className="text-sm font-semibold text-gray-900">{NOME_PAPEL[p]}</span>
                <span className="text-xs font-normal text-gray-500">{ACESSO[p]}</span>
              </button>
            ))}
          </div>
        </div>
        {!novo && <label className="flex items-center gap-3 text-sm"><input type="checkbox" className="h-5 w-5" checked={f.ativo} onChange={(e) => setF({ ...f, ativo: e.target.checked })} /> Acesso ativo</label>}
        {!novo && f.senha && <p className="text-xs text-gray-500">Trocar a senha desconecta essa pessoa de todos os aparelhos.</p>}
        <Aviso texto={erro} />
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-line" onClick={fechar}>Cancelar</button>
          <button className="btn btn-blue" disabled={salvando}>{salvando ? "Salvando…" : novo ? "Adicionar" : "Salvar"}</button>
        </div>
      </form>
    </div>
  );
}

/** Equipe: quem acessa o painel, com perfil (o que pode ver) e acesso ativo ou não. Só o dono. */
export function Equipe() {
  const carregar = useCallback(() => api.equipe(), []);
  const { dados, erro, recarregar } = useCarregar(carregar);
  const [editor, setEditor] = useState<Form | null>(null);
  const [busca, setBusca] = useState("");
  const [papel, setPapel] = useState<"" | Papel>("");
  const [equipe, setEquipe] = useState("");
  const [atalho, setAtalho] = useState<"" | "ativos" | "inativos" | "tecnicos">("");
  const [falha, setFalha] = useState("");
  if (!dados) return <Carregando erro={erro} />;

  const novo = () => setEditor({ nome: "", login: "", papel: "ATENDENTE", ativo: true, senha: "", equipe: "", cargo: "" });
  const equipes = [...new Set(dados.map((u) => u.equipe).filter((e): e is string => !!e))].sort();
  async function alternar(u: Usuario) {
    setFalha("");
    try {
      await api.salvarUsuario({ ...u, ativo: !u.ativo });
      recarregar();
    } catch (x) {
      setFalha(msgErro(x));
    }
  }

  const termo = busca.trim().toLowerCase();
  const lista = dados
    .filter((u) => !termo || u.nome.toLowerCase().includes(termo) || u.login.includes(termo))
    .filter((u) => !papel || u.papel === papel)
    .filter((u) => !equipe || (equipe === "-" ? !u.equipe : u.equipe === equipe))
    .filter((u) => (atalho === "ativos" ? u.ativo : atalho === "inativos" ? !u.ativo : atalho === "tecnicos" ? u.papel === "TECNICO" : true));
  const cartoes = [
    { id: "" as const, nome: "Usuários", n: dados.length, Icone: Users, cor: "bg-sky text-brand" },
    { id: "ativos" as const, nome: "Com acesso", n: dados.filter((u) => u.ativo).length, Icone: UserCheck, cor: "bg-emerald-50 text-emerald-700" },
    { id: "inativos" as const, nome: "Desativados", n: dados.filter((u) => !u.ativo).length, Icone: UserX, cor: "bg-gray-100 text-gray-600" },
    { id: "tecnicos" as const, nome: "Técnicos", n: dados.filter((u) => u.papel === "TECNICO").length, Icone: Wrench, cor: "bg-amber/30 text-[#5b3d00]" },
  ];

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span aria-hidden className="grid size-11 place-items-center rounded-xl bg-sky text-brand"><Users size={20} /></span>
          <div>
            <h1 className="text-3xl font-semibold leading-tight">Equipe</h1>
            <p className="text-sm text-gray-500">Quem acessa o painel e o que cada um pode ver. Cada pessoa tem o próprio login.</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <ComoUsar aba="equipe" acao={novo} />
          <button className="btn btn-blue" onClick={novo}><UserPlus size={16} aria-hidden /> Novo usuário</button>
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
        <input type="search" aria-label="Buscar usuários" placeholder="Buscar por nome ou login" className="h-10 w-64 px-3 text-sm" value={busca} onChange={(e) => setBusca(e.target.value)} />
        <select aria-label="Perfil" className="h-10 text-sm" value={papel} onChange={(e) => setPapel(e.target.value as typeof papel)}>
          <option value="">Todos os perfis</option>{PAPEIS.map((p) => <option key={p} value={p}>{NOME_PAPEL[p]}</option>)}
        </select>
        <select aria-label="Equipe" className="h-10 text-sm" value={equipe} onChange={(e) => setEquipe(e.target.value)}>
          <option value="">Todas as equipes</option><option value="-">Sem equipe</option>{equipes.map((e) => <option key={e}>{e}</option>)}
        </select>
      </div>
      <Aviso texto={falha} />

      <section className="card grid gap-3 p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-semibold">Membros</h2>
          <span className="text-sm text-gray-500">{lista.length} usuário{lista.length === 1 ? "" : "s"}</span>
        </div>
        {lista.length === 0 ? (
          <div className="grid justify-items-center gap-2 py-10 text-center">
            <p className="font-semibold">Ninguém por aqui</p>
            <p className="text-sm text-gray-500">Crie um login para cada pessoa da loja; ninguém precisa usar a senha do dono.</p>
            <button className="btn btn-blue" onClick={novo}><UserPlus size={16} aria-hidden /> Novo usuário</button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-sm">
              <thead className="text-left text-xs text-gray-500"><tr><th className="p-2 font-normal">Nome</th><th className="p-2 font-normal">Equipe e função</th><th className="p-2 font-normal">Perfil</th><th className="p-2 font-normal">Acesso</th><th className="p-2" /></tr></thead>
              <tbody>
                {lista.map((u) => (
                  <tr key={u.id} className={`cursor-pointer border-t border-line hover:bg-gray-50 ${u.ativo ? "" : "opacity-60"}`} onClick={() => setEditor({ id: u.id, nome: u.nome, login: u.login, papel: u.papel, ativo: u.ativo, senha: "", equipe: u.equipe ?? "", cargo: u.cargo ?? "" })}>
                    <td className="p-2">
                      <span className="flex items-center gap-2">
                        <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-gray-900 text-xs font-bold text-white">{u.nome.trim()[0]?.toUpperCase()}</span>
                        <span><b className="[overflow-wrap:anywhere]">{u.nome}</b><span className="block text-xs text-gray-500">@{u.login}</span></span>
                      </span>
                    </td>
                    <td className="p-2">{u.equipe ?? <span className="text-gray-400">—</span>}{u.cargo && <span className="block text-xs text-gray-500">{u.cargo}</span>}</td>
                    <td className="p-2"><span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${COR_PAPEL[u.papel]}`}>{NOME_PAPEL[u.papel]}</span></td>
                    <td className="p-2">{u.ativo ? <span className="text-emerald-700">Ativo</span> : <span className="text-gray-500">Desativado</span>}</td>
                    <td className="p-2 text-right" onClick={(e) => e.stopPropagation()}>
                      <button className="btn btn-line !min-h-8 !px-3 !text-xs" onClick={() => alternar(u)}>{u.ativo ? "Desativar" : "Reativar"}</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="card grid gap-2 p-4">
        <h2 className="flex items-center gap-2 font-semibold"><ShieldCheck size={16} className="text-brand" aria-hidden /> O que cada perfil vê</h2>
        <ul className="grid gap-1 text-sm">
          {PAPEIS.map((p) => <li key={p}><b>{NOME_PAPEL[p]}:</b> <span className="text-gray-600">{ACESSO[p]}</span></li>)}
        </ul>
        <p className="text-xs text-gray-500">O login do dono da loja (o principal) não aparece aqui e não pode ser desativado.</p>
      </section>
      {editor && <Editor key={editor.id ?? "novo"} inicial={editor} equipes={equipes} fechar={() => setEditor(null)} salvo={() => { setEditor(null); recarregar(); }} />}
    </div>
  );
}
