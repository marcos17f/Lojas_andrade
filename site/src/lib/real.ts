import type { Dados } from "./dados";
import { ErroApi } from "./tipos";

const BASE = process.env.NEXT_PUBLIC_API_URL ?? "";
const CHAVE = "la_auth";

function token(): string | null {
  try {
    return sessionStorage.getItem(CHAVE);
  } catch {
    return null;
  }
}

async function req<T>(metodo: string, caminho: string, corpo?: unknown, comLogin = true): Promise<T> {
  const t = comLogin ? token() : null;
  const r = await fetch(BASE + caminho, {
    method: metodo,
    headers: { "Content-Type": "application/json", ...(t ? { Authorization: `Basic ${t}` } : {}) },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  });
  const texto = await r.text();
  const json = texto ? JSON.parse(texto) : undefined;
  if (!r.ok) throw new ErroApi(r.status, json?.detail ?? (r.status === 401 ? "Entre de novo." : "Algo deu errado. Tente de novo."));
  return json as T;
}

// shortcut: equipe e campanhas só existem no modo demonstração; ligar na API quando ela tiver esses endpoints
const indisponivel = () => Promise.reject(new ErroApi(501, "Ainda não disponível na API."));
const get = <T>(c: string) => req<T>("GET", c);
const post = <T>(c: string, b: unknown) => req<T>("POST", c, b);
const put = <T>(c: string, b: unknown) => req<T>("PUT", c, b);

export const real: Dados = {
  modoDemo: false,
  async entrar(usuario, senha) {
    const t = btoa(unescape(encodeURIComponent(`${usuario}:${senha}`)));
    const r = await fetch(BASE + "/api/loja", { headers: { Authorization: `Basic ${t}` } });
    if (r.status === 429) throw new ErroApi(429, "Muitas tentativas. Aguarde alguns minutos.");
    if (!r.ok) throw new ErroApi(401, "Usuário ou senha incorretos.");
    sessionStorage.setItem(CHAVE, t);
  },
  sair() {
    sessionStorage.removeItem(CHAVE);
  },
  logado: () => token() !== null,
  lojaPublica: () => req("GET", "/api/publico/loja", undefined, false),
  loja: () => get("/api/loja"),
  salvarLoja: (l) => put("/api/loja", l),
  categorias: () => get("/api/categorias"),
  categoriasPublicas: () => req("GET", "/api/publico/categorias", undefined, false),
  salvarCategoria: (c) => (c.id ? put(`/api/categorias/${c.id}`, c) : post("/api/categorias", c)),
  clientes: (q) => get(`/api/clientes?q=${encodeURIComponent(q)}`),
  criarCliente: (c) => post("/api/clientes", c),
  aparelhos: (id) => get(`/api/clientes/${id}/aparelhos`),
  criarAparelho: (id, a) => post(`/api/clientes/${id}/aparelhos`, a),
  produtos: () => get("/api/produtos"),
  catalogo: () => req("GET", "/api/publico/catalogo", undefined, false),
  salvarProduto: (p) => (p.id ? put(`/api/produtos/${p.id}`, p) : post("/api/produtos", p)),
  vender: (v) => post("/api/vendas", v),
  ordens: () => get("/api/ordens"),
  abrirOrdem: (o) => post("/api/ordens", o),
  itemDeOrdem: (id, i) => post(`/api/ordens/${id}/itens`, i),
  statusDaOrdem: (id, status) => put(`/api/ordens/${id}/status`, { status }),
  garantias: () => get("/api/garantias"),
  lembretes: () => get("/api/lembretes"),
  async marcarEnviado(garantiaId) {
    await post("/api/lembretes/enviados", { garantiaId, canal: "SIMULADO" });
  },
  lancamentos: (mes) => get(`/api/financeiro/lancamentos?mes=${mes}`),
  resumo: (mes) => get(`/api/financeiro/resumo?mes=${mes}`),
  lancar: (l) => post("/api/financeiro/lancamentos", l),
  consultar: (codigo, ultimos4) => req("POST", "/api/publico/garantia", { codigo, ultimos4 }, false),
  eu: () => ({ id: 0, nome: "Dono", login: "dono", papel: "DONO", ativo: true }),
  trocarPerfil: () => undefined,
  equipe: indisponivel,
  salvarUsuario: indisponivel,
  publicoCampanha: indisponivel,
  campanhas: indisponivel,
  criarCampanha: indisponivel,
};
