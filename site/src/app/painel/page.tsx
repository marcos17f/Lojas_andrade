"use client";

import { Eye, EyeOff, Menu, MessageCircle, ShieldCheck, Wrench } from "lucide-react";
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

const DESTAQUES = [
  { Icone: MessageCircle, texto: "Conversas do WhatsApp atendidas pela IA e organizadas no funil." },
  { Icone: Wrench, texto: "Ordens de serviço com orçamento aprovado pelo cliente no celular." },
  { Icone: ShieldCheck, texto: "Garantia, estoque e financeiro no mesmo lugar." },
];

/** Tela de entrada do painel: apresentação da loja à esquerda e o cartão de acesso à direita. */
function Login({ entrou }: { entrou: () => void }) {
  const [usuario, setUsuario] = useState("");
  const [senha, setSenha] = useState("");
  const [verSenha, setVerSenha] = useState(false);
  const [esqueci, setEsqueci] = useState(false);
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
    <main className="petshop crm grid min-h-[100svh] lg:grid-cols-[1.15fr_1fr]">
      <section className="relative hidden overflow-hidden bg-gradient-to-br from-white via-[#f3f5ff] to-[#ece8ff] px-12 py-10 lg:flex lg:flex-col lg:justify-center">
        <div aria-hidden className="pointer-events-none absolute -right-32 -top-32 size-[420px] rounded-full bg-violet-300/30 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute -bottom-40 left-10 size-[380px] rounded-full bg-blue-300/25 blur-3xl" />
        <div className="relative grid max-w-[560px] gap-6">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt="Lojas Andrade" className="h-12 w-auto justify-self-start" />
          <span className="flex w-fit items-center gap-2 rounded-full border border-line bg-white/80 px-3 py-1 text-xs text-gray-600">
            <MessageCircle size={13} className="text-emerald-600" aria-hidden /> Painel da assistência técnica e da loja
          </span>
          <h1 className="text-[44px] font-bold leading-[1.08] tracking-tight text-ink">
            Sua loja organizada <span className="bg-gradient-to-r from-blue-600 to-violet-700 bg-clip-text text-transparent">do primeiro contato à entrega do aparelho.</span>
          </h1>
          <p className="max-w-[440px] text-base text-gray-600">Atendimento, funil, ordens de serviço, estoque e caixa no mesmo sistema.</p>
          <ul className="grid gap-2.5">
            {DESTAQUES.map(({ Icone, texto }) => (
              <li key={texto} className="flex items-center gap-3 rounded-xl border border-line bg-white/80 px-4 py-3 text-sm shadow-sm backdrop-blur">
                <Icone size={16} className="shrink-0 text-blue-600" aria-hidden /> {texto}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="grid place-items-center bg-[#f3f4f6] px-5 py-10">
        <div className="grid w-full max-w-[420px] gap-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt="Lojas Andrade" className="h-10 w-auto justify-self-center lg:hidden" />
          <form onSubmit={entrar} className="card grid gap-4 p-7">
            <span className="w-fit rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-[11px] font-bold tracking-[0.12em] text-blue-700">ACESSO AO PAINEL</span>
            <div>
              <h2 className="text-2xl font-semibold tracking-tight">Entrar na conta</h2>
              <p className="text-sm text-gray-500">Use o usuário e a senha da sua conta.</p>
            </div>
            {api.modoDemo && <p className="rounded-xl bg-blue-50 px-4 py-3 text-sm text-blue-900 ring-1 ring-blue-100">Modo demonstração: entre com qualquer usuário e senha. Nada fica salvo.</p>}
            <label className="grid gap-1.5 text-sm font-semibold">
              Usuário
              <input className={inputCls} value={usuario} onChange={(e) => setUsuario(e.target.value)} autoComplete="username" autoCapitalize="none" placeholder="seu usuário" required />
            </label>
            <div className="grid gap-1.5">
              <div className="flex items-center justify-between text-sm font-semibold">
                <label htmlFor="senha-painel">Senha</label>
                <button type="button" className="text-xs font-semibold text-blue-700 hover:underline" onClick={() => setEsqueci((v) => !v)}>Esqueci minha senha</button>
              </div>
              <div className="relative">
                <input id="senha-painel" className={`${inputCls} pr-12`} type={verSenha ? "text" : "password"} value={senha} onChange={(e) => setSenha(e.target.value)} autoComplete="current-password" placeholder="Digite sua senha" required />
                <button type="button" aria-label={verSenha ? "Esconder senha" : "Mostrar senha"} onClick={() => setVerSenha((v) => !v)}
                  className="absolute right-2 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-lg text-gray-500 hover:bg-gray-50">
                  {verSenha ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
              {esqueci && <p className="rounded-lg bg-amber/20 px-3 py-2 text-xs text-[#5b3d00]">Peça ao dono da loja para criar uma senha nova em <b>Equipe</b>.</p>}
            </div>
            <Aviso texto={erro} />
            <button className="min-h-12 rounded-[15px] bg-gradient-to-r from-blue-600 to-violet-700 text-sm font-semibold text-white shadow-[0_12px_28px_rgba(79,70,229,0.28)] hover:brightness-110 disabled:opacity-60" disabled={enviando}>
              {enviando ? "Entrando…" : "Entrar"}
            </button>
          </form>
          <p className="text-center text-xs text-gray-500">Precisa de ajuda? Fale com o dono da loja.</p>
          <p className="text-center text-xs text-gray-500">
            Desenvolvido por <b className="text-gray-700">MarcosLab</b> ·{" "}
            <a className="font-semibold text-blue-700 hover:underline" href="https://wa.me/5561999075453" target="_blank" rel="noreferrer">(61) 99907-5453</a>
          </p>
        </div>
      </section>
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
