"use client";

import { Bell, Globe, KeyRound, MonitorSmartphone, User } from "lucide-react";
import { useEffect, useState } from "react";
import { dados as api } from "@/lib/dados";
import { TIPOS_AVISO, avisosDesligados, gravarAvisosDesligados } from "@/lib/notificacoes";
import type { PerfilEntrada, SessaoAparelho, Usuario } from "@/lib/tipos";
import { Aviso, inputCls, msgErro } from "./ui";

const SECOES = [
  { id: "conta", nome: "Minha conta", sub: "Seus dados e a senha", Icone: User },
  { id: "notificacoes", nome: "Notificações", sub: "O que o sino avisa", Icone: Bell },
  { id: "idioma", nome: "Idioma e moeda", sub: "Como o painel mostra datas e valores", Icone: Globe },
] as const;
export type SecaoConta = (typeof SECOES)[number]["id"];

/** Nome, e-mail, telefone e cargo: cada um edita os seus; função e acessos continuam com o dono, em Equipe. */
function SeusDados({ eu, nomePapel, loja, onSalvo }: { eu: Usuario; nomePapel: string; loja: string; onSalvo?: (u: Usuario) => void }) {
  const [f, setF] = useState<PerfilEntrada>({ nome: eu.nome, email: eu.email ?? "", telefone: eu.telefone ?? "", cargo: eu.cargo ?? "" });
  const [erro, setErro] = useState("");
  const [ok, setOk] = useState("");
  const [salvando, setSalvando] = useState(false);
  const mudou = f.nome !== eu.nome || f.email !== (eu.email ?? "") || f.telefone !== (eu.telefone ?? "") || f.cargo !== (eu.cargo ?? "");

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (salvando) return;
    setErro("");
    setOk("");
    setSalvando(true);
    try {
      const u = await api.atualizarPerfil(f);
      onSalvo?.(u);
      setF({ nome: u.nome, email: u.email ?? "", telefone: u.telefone ?? "", cargo: u.cargo ?? "" });
      setOk("Dados salvos.");
    } catch (x) {
      setErro(msgErro(x));
    } finally {
      setSalvando(false);
    }
  }

  const rot = "grid gap-1.5 text-xs font-semibold text-gray-600";
  return (
    <form onSubmit={salvar} className="card grid gap-4 p-5">
      <h2 className="font-semibold">Seus dados</h2>
      <div className="flex items-center gap-3">
        <span aria-hidden className="grid size-12 place-items-center rounded-full bg-gray-900 text-lg font-bold text-white">{(f.nome.trim() || eu.nome).trim()[0]?.toUpperCase()}</span>
        <div><p className="font-semibold">{f.nome.trim() || eu.nome}</p><p className="text-sm text-gray-500">@{eu.login}</p></div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={rot}>Nome<input className={inputCls} value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} maxLength={120} required autoComplete="name" /></label>
        <label className={rot}>Cargo<input className={inputCls} value={f.cargo} onChange={(e) => setF({ ...f, cargo: e.target.value })} maxLength={60} placeholder="Ex.: Gerente, Técnico, Atendente" /></label>
        <label className={rot}>E-mail<input type="email" className={inputCls} value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} maxLength={120} autoComplete="email" /></label>
        <label className={rot}>Telefone / WhatsApp<input type="tel" className={inputCls} value={f.telefone} onChange={(e) => setF({ ...f, telefone: e.target.value })} maxLength={20} autoComplete="tel" placeholder="(89) 99999-0000" /></label>
      </div>
      <dl className="grid gap-3 text-sm sm:grid-cols-3">
        <div><dt className="text-xs text-gray-500">Função</dt><dd className="font-semibold">{nomePapel}</dd></div>
        <div><dt className="text-xs text-gray-500">Empresa</dt><dd className="font-semibold">{loja || "—"}</dd></div>
        <div><dt className="text-xs text-gray-500">O que você vê</dt><dd className="font-semibold">{eu.papel === "DONO" ? "Todo o painel" : "As telas do seu perfil"}</dd></div>
      </dl>
      <p className="text-xs text-gray-500">Login, função e acessos são alterados pelo dono da loja, em Equipe.</p>
      <Aviso texto={erro} />
      <Aviso tipo="ok" texto={ok} />
      <div className="flex justify-end"><button className="btn btn-blue" disabled={salvando || !mudou}>{salvando ? "Salvando…" : "Salvar dados"}</button></div>
    </form>
  );
}

/** Aparelhos conectados: onde a conta está aberta; dá para sair de um ou de todos os outros (celular perdido, computador emprestado). */
function Aparelhos() {
  const [lista, setLista] = useState<SessaoAparelho[] | null>(null);
  const [erro, setErro] = useState("");
  const [ok, setOk] = useState("");
  const carregar = () => api.sessoes().then(setLista).catch((x) => setErro(msgErro(x)));
  useEffect(() => {
    carregar();
  }, []);

  async function encerrar(id: string) {
    setErro("");
    setOk("");
    try {
      await api.encerrarSessao(id);
      carregar();
    } catch (x) {
      setErro(msgErro(x));
    }
  }

  async function sairDasOutras() {
    setErro("");
    setOk("");
    try {
      const r = await api.sairDasOutras();
      setOk(r.encerradas ? `${r.encerradas} aparelho(s) desconectado(s).` : "Nenhum outro aparelho conectado.");
      carregar();
    } catch (x) {
      setErro(msgErro(x));
    }
  }

  const outros = (lista ?? []).filter((s) => !s.atual).length;
  return (
    <section className="card grid gap-4 p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 font-semibold"><MonitorSmartphone size={16} className="text-brand" aria-hidden /> Aparelhos conectados</h2>
          <p className="text-xs text-gray-500">Onde a sua conta está aberta. Cada acesso vale por 7 dias.</p>
        </div>
        <button className="btn btn-line" onClick={sairDasOutras} disabled={!outros}>Sair de todos os outros</button>
      </div>
      {!lista ? <p className="text-sm text-gray-500">Carregando…</p> : (
        <ul className="grid gap-2">
          {lista.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line p-3 text-sm">
              <span>
                <b>{s.aparelho}</b>{s.atual && <span className="ml-2 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">este aparelho</span>}
                <span className="block text-xs text-gray-500">Entrou em {new Date(s.criadaEm).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}</span>
              </span>
              {!s.atual && <button className="btn btn-line !min-h-8 !px-3 !text-xs" onClick={() => encerrar(s.id)}>Desconectar</button>}
            </li>
          ))}
        </ul>
      )}
      <Aviso texto={erro} />
      <Aviso tipo="ok" texto={ok} />
    </section>
  );
}

function Senha() {
  const [atual, setAtual] = useState("");
  const [nova, setNova] = useState("");
  const [repetir, setRepetir] = useState("");
  const [erro, setErro] = useState("");
  const [ok, setOk] = useState("");
  const [salvando, setSalvando] = useState(false);

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (salvando) return;
    setErro("");
    setOk("");
    if (nova !== repetir) return setErro("A nova senha e a confirmação não são iguais.");
    setSalvando(true);
    try {
      await api.trocarSenha(atual, nova);
      setOk("Senha trocada. Use a nova no próximo acesso.");
      setAtual("");
      setNova("");
      setRepetir("");
    } catch (x) {
      setErro(msgErro(x));
    } finally {
      setSalvando(false);
    }
  }

  const rot = "grid gap-1.5 text-xs font-semibold text-gray-600";
  return (
    <form onSubmit={salvar} className="card grid gap-4 p-5">
      <div>
        <h2 className="flex items-center gap-2 font-semibold"><KeyRound size={16} className="text-brand" aria-hidden /> Trocar senha</h2>
        <p className="text-xs text-gray-500">Mínimo de 8 caracteres. Não use a mesma senha de outros sites.</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className={rot}>Senha atual<input type="password" className={inputCls} value={atual} onChange={(e) => setAtual(e.target.value)} autoComplete="current-password" required /></label>
        <label className={rot}>Nova senha<input type="password" className={inputCls} value={nova} onChange={(e) => setNova(e.target.value)} autoComplete="new-password" minLength={8} required /></label>
        <label className={rot}>Repita a nova senha<input type="password" className={inputCls} value={repetir} onChange={(e) => setRepetir(e.target.value)} autoComplete="new-password" minLength={8} required /></label>
      </div>
      <Aviso texto={erro} />
      <Aviso tipo="ok" texto={ok} />
      <div className="flex justify-end"><button className="btn btn-blue" disabled={salvando}>{salvando ? "Salvando…" : "Trocar senha"}</button></div>
    </form>
  );
}

function Notificacoes({ eu }: { eu: Usuario }) {
  const [desligados, setDesligados] = useState<string[]>([]);
  useEffect(() => {
    setDesligados(avisosDesligados());
  }, []);
  const tipos = TIPOS_AVISO.filter((t) => t.papeis.includes(eu.papel));
  function alternar(id: string) {
    const novo = desligados.includes(id) ? desligados.filter((x) => x !== id) : [...desligados, id];
    setDesligados(novo);
    gravarAvisosDesligados(novo);
  }
  return (
    <section className="card grid gap-3 p-5">
      <div>
        <h2 className="font-semibold">Notificações do sino</h2>
        <p className="text-xs text-gray-500">Escolha o que aparece no sino da barra do topo. Vale para você, neste navegador.</p>
      </div>
      <ul className="grid">
        {tipos.map((t) => (
          <li key={t.id} className="flex items-center justify-between gap-3 border-t border-line py-3 first:border-0">
            <span><span className="block text-sm font-semibold">{t.nome}</span><span className="text-xs text-gray-500">{t.texto}</span></span>
            <button role="switch" aria-checked={!desligados.includes(t.id)} aria-label={t.nome} onClick={() => alternar(t.id)}
              className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${desligados.includes(t.id) ? "bg-gray-300" : "bg-blue-600"}`}>
              <span className={`absolute top-0.5 size-5 rounded-full bg-white shadow transition-all ${desligados.includes(t.id) ? "left-0.5" : "left-[22px]"}`} />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Minha conta: dados de quem está logado, troca de senha, notificações do sino e idioma. Todos os perfis. */
export function MinhaConta({ eu, nomePapel, inicial = "conta", onAtualizar }: { eu: Usuario; nomePapel: string; inicial?: SecaoConta; onAtualizar?: (u: Usuario) => void }) {
  const [secao, setSecao] = useState<SecaoConta>(inicial);
  const [loja, setLoja] = useState("");
  useEffect(() => {
    setSecao(inicial);
  }, [inicial]);
  useEffect(() => {
    api.loja().then((l) => setLoja(l.nome)).catch(() => undefined);
  }, []);

  return (
    <div className="grid gap-4">
      <div className="flex items-start gap-3">
        <span aria-hidden className="grid size-11 place-items-center rounded-xl bg-sky text-brand"><User size={20} /></span>
        <div>
          <h1 className="text-3xl font-semibold leading-tight">Configurações da conta</h1>
          <p className="text-sm text-gray-500">Seus dados de acesso, notificações e idioma.</p>
        </div>
      </div>
      <div className="grid items-start gap-4 lg:grid-cols-[250px_1fr]">
        <nav aria-label="Seções da conta" className="card grid gap-1 p-2">
          {SECOES.map((s) => (
            <button key={s.id} onClick={() => setSecao(s.id)} aria-current={secao === s.id ? "page" : undefined}
              className={`flex items-center gap-3 rounded-xl p-2.5 text-left ${secao === s.id ? "bg-sky text-brand" : "hover:bg-gray-50"}`}>
              <s.Icone size={17} aria-hidden className="shrink-0" />
              <span className="grid"><span className="text-sm font-semibold">{s.nome}</span><span className="text-xs text-gray-500">{s.sub}</span></span>
            </button>
          ))}
        </nav>
        <div className="grid min-w-0 gap-4">
          {secao === "conta" && (
            <>
              <SeusDados eu={eu} nomePapel={nomePapel} loja={loja} onSalvo={onAtualizar} />
              <Senha />
              <Aparelhos />
            </>
          )}
          {secao === "notificacoes" && <Notificacoes eu={eu} />}
          {secao === "idioma" && (
            <section className="card grid gap-3 p-5">
              <h2 className="font-semibold">Idioma e moeda</h2>
              <dl className="grid gap-3 text-sm sm:grid-cols-3">
                <div><dt className="text-xs text-gray-500">Idioma do painel</dt><dd className="font-semibold">Português (Brasil)</dd></div>
                <div><dt className="text-xs text-gray-500">Moeda</dt><dd className="font-semibold">Real (R$)</dd></div>
                <div><dt className="text-xs text-gray-500">Fuso horário</dt><dd className="font-semibold">Horário de Brasília</dd></div>
              </dl>
              <p className="text-xs text-gray-500">A tela de login já tem português, inglês e espanhol. O painel por dentro está em português.</p>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
