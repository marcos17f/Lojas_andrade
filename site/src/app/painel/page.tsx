"use client";

import { useEffect, useState } from "react";
import { Clientes } from "@/components/painel/Clientes";
import { Configuracoes } from "@/components/painel/Configuracoes";
import { Financeiro } from "@/components/painel/Financeiro";
import { Inicio } from "@/components/painel/Inicio";
import { Lembretes } from "@/components/painel/Lembretes";
import { Ordens } from "@/components/painel/Ordens";
import { Produtos } from "@/components/painel/Produtos";
import { VendaRapida } from "@/components/painel/VendaRapida";
import { Aviso, Campo, inputCls, msgErro } from "@/components/painel/ui";
import { dados as api } from "@/lib/dados";

const ABAS = [
  { id: "inicio", nome: "Início" },
  { id: "venda", nome: "Venda rápida" },
  { id: "ordens", nome: "Ordens" },
  { id: "clientes", nome: "Clientes" },
  { id: "produtos", nome: "Produtos" },
  { id: "lembretes", nome: "Lembretes" },
  { id: "financeiro", nome: "Financeiro" },
  { id: "config", nome: "Configurações" },
] as const;

function Login({ entrou }: { entrou: () => void }) {
  const [usuario, setUsuario] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function entrar(e: React.FormEvent) {
    e.preventDefault();
    setErro("");
    setEnviando(true);
    try {
      await api.entrar(usuario, senha);
      entrou();
    } catch (x) {
      setErro(msgErro(x));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <main className="grid min-h-[100svh] place-items-center px-5">
      <form onSubmit={entrar} className="card grid w-full max-w-[400px] gap-4 p-6">
        <h1 className="font-display text-2xl font-extrabold">Área da loja</h1>
        {api.modoDemo && <Aviso tipo="ok" texto="Modo demonstração: entre com qualquer usuário e senha. Nada fica salvo." />}
        <Campo rotulo="Usuário">
          <input className={inputCls} value={usuario} onChange={(e) => setUsuario(e.target.value)} autoComplete="username" autoCapitalize="none" required />
        </Campo>
        <Campo rotulo="Senha">
          <input className={inputCls} type="password" value={senha} onChange={(e) => setSenha(e.target.value)} autoComplete="current-password" required />
        </Campo>
        <Aviso texto={erro} />
        <button className="btn btn-blue" disabled={enviando}>
          {enviando ? "Entrando…" : "Entrar"}
        </button>
      </form>
    </main>
  );
}

export default function PaginaPainel() {
  const [pronto, setPronto] = useState(false);
  const [logado, setLogado] = useState(false);
  const [aba, setAba] = useState<string>("inicio");

  useEffect(() => {
    setLogado(api.logado());
    setPronto(true);
  }, []);

  if (!pronto) return null;
  if (!logado) return <Login entrou={() => setLogado(true)} />;

  return (
    <div className="min-h-[100svh] pb-16">
      <header className="sticky top-0 z-20 border-b border-line bg-white pt-[env(safe-area-inset-top)]">
        <div className="wrap flex items-center justify-between gap-3 py-3">
          <p className="font-display text-lg font-extrabold">
            Lojas Andrade {api.modoDemo && <span className="ml-2 rounded-full bg-amber px-2 py-0.5 align-middle text-[11px] font-bold">DEMO</span>}
          </p>
          <button
            className="btn btn-line !min-h-10 !px-4"
            onClick={() => {
              api.sair();
              setLogado(false);
            }}
          >
            Sair
          </button>
        </div>
        <nav aria-label="Seções do painel" className="wrap flex gap-1 overflow-x-auto pb-2">
          {ABAS.map((a) => (
            <button
              key={a.id}
              onClick={() => setAba(a.id)}
              aria-current={aba === a.id ? "page" : undefined}
              className={`min-h-11 shrink-0 rounded-full px-4 text-sm font-bold ${aba === a.id ? "bg-ink text-white" : "text-ink/70"}`}
            >
              {a.nome}
            </button>
          ))}
        </nav>
      </header>
      <main className="wrap mt-6">
        {aba === "inicio" && <Inicio irPara={setAba} />}
        {aba === "venda" && <VendaRapida />}
        {aba === "ordens" && <Ordens />}
        {aba === "clientes" && <Clientes />}
        {aba === "produtos" && <Produtos />}
        {aba === "lembretes" && <Lembretes />}
        {aba === "financeiro" && <Financeiro />}
        {aba === "config" && <Configuracoes />}
      </main>
    </div>
  );
}
