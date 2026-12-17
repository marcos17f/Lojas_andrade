"use client";

import { useCallback, useState } from "react";
import { dados as api } from "@/lib/dados";
import type { Papel, Usuario } from "@/lib/tipos";
import { Aviso, Campo, Carregando, Painel, Titulo, inputCls, msgErro, useCarregar } from "./ui";

export const NOME_PAPEL: Record<Papel, string> = { DONO: "Dono", TECNICO: "Técnico", ATENDENTE: "Atendente / balcão" };
const PAPEIS = Object.keys(NOME_PAPEL) as Papel[];

export function Equipe() {
  const carregar = useCallback(() => api.equipe(), []);
  const { dados, erro, recarregar } = useCarregar(carregar);
  const [nome, setNome] = useState("");
  const [login, setLogin] = useState("");
  const [senha, setSenha] = useState("");
  const [papel, setPapel] = useState<Papel>("TECNICO");
  const [msg, setMsg] = useState("");
  if (!dados) return <Carregando erro={erro} />;

  async function salvar(u: Omit<Usuario, "id"> & { id?: number; senha?: string }, limpar = false) {
    setMsg("");
    try {
      await api.salvarUsuario(u);
      if (limpar) {
        setNome("");
        setLogin("");
        setSenha("");
      }
      recarregar();
    } catch (x) {
      setMsg(msgErro(x));
    }
  }

  return (
    <div className="grid gap-4">
      <Titulo sub="Quem acessa o painel e o que pode ver">Usuários & Equipe</Titulo>
      <Painel titulo="Equipe">
        <Aviso texto={msg} />
        <ul className="grid gap-2">
          {dados.map((u) => (
            <li key={u.id} className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line p-3 ${u.ativo ? "" : "opacity-60"}`}>
              <span className="min-w-0">
                <span className="block font-bold [overflow-wrap:anywhere]">{u.nome}</span>
                <span className="text-sm text-ink/60">@{u.login}</span>
              </span>
              <span className="flex flex-wrap items-center gap-2">
                <select aria-label={`Perfil de ${u.nome}`} className={`${inputCls} !min-h-10 !w-auto`} value={u.papel} onChange={(e) => salvar({ ...u, papel: e.target.value as Papel })}>
                  {PAPEIS.map((p) => <option key={p} value={p}>{NOME_PAPEL[p]}</option>)}
                </select>
                <button className="btn btn-line !min-h-10 !px-4 !text-sm" onClick={() => salvar({ ...u, ativo: !u.ativo })}>{u.ativo ? "Desativar" : "Reativar"}</button>
              </span>
            </li>
          ))}
        </ul>
      </Painel>
      <Painel titulo="Novo usuário">
        <form onSubmit={(e) => { e.preventDefault(); salvar({ nome, login: login.trim().toLowerCase(), papel, ativo: true, senha }, true); }} className="grid gap-3 sm:grid-cols-2">
          <Campo rotulo="Nome"><input className={inputCls} value={nome} onChange={(e) => setNome(e.target.value)} required /></Campo>
          <Campo rotulo="Login"><input className={inputCls} value={login} onChange={(e) => setLogin(e.target.value)} autoCapitalize="none" required /></Campo>
          <Campo rotulo="Senha (mínimo 8 caracteres)">
            <input className={inputCls} type="password" minLength={8} value={senha} onChange={(e) => setSenha(e.target.value)} autoComplete="new-password" required />
          </Campo>
          <Campo rotulo="Perfil">
            <select className={inputCls} value={papel} onChange={(e) => setPapel(e.target.value as Papel)}>
              {PAPEIS.map((p) => <option key={p} value={p}>{NOME_PAPEL[p]}</option>)}
            </select>
          </Campo>
          <button className="btn btn-blue sm:col-span-2">Adicionar</button>
        </form>
      </Painel>
      <Painel titulo="O que cada perfil vê">
        <ul className="grid gap-1 text-sm">
          <li><b>Dono:</b> tudo, inclusive Financeiro, Configurações e Equipe.</li>
          <li><b>Atendente / balcão:</b> Ordens, Venda rápida, Clientes, Produtos, Lembretes e Campanhas.</li>
          <li><b>Técnico:</b> Ordens & Kanban, Clientes e Lembretes.</li>
        </ul>
      </Painel>
    </div>
  );
}
