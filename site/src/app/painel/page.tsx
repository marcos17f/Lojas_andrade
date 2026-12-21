"use client";

import { useEffect, useState } from "react";
import { AgenteIA } from "@/components/painel/AgenteIA";
import { Atendimentos } from "@/components/painel/Atendimentos";
import { Cadastros } from "@/components/painel/Cadastros";
import { Campanhas } from "@/components/painel/Campanhas";
import { Clientes } from "@/components/painel/Clientes";
import { Configuracoes } from "@/components/painel/Configuracoes";
import { Equipe, NOME_PAPEL } from "@/components/painel/Equipe";
import { Financeiro } from "@/components/painel/Financeiro";
import { Inicio } from "@/components/painel/Inicio";
import { Lembretes } from "@/components/painel/Lembretes";
import { Ordens } from "@/components/painel/Ordens";
import { Produtos } from "@/components/painel/Produtos";
import { VendaRapida } from "@/components/painel/VendaRapida";
import { Aviso, Campo, inputCls, msgErro } from "@/components/painel/ui";
import { dados as api } from "@/lib/dados";
import type { Papel, Usuario } from "@/lib/tipos";

const ABAS: { id: string; nome: string; icone: string }[] = [
  { id: "ordens", nome: "Ordens & Kanban", icone: "🔧" },
  { id: "atendimentos", nome: "Atendimentos", icone: "💬" },
  { id: "agente", nome: "Agente de IA", icone: "🤖" },
  { id: "cadastros", nome: "Cadastros do atendimento", icone: "🗂️" },
  { id: "inicio", nome: "Início", icone: "🏠" },
  { id: "venda", nome: "Venda rápida", icone: "🛒" },
  { id: "clientes", nome: "Clientes", icone: "👥" },
  { id: "produtos", nome: "Produtos", icone: "🎧" },
  { id: "lembretes", nome: "Lembretes", icone: "⏰" },
  { id: "campanhas", nome: "Campanhas & Promo", icone: "📢" },
  { id: "financeiro", nome: "Financeiro", icone: "💰" },
  { id: "equipe", nome: "Usuários & Equipe", icone: "🧑‍🔧" },
  { id: "config", nome: "Configurações", icone: "⚙️" },
];

// Dono vê tudo; técnico fica na bancada; atendente cuida do balcão e não vê dinheiro nem equipe
const PERMITIDAS: Record<Papel, string[] | "todas"> = {
  DONO: "todas",
  TECNICO: ["ordens", "clientes", "lembretes"],
  ATENDENTE: ["ordens", "atendimentos", "venda", "clientes", "produtos", "lembretes", "campanhas"],
};
const PERFIS_DEMO: { login: string; rotulo: string }[] = [
  { login: "dono", rotulo: "👑 Dono" },
  { login: "carlos", rotulo: "🔧 Técnico" },
  { login: "ana", rotulo: "🛒 Balcão" },
];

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
    <main className="petshop grid min-h-[100svh] place-items-center px-5">
      <form onSubmit={entrar} className="card grid w-full max-w-[400px] gap-4 p-6">
        <h1 className="font-display text-2xl font-extrabold">📱 Área da loja</h1>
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
  const [escolhida, setAba] = useState<string>("ordens");
  const [eu, setEu] = useState<Usuario | null>(null);
  const [recolhido, setRecolhido] = useState(false);
  // celular: o menu vira gaveta por cima da tela
  const [gaveta, setGaveta] = useState(false);

  useEffect(() => {
    setLogado(api.logado());
    try {
      setRecolhido(localStorage.getItem("lojas_menu_recolhido") === "true");
    } catch {}
    setPronto(true);
  }, []);

  // o perfil vem da API (/api/me); sem ele o menu não abre, para um técnico nunca ver abas de dono
  useEffect(() => {
    if (!logado) return setEu(null);
    api.eu().then(setEu).catch(() => {
      api.sair();
      setLogado(false);
    });
  }, [logado]);

  useEffect(() => {
    if (!gaveta) return;
    const fechar = (e: KeyboardEvent) => e.key === "Escape" && setGaveta(false);
    document.addEventListener("keydown", fechar);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", fechar);
      document.body.style.overflow = "";
    };
  }, [gaveta]);

  if (!pronto) return null;
  if (!logado) return <Login entrou={() => setLogado(true)} />;

  if (!eu) return null;
  const papel = eu.papel;
  const liberadas = PERMITIDAS[papel];
  const visiveis = ABAS.filter((a) => liberadas === "todas" || liberadas.includes(a.id));
  // se o perfil trocou e a aba atual deixou de valer, cai na primeira liberada
  const aba = visiveis.some((a) => a.id === escolhida) ? escolhida : visiveis[0].id;
  const mini = recolhido && !gaveta;
  function alternar() {
    if (gaveta) return setGaveta(false);
    setRecolhido((v) => {
      try {
        localStorage.setItem("lojas_menu_recolhido", String(!v));
      } catch {}
      return !v;
    });
  }
  const sair = () => {
    api.sair();
    setLogado(false);
  };
  const demo = api.modoDemo && <span className="rounded-full bg-amber px-2 py-0.5 text-[11px] font-bold text-ink">DEMO</span>;

  return (
    <div className="petshop flex min-h-[100svh] flex-col md:flex-row">
      <header className="sticky top-0 z-30 flex items-center justify-between gap-3 bg-brand-dark px-4 py-2.5 pt-[max(0.625rem,env(safe-area-inset-top))] text-white shadow-md md:hidden">
        <p className="font-display text-lg">📱 Lojas Andrade {demo}</p>
        <button onClick={() => setGaveta(true)} aria-label="Abrir menu" aria-expanded={gaveta} className="flex size-11 items-center justify-center rounded-xl bg-white/10 text-2xl">
          ☰
        </button>
      </header>
      {gaveta && <div className="fixed inset-0 z-40 bg-black/50 md:hidden" onClick={() => setGaveta(false)} aria-hidden />}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex h-[100dvh] w-[280px] max-w-[85vw] shrink-0 flex-col justify-between overflow-y-auto bg-brand-dark text-white shadow-md transition-all duration-200 md:sticky md:top-0 md:z-30 md:h-screen md:max-w-none md:translate-x-0 ${
          gaveta ? "translate-x-0" : "-translate-x-full"
        } ${mini ? "px-2.5 py-5 md:w-[72px]" : "px-5 py-6 md:w-64"}`}
      >
        <div className="flex flex-col gap-5">
          <div className={`flex items-center ${mini ? "justify-center" : "justify-between"}`}>
            {mini ? (
              <button onClick={alternar} title="Expandir menu" className="flex size-10 items-center justify-center rounded-xl bg-white/10 text-lg hover:bg-white/20">
                📱
              </button>
            ) : (
              <>
                <div>
                  <p className="font-display text-xl leading-tight">📱 Lojas Andrade</p>
                  <p className="text-xs text-white/70">Painel da loja {demo}</p>
                </div>
                <button onClick={alternar} title="Recolher menu" className="rounded-lg p-1 text-xs text-white/70 hover:bg-white/10 hover:text-white">
                  ◀
                </button>
              </>
            )}
          </div>

          <nav aria-label="Menu do painel" className="flex flex-col gap-1 text-[14px] font-semibold">
            {visiveis.map((a) => (
              <button
                key={a.id}
                onClick={() => {
                  setAba(a.id);
                  setGaveta(false);
                }}
                aria-current={aba === a.id ? "page" : undefined}
                title={mini ? a.nome : undefined}
                className={`flex min-h-11 items-center rounded-xl transition ${mini ? "justify-center" : "gap-2.5 px-3 text-left"} ${
                  aba === a.id ? "bg-sky font-bold text-ink shadow-xs" : "text-white/90 hover:bg-white/10"
                }`}
              >
                <span aria-hidden className="text-base">{a.icone}</span>
                {!mini && <span className="truncate">{a.nome}</span>}
              </button>
            ))}
          </nav>
        </div>

        <div className="mt-4 border-t border-white/10 pt-3">
          {mini ? (
            <button onClick={sair} title="Sair" className="mx-auto block p-1 text-lg">
              🚪
            </button>
          ) : (
            <div className="grid gap-2 rounded-2xl border border-white/10 bg-white/5 p-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="min-w-0">
                  <span className="block truncate font-bold">{eu?.nome ?? "Dono da loja"}</span>
                  <span className="text-white/70">{NOME_PAPEL[papel]}</span>
                </span>
                <button onClick={sair} className="font-bold underline">
                  Sair
                </button>
              </div>
              {api.modoDemo && (
                <div className="grid gap-1 border-t border-white/10 pt-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-white/60">Testar perfil</span>
                  <div className="grid grid-cols-3 gap-1">
                    {PERFIS_DEMO.map((p) => (
                      <button
                        key={p.login}
                        onClick={() => {
                          api.trocarPerfil(p.login);
                          api.eu().then(setEu);
                        }}
                        aria-pressed={eu?.login === p.login}
                        className={`rounded-lg px-1 py-1 text-[10px] font-bold ${eu?.login === p.login ? "bg-amber text-ink" : "bg-white/10 hover:bg-white/20"}`}
                      >
                        {p.rotulo}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </aside>

      <main className="min-w-0 flex-1 p-4 pb-16 sm:p-7">
        {aba === "inicio" && <Inicio irPara={setAba} />}
        {aba === "venda" && <VendaRapida />}
        {aba === "ordens" && <Ordens />}
        {aba === "atendimentos" && <Atendimentos />}
        {aba === "agente" && <AgenteIA />}
        {aba === "cadastros" && <Cadastros />}
        {aba === "clientes" && <Clientes />}
        {aba === "produtos" && <Produtos />}
        {aba === "lembretes" && <Lembretes />}
        {aba === "campanhas" && <Campanhas />}
        {aba === "financeiro" && <Financeiro />}
        {aba === "equipe" && <Equipe />}
        {aba === "config" && <Configuracoes />}
      </main>
    </div>
  );
}
