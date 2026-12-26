import type { Dados } from "./dados";
import { reduzirFoto } from "./foto";
import { ErroApi, type FotoResumo, type MensagemEquipe, type MidiaLoja } from "./tipos";

// No navegador, todas as chamadas vão same-origin (/api/...) via proxy do Next.js para usar cookie HttpOnly (SameSite=Lax)
// sem jamais guardar usuário/senha em sessionStorage.
// Abrir o painel (aba nova) pede login; F5 na mesma aba continua logado (decisão do dono). A marca da aba fica em
// sessionStorage (some ao fechar a aba) e não guarda nada sensível. O logout da sessão anterior termina antes do novo login.
const MARCA_ABA = "painel-aba-logada";
let saida: Promise<unknown> = Promise.resolve();

function marcarAba(logada: boolean) {
  try {
    if (logada) sessionStorage.setItem(MARCA_ABA, "1");
    else sessionStorage.removeItem(MARCA_ABA);
  } catch {
    // sem armazenamento: F5 pede login de novo
  }
}

function abaLogada() {
  try {
    return sessionStorage.getItem(MARCA_ABA) === "1";
  } catch {
    return false;
  }
}

function lerJsonSeguro(texto: string): Record<string, unknown> | undefined {
  if (!texto) return undefined;
  try {
    return JSON.parse(texto) as Record<string, unknown>;
  } catch {
    return undefined;
  }
}

function mensagemErro(status: number, json?: Record<string, unknown>): string {
  const campos = json?.campos;
  if (campos && typeof campos === "object") {
    const primeira = Object.values(campos as Record<string, unknown>).find((v) => typeof v === "string" && v.trim() !== "");
    if (typeof primeira === "string") return primeira;
  }
  if (typeof json?.detail === "string" && json.detail.trim() !== "") return json.detail;
  if (status === 401) return "Entre de novo.";
  if (status === 429) return "Muitas tentativas. Aguarde alguns minutos.";
  if (status >= 500) return "Servidor indisponível no momento. Tente de novo em instantes.";
  return "Algo deu errado. Tente de novo.";
}

async function req<T>(metodo: string, caminho: string, corpo?: unknown): Promise<T> {
  const r = await fetch(caminho, {
    method: metodo,
    credentials: "include",
    headers: corpo === undefined ? undefined : { "Content-Type": "application/json" },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  });
  const texto = await r.text();
  const json = lerJsonSeguro(texto);
  if (!r.ok) throw new ErroApi(r.status, mensagemErro(r.status, json));
  return json as T;
}

const get = <T>(c: string) => req<T>("GET", c);
const post = <T>(c: string, b: unknown) => req<T>("POST", c, b);
const put = <T>(c: string, b: unknown) => req<T>("PUT", c, b);
const del = <T>(c: string) => req<T>("DELETE", c);

export const real: Dados = {
  modoDemo: false,
  async entrar(usuario, senha) {
    await saida;
    const r = await fetch("/api/auth/login", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ usuario, senha }),
    });
    const texto = await r.text();
    const json = lerJsonSeguro(texto);
    if (r.status === 429) throw new ErroApi(429, mensagemErro(429, json));
    if (r.status === 401 || r.status === 403) throw new ErroApi(401, "Usuário ou senha incorretos.");
    if (!r.ok) throw new ErroApi(r.status, mensagemErro(r.status, json));
    marcarAba(true);
  },
  sair() {
    marcarAba(false);
    saida = fetch("/api/auth/logout", { method: "POST", credentials: "include", keepalive: true }).catch(() => undefined);
  },
  logado: abaLogada,
  lojaPublica: () => req("GET", "/api/publico/loja"),
  loja: () => get("/api/loja"),
  salvarLoja: (l) => put("/api/loja", l),
  categorias: () => get("/api/categorias"),
  categoriasPublicas: () => req("GET", "/api/publico/categorias"),
  salvarCategoria: (c) => (c.id ? put(`/api/categorias/${c.id}`, c) : post("/api/categorias", c)),
  clientes: (q) => get(`/api/clientes?q=${encodeURIComponent(q)}`),
  criarCliente: (c) => post("/api/clientes", c),
  editarCliente: (id, c) => put(`/api/clientes/${id}`, c),
  aparelhos: (id) => get(`/api/clientes/${id}/aparelhos`),
  criarAparelho: (id, a) => post(`/api/clientes/${id}/aparelhos`, a),
  produtos: () => get("/api/produtos"),
  catalogo: () => req("GET", "/api/publico/catalogo"),
  salvarProduto: (p) => (p.id ? put(`/api/produtos/${p.id}`, p) : post("/api/produtos", p)),
  importarClientes: (linhas, inicio) => post(`/api/importar/clientes?inicio=${inicio}`, linhas),
  importarProdutos: (linhas, inicio) => post(`/api/importar/produtos?inicio=${inicio}`, linhas),
  cancelarVenda: (id, motivo) => post(`/api/vendas/${id}/cancelar`, { motivo }),
  vendas: (de, ate) => get(`/api/vendas?${new URLSearchParams({ ...(de ? { de } : {}), ...(ate ? { ate } : {}) })}`),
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
  lancamentosPeriodo: (de, ate) => get(`/api/financeiro/lancamentos?de=${de}&ate=${ate}`),
  resumoPeriodo: (de, ate) => get(`/api/financeiro/resumo?de=${de}&ate=${ate}`),
  painelWhatsapp: (de, ate) => get(`/api/painel/whatsapp?de=${de}&ate=${ate}`),
  lancar: (l) => post("/api/financeiro/lancamentos", l),
  editarLancamento: (id, l) => put(`/api/financeiro/lancamentos/${id}`, l),
  pagarLancamento: (id, pago) => post(`/api/financeiro/lancamentos/${id}/pagar?pago=${pago}`, {}),
  excluirLancamento: (id) => del(`/api/financeiro/lancamentos/${id}`),
  consultar: (codigo, ultimos4) => req("POST", "/api/publico/garantia", { codigo, ultimos4 }),
  eu: () => get("/api/me"),
  trocarPerfil: () => undefined, // só existe na demonstração
  equipe: () => get("/api/usuarios"),
  salvarUsuario: (u) => (u.id ? put(`/api/usuarios/${u.id}`, u) : post("/api/usuarios", u)),
  publicoCampanha: () => get("/api/campanhas/publico"),
  campanhas: () => get("/api/campanhas"),
  criarCampanha: (c) => post("/api/campanhas", c),
  destinatariosCampanha: (id) => get(`/api/campanhas/${id}/destinatarios`),
  tarefas: (concluidas) => get(`/api/tarefas?concluidas=${!!concluidas}`),
  chatEquipe: (depois, com, grupo) => get(`/api/chat-equipe?depois=${depois ?? 0}${grupo ? `&grupo=${grupo}` : com ? `&com=${encodeURIComponent(com)}` : ""}`),
  enviarChatEquipe: (texto, para, grupo) => post("/api/chat-equipe", { texto, para: grupo ? null : para ?? null, grupo: grupo ?? null }),
  async anexarChatEquipe(arquivo, texto, para, grupo) {
    const corpo = new FormData();
    corpo.append("arquivo", await reduzirFoto(arquivo));
    if (texto) corpo.append("texto", texto);
    if (grupo) corpo.append("grupo", String(grupo));
    else if (para) corpo.append("para", para);
    const r = await fetch("/api/chat-equipe/anexo", { method: "POST", credentials: "include", body: corpo });
    const json = lerJsonSeguro(await r.text());
    if (!r.ok) throw new ErroApi(r.status, mensagemErro(r.status, json));
    return json as unknown as MensagemEquipe;
  },
  urlAnexoEquipe: (id) => `/api/chat-equipe/anexo/${id}`,
  gruposChat: () => get("/api/chat-equipe/grupos"),
  criarGrupoChat: (nome, membros) => post("/api/chat-equipe/grupos", { nome, membros }),
  async sairGrupoChat(id) {
    await del(`/api/chat-equipe/grupos/${id}/membros/eu`);
  },
  pessoasChat: () => get("/api/chat-equipe/pessoas"),
  trocarSenha: (atual, nova) => post("/api/me/senha", { atual, nova }),
  atualizarPerfil: (p) => put("/api/me", p),
  sessoes: () => get("/api/me/sessoes"),
  modelosProposta: () => get("/api/propostas/modelos"),
  chamados: () => get("/api/chamados"),
  abrirChamado: (c) => post("/api/chamados", c),
  responderChamado: (id, texto) => post(`/api/chamados/${id}/mensagens`, { texto }),
  situacaoChamado: (id, situacao) => put(`/api/chamados/${id}/situacao`, { situacao }),
  salvarModeloProposta: (m) => post("/api/propostas/modelos", m),
  async excluirModeloProposta(id) {
    await del(`/api/propostas/modelos/${id}`);
  },
  async encerrarSessao(id) {
    await del(`/api/me/sessoes/${id}`);
  },
  sairDasOutras: () => post("/api/me/sessoes/sair-das-outras", undefined),
  propostaPublica: (codigo) => get(`/api/publico/proposta/${encodeURIComponent(codigo)}`),
  decidirProposta: (codigo, aceitar) => post(`/api/publico/proposta/${encodeURIComponent(codigo)}/decisao`, { aceitar }),
  propostas: () => get("/api/propostas"),
  salvarProposta: ({ id, ...p }) => (id ? put(`/api/propostas/${id}`, p) : post("/api/propostas", p)),
  recusarProposta: (id) => post(`/api/propostas/${id}/recusar`, {}),
  converterProposta: (id, c) => post(`/api/propostas/${id}/converter`, c),
  excluirProposta: (id) => del(`/api/propostas/${id}`),
  contratos: () => get("/api/contratos"),
  salvarContrato: ({ id, ...c }) => (id ? put(`/api/contratos/${id}`, c) : post("/api/contratos", c)),
  cancelarContrato: (id, cancelado) => post(`/api/contratos/${id}/cancelar?cancelado=${cancelado}`, {}),
  notasDoMes: (mes) => get(`/api/notas?mes=${mes}`),
  metas: (mes) => get(`/api/metas?mes=${mes}`),
  definirMeta: (m) => put("/api/metas", m),
  excluirMeta: (id) => del(`/api/metas/${id}`),
  filaAutomatica: (dias) => get(`/api/agente/fila?dias=${dias}`),
  cancelarEnvio: (id) => post(`/api/agente/fila/${id}/cancelar`, {}),
  salvarTarefa: ({ id, ...t }) => (id ? put(`/api/tarefas/${id}`, t) : post("/api/tarefas", t)),
  concluirTarefa: (id, feita) => post(`/api/tarefas/${id}/concluir?feita=${feita}`, {}),
  excluirTarefa: (id) => del(`/api/tarefas/${id}`),
  cancelarCampanha: (id) => post(`/api/campanhas/${id}/cancelar`, {}),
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
  async marcarFavorita(conversaId, valor) {
    await put(`/api/conversas/${conversaId}/favorita`, { valor });
  },
  async arquivarConversa(conversaId, valor) {
    await put(`/api/conversas/${conversaId}/arquivada`, { valor });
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
    let esperaMs = 3000;
    const ctrl = new AbortController();
    (async () => {
      while (!parar) {
        try {
          const r = await fetch("/api/stream", {
            credentials: "include",
            headers: { Accept: "text/event-stream" },
            signal: ctrl.signal,
          });
          if (r.status === 401 || r.status === 403 || r.status === 429) {
            if (r.status === 401) marcarAba(false);
            return;
          }
          if (!r.ok || !r.body) throw new Error("sem tempo real");
          esperaMs = 3000;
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
        await new Promise((ok) => setTimeout(ok, esperaMs));
        esperaMs = Math.min(esperaMs * 2, 30_000);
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
  salvarMenu: (itens) => put("/api/ui/menu", itens),
  estoque: () => get("/api/estoque"),
  definirEstoque: (e) => put("/api/estoque", e),
  movimentarEstoque: (m) => post("/api/estoque/movimentos", m),
  movimentosEstoque: (de, ate, produtoId) => get(`/api/estoque/movimentos?de=${de}&ate=${ate}${produtoId ? `&produtoId=${produtoId}` : ""}`),
  servicos: () => get("/api/servicos"),
  salvarServico: (s) => (s.id ? put(`/api/servicos/${s.id}`, s) : post("/api/servicos", s)),
  detalheOrdem: (id) => get(`/api/ordens/${id}`),
  salvarOpcoes: (id, opcoes) => put(`/api/ordens/${id}/opcoes`, opcoes),
  salvarDadosOrdem: (id, d) => put(`/api/ordens/${id}/dados`, d),
  enviarAprovacao: (id) => post(`/api/ordens/${id}/enviar-aprovacao`, undefined),
  decidirOrdem: (id, opcaoId, aprovar) => post(`/api/ordens/${id}/decisao`, { opcaoId, aprovar }),
  entregarOrdem: (id, formaPagamento) => post(`/api/ordens/${id}/entregar`, { formaPagamento }),
  async enviarFoto(id, tipo, arquivo) {
    const corpo = new FormData();
    corpo.append("arquivo", await reduzirFoto(arquivo));
    const r = await fetch(`/api/ordens/${id}/fotos?tipo=${tipo}`, { method: "POST", credentials: "include", body: corpo });
    const json = lerJsonSeguro(await r.text());
    if (!r.ok) throw new ErroApi(r.status, mensagemErro(r.status, json));
    return json as unknown as FotoResumo;
  },
  urlFoto: (id, fotoId) => `/api/ordens/${id}/fotos/${fotoId}`,
  apagarFoto: (id, fotoId) => del(`/api/ordens/${id}/fotos/${fotoId}`),
  async gerarLinkPagamento(id) {
    await post(`/api/ordens/${id}/link-pagamento`, undefined);
  },
  async emitirNota(id) {
    await post(`/api/ordens/${id}/nota`, undefined);
  },
  esquecidas: () => get("/api/ordens/esquecidas"),
  async avisarRetirada(id) {
    await post(`/api/ordens/${id}/avisar-retirada`, undefined);
  },
  indicadores: (mes) => get(`/api/painel/assistencia?mes=${mes}`),
  osPublica: (codigo) => get(`/api/publico/os/${encodeURIComponent(codigo)}`),
  decidirPublico: (codigo, opcaoId, aprovar) => post(`/api/publico/os/${encodeURIComponent(codigo)}/decisao`, { opcaoId, aprovar }),
  urlFotoPublica: (codigo, fotoId) => `/api/publico/os/${encodeURIComponent(codigo)}/fotos/${fotoId}`,
  recibo: (codigo) => get(`/api/publico/recibo/${encodeURIComponent(codigo)}`),
  whatsappStatus: () => get("/api/whatsapp/status"),
  saudeSistema: () => get("/api/sistema/saude"),
  whatsappQr: () => get("/api/whatsapp/qr"),
  async whatsappDesconectar() {
    await post("/api/whatsapp/desconectar", undefined);
  },
};
