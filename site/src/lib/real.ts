import type { Dados } from "./dados";
import { ErroApi, type MidiaLoja } from "./tipos";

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

const get = <T>(c: string) => req<T>("GET", c);
const post = <T>(c: string, b: unknown) => req<T>("POST", c, b);
const put = <T>(c: string, b: unknown) => req<T>("PUT", c, b);
const del = <T>(c: string) => req<T>("DELETE", c);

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
  eu: () => get("/api/me"),
  trocarPerfil: () => undefined, // só existe na demonstração
  equipe: () => get("/api/usuarios"),
  salvarUsuario: (u) => (u.id ? put(`/api/usuarios/${u.id}`, u) : post("/api/usuarios", u)),
  publicoCampanha: () => get("/api/campanhas/publico"),
  campanhas: () => get("/api/campanhas"),
  criarCampanha: (c) => post("/api/campanhas", c),
  funis: () => get("/api/funis"),
  quadro: (funilId) => get(funilId ? `/api/funis/${funilId}/quadro` : "/api/funis/padrao/quadro"),
  criarFunil: (nome) => post("/api/funis", { nome }),
  modeloAssistencia: () => post("/api/funis/modelo-assistencia", undefined),
  novoCard: (c) => post("/api/cards", c),
  moverCard: (id, colunaId, indice) => put(`/api/cards/${id}/mover`, { colunaId, indice }),
  atribuirCard: (id, responsavel) => put(`/api/cards/${id}/responsavel`, { responsavel }),
  async excluirCard(id) {
    await del(`/api/cards/${id}`);
  },
  async marcarLida(conversaId) {
    await put(`/api/conversas/${conversaId}/lida`, undefined);
  },
  async editarColuna(id, c) {
    await put(`/api/colunas/${id}`, c);
  },
  async excluirColuna(id) {
    await del(`/api/colunas/${id}`);
  },
  async moverColuna(id, indice) {
    await put(`/api/colunas/${id}/mover`, { indice });
  },
  escutarQuadro(aoMudar) {
    let parar = false;
    const ctrl = new AbortController();
    (async () => {
      while (!parar) {
        try {
          const t = token();
          const r = await fetch(BASE + "/api/stream", { headers: t ? { Authorization: `Basic ${t}`, Accept: "text/event-stream" } : {}, signal: ctrl.signal });
          if (!r.ok || !r.body) throw new Error("sem tempo real");
          const leitor = r.body.getReader();
          const dec = new TextDecoder();
          let buf = "";
          for (;;) {
            const { done, value } = await leitor.read();
            if (done) break;
            buf += dec.decode(value, { stream: true });
            for (let i = buf.indexOf("\n\n"); i >= 0; i = buf.indexOf("\n\n")) {
              const bloco = buf.slice(0, i);
              buf = buf.slice(i + 2);
              if (/event:\s*quadro/.test(bloco)) aoMudar();
            }
          }
        } catch {
          if (parar) return;
        }
        await new Promise((ok) => setTimeout(ok, 3000)); // caiu: tenta de novo
      }
    })();
    return () => {
      parar = true;
      ctrl.abort();
    };
  },
  editarCard: (id, d) => put(`/api/cards/${id}`, d),
  tagsKanban: () => get("/api/tags"),
  alternarTag: (cardId, tagId, aplicar) => (aplicar ? post(`/api/cards/${cardId}/tags/${tagId}`, undefined) : del(`/api/cards/${cardId}/tags/${tagId}`)),
  gravarCampos: (cardId, campos) => put(`/api/cards/${cardId}/campos`, campos),
  async novaColuna(c) {
    await post("/api/colunas", c);
  },
  conversa: (id) => get(`/api/conversas/${id}`),
  timeline: (id) => get(`/api/conversas/${id}/timeline`),
  async responder(id, texto) {
    await post(`/api/conversas/${id}/mensagens`, { texto });
  },
  aceitarConversa: (id) => put(`/api/conversas/${id}/aceitar`, undefined),
  retomarIa: (id) => put(`/api/conversas/${id}/retomar-ia`, undefined),
  rascunhos: (id) => get(`/api/conversas/${id}/rascunhos`),
  aprovarRascunhos: (id) => post(`/api/conversas/${id}/rascunhos/aprovar`, undefined),
  descartarRascunhos: (id) => post(`/api/conversas/${id}/rascunhos/descartar`, undefined),
  configAgente: () => get("/api/agente/config"),
  salvarConfigAgente: (c) => put("/api/agente/config", c),
  runsAgente: (id) => get(`/api/agente/runs?conversaId=${id}`),
  metricas: (dias) => get(`/api/agente/metricas?dias=${dias}`),
  unidades: () => get("/api/unidades"),
  salvarUnidade: (u) => (u.id ? put(`/api/unidades/${u.id}`, u) : post("/api/unidades", u)),
  regras: (id) => get(`/api/unidades/${id}/regras`),
  criarRegra: (id, r) => post(`/api/unidades/${id}/regras`, r),
  async removerRegra(id, regraId) {
    await del(`/api/unidades/${id}/regras/${regraId}`);
  },
  precos: () => get("/api/precos"),
  salvarPreco: (p) => (p.id ? put(`/api/precos/${p.id}`, p) : post("/api/precos", p)),
  artigos: () => get("/api/artigos"),
  salvarArtigo: (a) => (a.id ? put(`/api/artigos/${a.id}`, a) : post("/api/artigos", a)),
  async midiasLoja() {
    const todas = await Promise.all((["PROVA_SOCIAL", "FACHADA", "MAPA"] as const).map((f) => get<MidiaLoja[]>(`/api/midias?finalidade=${f}`)));
    return todas.flat();
  },
  criarMidia: (m) => post("/api/midias", m),
  async removerMidia(id) {
    await del(`/api/midias/${id}`);
  },
  modelosMeta: () => get("/api/agente/modelos"),
  aprovarModelo: (chave, nomeMeta) => put(`/api/agente/modelos/${chave}`, { nomeMeta }),
  async estadoUi() {
    return (await get<{ json: string }>("/api/ui/estado")).json;
  },
  async salvarEstadoUi(json) {
    await put("/api/ui/estado", { json });
  },
  menuConfig: () => get("/api/ui/menu"),
  estoque: () => get("/api/estoque"),
  definirEstoque: (e) => put("/api/estoque", e),
};
