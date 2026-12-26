"use client";

import { Eye, EyeOff, Globe, Menu, MessageCircle, ShieldCheck, Wrench } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { AgenteIA } from "@/components/painel/AgenteIA";
import { Kanban } from "@/components/painel/Kanban";
import { Barra } from "@/components/painel/Barra";
import { Ajuda } from "@/components/painel/Ajuda";
import { MarcaMarcosLab } from "@/components/painel/MarcaMarcosLab";
import { Topo, useTemaPainel } from "@/components/painel/Topo";
import { Chat } from "@/components/painel/Chat";
import { Leads } from "@/components/painel/Leads";
import { ConexaoWhatsapp } from "@/components/painel/ConexaoWhatsapp";
import { Campanhas } from "@/components/painel/Campanhas";
import { Clientes } from "@/components/painel/Clientes";
import { Configuracoes } from "@/components/painel/Configuracoes";
import { Equipe, NOME_PAPEL } from "@/components/painel/Equipe";
import { Financeiro } from "@/components/painel/Financeiro";
import { Inicio } from "@/components/painel/Inicio";
import { Tarefas } from "@/components/painel/Tarefas";
import { Ordens } from "@/components/painel/Ordens";
import { Produtos } from "@/components/painel/Produtos";
import { Pedidos } from "@/components/painel/Pedidos";
import { Relatorios } from "@/components/painel/Relatorios";
import { Suporte } from "@/components/painel/Suporte";
import { Producao } from "@/components/painel/Producao";
import { Central } from "@/components/painel/Central";
import { PersonalizarMenu } from "@/components/painel/PersonalizarMenu";
import { Metas } from "@/components/painel/Metas";
import { MinhaConta, type SecaoConta } from "@/components/painel/MinhaConta";
import { Propostas } from "@/components/painel/Propostas";
import { Contratos } from "@/components/painel/Contratos";
import { Notas } from "@/components/painel/Notas";
import { ChatEquipe } from "@/components/painel/ChatEquipe";
import { Estoque } from "@/components/painel/Estoque";
import { Aviso, Campo, inputCls, msgErro } from "@/components/painel/ui";
import { dados as api } from "@/lib/dados";
import type { ConfigItem, EstadoUi } from "@/lib/menu";
import type { Papel, Usuario } from "@/lib/tipos";

// Dono vê tudo; técnico fica na bancada; atendente cuida do balcão e do atendimento e não vê dinheiro nem equipe
const PERMITIDAS: Record<Papel, string[] | "todas"> = {
  DONO: "todas",
  TECNICO: ["ordens", "producao", "clientes", "lembretes", "chatEquipe", "suporte"],
  ATENDENTE: ["ordens", "producao", "chat", "leads", "atendimentos", "venda", "clientes", "produtos", "estoque", "lembretes", "campanhas", "propostas", "contratos", "chatEquipe", "suporte"],
};
const ABA_INICIAL: Record<Papel, string> = { DONO: "inicio", ATENDENTE: "atendimentos", TECNICO: "ordens" };
const PERFIS_DEMO: { login: string; rotulo: string }[] = [
  { login: "dono", rotulo: "Dono" },
  { login: "carlos", rotulo: "Técnico" },
  { login: "ana", rotulo: "Balcão" },
];

type Idioma = "pt" | "en" | "es";
const IDIOMA_KEY = "painel-idioma";
const MARCOSLAB = "5561999075453";
const zap = (texto: string) => `https://wa.me/${MARCOSLAB}?text=${encodeURIComponent(texto)}`;

/** Textos da tela de entrada nos três idiomas (o resto do painel é em português). */
const TEXTOS: Record<Idioma, {
  selo: string; titulo1: string; titulo2: string; sub: string; destaques: string[]; acesso: string; entrar: string; entrarSub: string;
  usuario: string; usuarioPh: string; senha: string; senhaPh: string; esqueci: string; esqueciMsg: string; botao: string; entrando: string;
  mostrar: string; esconder: string; naoCliente: string; planos: string; ajuda: string; suporte: string; demo: string; desenvolvido: string;
  termos: string; privacidade: string; direitos: string;
}> = {
  pt: {
    selo: "CRM para assistências técnicas e lojas", titulo1: "Sua loja organizada", titulo2: "do primeiro contato à entrega do aparelho.",
    sub: "Atendimento, funil, ordens de serviço, estoque e caixa no mesmo sistema.",
    destaques: ["Conversas do WhatsApp atendidas pela IA e organizadas no funil.", "Ordens de serviço com orçamento aprovado pelo cliente no celular.", "Garantia, estoque e financeiro no mesmo lugar."],
    acesso: "ACESSO AO CRM", entrar: "Entrar na conta", entrarSub: "Use o usuário e a senha da sua conta.", usuario: "Usuário", usuarioPh: "seu usuário",
    senha: "Senha", senhaPh: "Digite sua senha", esqueci: "Esqueci minha senha", esqueciMsg: "Peça ao dono da loja para criar uma senha nova em Equipe.",
    botao: "Entrar", entrando: "Entrando… pode levar até 1 minuto", mostrar: "Mostrar senha", esconder: "Esconder senha", naoCliente: "Ainda não é cliente?", planos: "Conheça os planos",
    ajuda: "Precisa de ajuda?", suporte: "Falar com o suporte", demo: "Modo demonstração: entre com qualquer usuário e senha. Nada fica salvo.", desenvolvido: "Desenvolvido por",
    termos: "Termos de uso", privacidade: "Privacidade", direitos: "Todos os direitos reservados.",
  },
  en: {
    selo: "CRM for repair shops and stores", titulo1: "Your store organized", titulo2: "from the first contact to the device pickup.",
    sub: "Customer service, pipeline, service orders, stock and cash register in one system.",
    destaques: ["WhatsApp conversations answered by AI and organized in the pipeline.", "Service orders with quotes approved by the customer on their phone.", "Warranty, stock and finances in one place."],
    acesso: "CRM ACCESS", entrar: "Sign in", entrarSub: "Use your account username and password.", usuario: "Username", usuarioPh: "your username",
    senha: "Password", senhaPh: "Enter your password", esqueci: "Forgot my password", esqueciMsg: "Ask the store owner to set a new password in Team.",
    botao: "Sign in", entrando: "Signing in… may take up to 1 minute", mostrar: "Show password", esconder: "Hide password", naoCliente: "Not a customer yet?", planos: "See the plans",
    ajuda: "Need help?", suporte: "Talk to support", demo: "Demo mode: sign in with any username and password. Nothing is saved.", desenvolvido: "Developed by",
    termos: "Terms of use", privacidade: "Privacy", direitos: "All rights reserved.",
  },
  es: {
    selo: "CRM para asistencias técnicas y tiendas", titulo1: "Tu tienda organizada", titulo2: "del primer contacto a la entrega del equipo.",
    sub: "Atención, embudo, órdenes de servicio, stock y caja en el mismo sistema.",
    destaques: ["Conversaciones de WhatsApp atendidas por IA y organizadas en el embudo.", "Órdenes de servicio con presupuesto aprobado por el cliente en el móvil.", "Garantía, stock y finanzas en un solo lugar."],
    acesso: "ACCESO AL CRM", entrar: "Iniciar sesión", entrarSub: "Usa el usuario y la contraseña de tu cuenta.", usuario: "Usuario", usuarioPh: "tu usuario",
    senha: "Contraseña", senhaPh: "Escribe tu contraseña", esqueci: "Olvidé mi contraseña", esqueciMsg: "Pide al dueño de la tienda que cree una contraseña nueva en Equipo.",
    botao: "Entrar", entrando: "Entrando… puede tardar hasta 1 minuto", mostrar: "Mostrar contraseña", esconder: "Ocultar contraseña", naoCliente: "¿Aún no eres cliente?", planos: "Conoce los planes",
    ajuda: "¿Necesitas ayuda?", suporte: "Hablar con soporte", demo: "Modo demostración: entra con cualquier usuario y contraseña. Nada se guarda.", desenvolvido: "Desarrollado por",
    termos: "Términos de uso", privacidade: "Privacidad", direitos: "Todos los derechos reservados.",
  },
};
const ICONES_DESTAQUE = [MessageCircle, Wrench, ShieldCheck];

/** Tela de entrada do painel: apresentação da loja à esquerda e o cartão de acesso à direita. */
function Login({ entrou }: { entrou: () => void }) {
  const [usuario, setUsuario] = useState("");
  const [senha, setSenha] = useState("");
  const [verSenha, setVerSenha] = useState(false);
  const [esqueci, setEsqueci] = useState(false);
  const [idioma, setIdioma] = useState<Idioma>("pt");
  useEffect(() => {
    try {
      const v = localStorage.getItem(IDIOMA_KEY);
      if (v === "en" || v === "es" || v === "pt") setIdioma(v);
    } catch {
      // sem armazenamento: fica em português
    }
  }, []);
  function trocarIdioma(i: Idioma) {
    setIdioma(i);
    try {
      localStorage.setItem(IDIOMA_KEY, i);
    } catch {
      // vale só nesta visita
    }
  }
  // encerra a sessão anterior e, de quebra, acorda a API (dorme fora do horário do acordador) enquanto a pessoa digita
  useEffect(() => {
    if (!api.modoDemo) api.sair();
  }, []);
  const t = TEXTOS[idioma];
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
          <MarcaMarcosLab tamanho={46} />
          <span className="flex w-fit items-center gap-2 rounded-full border border-line bg-white/80 px-3 py-1 text-xs text-gray-600">
            <MessageCircle size={13} className="text-emerald-600" aria-hidden /> {t.selo}
          </span>
          <h1 className="text-[44px] font-bold leading-[1.08] tracking-tight text-ink">
            {t.titulo1} <span className="bg-gradient-to-r from-blue-600 to-violet-700 bg-clip-text text-transparent">{t.titulo2}</span>
          </h1>
          <p className="max-w-[440px] text-base text-gray-600">{t.sub}</p>
          <ul className="grid gap-2.5">
            {t.destaques.map((texto, i) => ({ Icone: ICONES_DESTAQUE[i], texto })).map(({ Icone, texto }) => (
              <li key={texto} className="flex items-center gap-3 rounded-xl border border-line bg-white/80 px-4 py-3 text-sm shadow-sm backdrop-blur">
                <Icone size={16} className="shrink-0 text-blue-600" aria-hidden /> {texto}
              </li>
            ))}
          </ul>
          <p className="text-xs text-gray-500">© {new Date().getFullYear()} MarcosLab. {t.direitos}</p>
        </div>
      </section>

      <section className="grid place-items-center bg-[#f3f4f6] px-5 py-10">
        <div className="grid w-full max-w-[420px] gap-4">
          <div className="justify-self-center lg:hidden"><MarcaMarcosLab tamanho={40} /></div>
          <form onSubmit={entrar} className="card grid gap-4 p-7">
            <span className="w-fit rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-[11px] font-bold tracking-[0.12em] text-blue-700">{t.acesso}</span>
            <div>
              <h2 className="text-2xl font-semibold tracking-tight">{t.entrar}</h2>
              <p className="text-sm text-gray-500">{t.entrarSub}</p>
            </div>
            {api.modoDemo && <p className="rounded-xl bg-blue-50 px-4 py-3 text-sm text-blue-900 ring-1 ring-blue-100">{t.demo}</p>}
            <label className="grid gap-1.5 text-sm font-semibold">
              {t.usuario}
              <input className={inputCls} value={usuario} onChange={(e) => setUsuario(e.target.value)} autoComplete="username" autoCapitalize="none" placeholder={t.usuarioPh} required />
            </label>
            <div className="grid gap-1.5">
              <div className="flex items-center justify-between text-sm font-semibold">
                <label htmlFor="senha-painel">{t.senha}</label>
                <button type="button" className="text-xs font-semibold text-blue-700 hover:underline" onClick={() => setEsqueci((v) => !v)}>{t.esqueci}</button>
              </div>
              <div className="relative">
                <input id="senha-painel" className={`${inputCls} pr-12`} type={verSenha ? "text" : "password"} value={senha} onChange={(e) => setSenha(e.target.value)} autoComplete="current-password" placeholder={t.senhaPh} required />
                <button type="button" aria-label={verSenha ? t.esconder : t.mostrar} onClick={() => setVerSenha((v) => !v)}
                  className="absolute right-2 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-lg text-gray-500 hover:bg-gray-50">
                  {verSenha ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
              {esqueci && <p className="rounded-lg bg-amber/20 px-3 py-2 text-xs text-[#5b3d00]">{t.esqueciMsg}</p>}
            </div>
            <Aviso texto={erro} />
            <button className="min-h-12 rounded-[15px] bg-gradient-to-r from-blue-600 to-violet-700 text-sm font-semibold text-white shadow-[0_12px_28px_rgba(79,70,229,0.28)] hover:brightness-110 disabled:opacity-60" disabled={enviando}>
              {enviando ? t.entrando : t.botao}
            </button>
          </form>
          <p className="text-center text-xs text-gray-500">
            {t.naoCliente}{" "}
            <a className="font-semibold text-blue-700 hover:underline" href={zap("Olá! Quero conhecer os planos do painel para a minha loja.")} target="_blank" rel="noreferrer">{t.planos}</a>
          </p>
          <p className="flex items-center justify-center gap-1 text-center text-xs text-gray-500">
            {t.ajuda}
            <a className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:underline" href={zap("Olá! Preciso de ajuda com o painel da loja.")} target="_blank" rel="noreferrer">
              <MessageCircle size={13} className="text-emerald-500" aria-hidden /> {t.suporte}
            </a>
          </p>
          <div role="group" aria-label="Idioma" className="flex items-center justify-center gap-1 text-gray-500">
            <Globe size={13} aria-hidden />
            {(["pt", "en", "es"] as const).map((i) => (
              <button key={i} type="button" aria-pressed={idioma === i} onClick={() => trocarIdioma(i)}
                className={`rounded-md px-1.5 py-0.5 text-[11px] font-semibold uppercase ${idioma === i ? "bg-black/[0.06] text-gray-900" : "hover:text-gray-900"}`}>
                {i}
              </button>
            ))}
          </div>
          <p className="flex justify-center gap-4 text-[11px] text-gray-500">
            <a className="hover:text-gray-800 hover:underline" href="/termos" target="_blank" rel="noreferrer">{t.termos}</a>
            <a className="hover:text-gray-800 hover:underline" href="/privacidade" target="_blank" rel="noreferrer">{t.privacidade}</a>
          </p>
          <p className="text-center text-xs text-gray-500">
            {t.desenvolvido} <b className="text-gray-700">MarcosLab</b> ·{" "}
            <a className="font-semibold text-blue-700 hover:underline" href="https://wa.me/5561999075453" target="_blank" rel="noreferrer">(61) 99907-5453</a>
          </p>
        </div>
      </section>
    </main>
  );
}

/** Sessão salva esperando o /api/me: com a API acordando, isso leva até 1 minuto. */
function Conectando() {
  return (
    <main className="petshop crm grid min-h-[100svh] place-items-center bg-[#f3f4f6] px-5">
      <div className="grid justify-items-center gap-4 text-center">
        <MarcaMarcosLab tamanho={40} />
        <span aria-hidden className="size-8 animate-spin rounded-full border-4 border-blue-200 border-t-blue-600" />
        <p className="max-w-[320px] text-sm text-gray-500" role="status">Conectando ao servidor… Na primeira vez do dia pode levar até 1 minuto.</p>
      </div>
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
  const [personalizando, setPersonalizando] = useState(false);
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
  if (!eu) return <Conectando />;

  const papel = eu.papel;
  const liberadas = PERMITIDAS[papel];
  // "conta" (Minha conta, notificações, idioma) vale para todos os perfis
  const pode = (id: string) => id.startsWith("conta") || liberadas === "todas" || liberadas.includes(id);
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
        {api.modoDemo ? <MarcaMarcosLab tamanho={32} /> : <img src="/logo.png" alt="Lojas Andrade" className="h-8 w-auto" />}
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
        personalizar={papel === "DONO" ? () => { setPersonalizando(true); setGaveta(false); } : undefined}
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
      <main className="min-w-0 flex-1 p-4 pb-32 sm:p-6 sm:pb-32">
        {aba === "inicio" && <Inicio irPara={setAba} />}
        {aba === "venda" && <Pedidos dono={papel === "DONO"} />}
        {aba === "ordens" && <Ordens />}
        {aba === "atendimentos" && <Kanban />}
        {aba === "chat" && <Chat eu={eu} />}
        {aba === "leads" && <Leads />}
        {aba === "whatsapp" && <ConexaoWhatsapp />}
        {aba === "agente" && <AgenteIA />}
        {aba === "cadastros" && <Configuracoes inicial="lojas" />}
        {aba === "clientes" && <Clientes dono={papel === "DONO"} />}
        {aba === "produtos" && <Produtos dono={papel === "DONO"} />}
        {aba === "estoque" && <Estoque irPara={setAba} />}
        {aba === "lembretes" && <Tarefas />}
        {aba === "campanhas" && <Campanhas />}
        {aba === "financeiro" && <Financeiro />}
        {aba === "equipe" && <Equipe />}
        {aba === "config" && <Configuracoes />}
        {aba === "relatorios" && <Relatorios />}
        {aba === "suporte" && <Suporte irPara={setAba} />}
        {aba === "producao" && <Producao />}
        {aba === "central" && <Central />}
        {aba === "metas" && <Metas />}
        {aba.startsWith("conta") && <MinhaConta eu={eu!} onAtualizar={setEu} nomePapel={NOME_PAPEL[papel]} inicial={(aba.split(":")[1] as SecaoConta | undefined) ?? "conta"} />}
        {personalizando && <PersonalizarMenu config={config} fechar={() => setPersonalizando(false)} salvo={setConfig} />}
        {aba === "propostas" && <Propostas />}
        {aba === "contratos" && <Contratos />}
        {aba === "notas" && <Notas />}
        {aba === "chatEquipe" && <ChatEquipe eu={eu?.login ?? ""} />}
      </main>
      <Ajuda aba={aba} />
      </div>
    </div>
  );
}
