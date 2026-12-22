"use client";

import { Menu } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { AgenteIA } from "@/components/painel/AgenteIA";
import { Kanban } from "@/components/painel/Kanban";
import { Barra } from "@/components/painel/Barra";
import { Topo, useTemaPainel } from "@/components/painel/Topo";
import { Cadastros } from "@/components/painel/Cadastros";
import { Chat } from "@/components/painel/Chat";
import { Leads } from "@/components/painel/Leads";
import { ConexaoWhatsapp } from "@/components/painel/ConexaoWhatsapp";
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
import type { ConfigItem, EstadoUi } from "@/lib/menu";
import type { Papel, Usuario } from "@/lib/tipos";

// Dono vê tudo; técnico fica na bancada; atendente cuida do balcão e do atendimento e não vê dinheiro nem equipe
const PERMITIDAS: Record<Papel, string[] | "todas"> = {
  DONO: "todas",
  TECNICO: ["ordens", "clientes", "lembretes"],
  ATENDENTE: ["ordens", "chat", "leads", "atendimentos", "venda", "clientes", "produtos", "lembretes", "campanhas"],
};
const ABA_INICIAL: Record<Papel, string> = { DONO: "inicio", ATENDENTE: "atendimentos", TECNICO: "ordens" };
const PERFIS_DEMO: { login: string; rotulo: string }[] = [
  { login: "dono", rotulo: "Dono" },
  { login: "carlos", rotulo: "Técnico" },
  { login: "ana", rotulo: "Balcão" },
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
    <main className="petshop crm grid min-h-[100svh] place-items-center px-5">
      <form onSubmit={entrar} className="card grid w-full max-w-[400px] gap-4 p-6">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.png" alt="Lojas Andrade" className="h-10 w-auto justify-self-start" />
        <h1 className="font-display text-xl">Área da loja</h1>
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

function lerEstado(json: string): EstadoUi {
  try {
    const e = JSON.parse(json);
    return e && typeof e === "object" && !Array.isArray(e) ? (e as EstadoUi) : {};
  } catch {
    return {};
  }
}

export default function PaginaPainel() {
  const [pronto, setPronto] = useState(false);
  const [logado, setLogado] = useState(false);
  const [escolhida, setAba] = useState<string | null>(null);
  const [eu, setEu] = useState<Usuario | null>(null);
  const tema = useTemaPainel();
  const [estado, setEstado] = useState<EstadoUi>({});
  const [config, setConfig] = useState<ConfigItem[]>([]);
  // celular: o menu vira gaveta por cima da tela
  const [gaveta, setGaveta] = useState(false);

  useEffect(() => {
    setLogado(api.logado());
    setPronto(true);
  }, []);

  // o perfil vem da API (/api/me); sem ele o menu não abre, para um técnico nunca ver itens de dono
  useEffect(() => {
    if (!logado) return setEu(null);
    let ativo = true;
    api
      .eu()
      .then((u) => {
        if (!ativo) return;
        setEu(u);
        api.estadoUi().then((j) => ativo && setEstado(lerEstado(j))).catch(() => undefined);
        api.menuConfig().then((cfg) => ativo && setConfig(cfg)).catch(() => undefined);
      })
      .catch(() => {
        if (!ativo) return;
        setLogado(false);
      });
    return () => {
      ativo = false;
    };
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

  const mudarEstado = useCallback((e: EstadoUi) => {
    setEstado(e);
    api.salvarEstadoUi(JSON.stringify(e)).catch(() => undefined);
  }, []);

  if (!pronto) return null;
  if (!logado) return <Login entrou={() => setLogado(true)} />;
  if (!eu) return null;

  const papel = eu.papel;
  const liberadas = PERMITIDAS[papel];
  const pode = (id: string) => liberadas === "todas" || liberadas.includes(id);
  // se o perfil trocou e a aba atual deixou de valer, volta para a inicial do perfil
  const aba = escolhida && pode(escolhida) ? escolhida : ABA_INICIAL[papel];
  const sair = () => {
    api.sair();
    setLogado(false);
    setAba(null);
  };

  return (
    <div className={`petshop crm flex min-h-[100svh] flex-col md:flex-row ${tema.escuro ? "escuro" : ""}`}>
      <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-line bg-white px-4 py-2.5 pt-[max(0.625rem,env(safe-area-inset-top))] md:hidden">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.png" alt="Lojas Andrade" className="h-8 w-auto" />
        <button onClick={() => setGaveta(true)} aria-label="Abrir menu" aria-expanded={gaveta} className="flex size-11 items-center justify-center rounded-lg text-gray-600 hover:bg-gray-50">
          <Menu size={22} />
        </button>
      </header>
      {gaveta && <div className="fixed inset-0 z-40 bg-black/40 md:hidden" onClick={() => setGaveta(false)} aria-hidden />}

      <Barra
        aba={aba}
        papel={papel}
        liberadas={liberadas}
        eu={eu}
        nomePapel={NOME_PAPEL[papel]}
        config={config}
        estado={estado}
        mudarEstado={mudarEstado}
        irPara={setAba}
        sair={sair}
        gaveta={gaveta}
        fecharGaveta={() => setGaveta(false)}
        demo={
          api.modoDemo
            ? {
                perfis: PERFIS_DEMO,
                trocar: (login) => {
                  api.trocarPerfil(login);
                  api.eu().then(setEu);
                },
              }
            : undefined
        }
      />

      <div className="flex min-w-0 flex-1 flex-col">
      <Topo eu={eu} nomePapel={NOME_PAPEL[papel]} liberadas={liberadas} irPara={setAba} sair={sair} escuro={tema.escuro} alternarTema={tema.alternar} />
      <main className="min-w-0 flex-1 p-4 pb-16 sm:p-6">
        {aba === "inicio" && <Inicio irPara={setAba} />}
        {aba === "venda" && <VendaRapida />}
        {aba === "ordens" && <Ordens />}
        {aba === "atendimentos" && <Kanban />}
        {aba === "chat" && <Chat />}
        {aba === "leads" && <Leads />}
        {aba === "whatsapp" && <ConexaoWhatsapp />}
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
    </div>
  );
}
