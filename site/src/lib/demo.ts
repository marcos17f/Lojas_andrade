import type { Dados } from "./dados";
import { diasAte, hojeISO, somarDias } from "./datas";
import {
  ErroApi,
  STATUS_ORDEM,
  type Aparelho,
  type Categoria,
  type Cliente,
  type Garantia,
  type Lancamento,
  type Loja,
  type Ordem,
  type Produto,
  type StatusGarantia,
  type Usuario,
  type Campanha,
} from "./tipos";

/** Dados de exemplo em memória: o painel funciona sem API (modo demonstração). Recarregar a página reinicia tudo. */
const hoje = hojeISO();

const lojaDemo: Loja = {
  nome: "Lojas Andrade",
  whatsapp: "5589981379610",
  cidade: null,
  endereco: null,
  horarioTexto: null,
  instagram: "lojas_andrade",
  diasAvisoGarantia: 15,
};

const cats: Categoria[] = [
  { id: 1, nome: "Reparo", garantiaDias: 90 },
  { id: 2, nome: "Celular", garantiaDias: 365 },
  { id: 3, nome: "Caixinha de som", garantiaDias: 180 },
  { id: 4, nome: "Relógio", garantiaDias: 180 },
  { id: 5, nome: "Película", garantiaDias: 0 },
  { id: 6, nome: "Acessório", garantiaDias: 0 },
];

const prods: Produto[] = [
  { id: 1, nome: "Película 3D Premium", categoriaId: 5, preco: 25, ativo: true, publicado: true },
  { id: 2, nome: "Película Privacidade", categoriaId: 5, preco: 35, ativo: true, publicado: true },
  { id: 3, nome: "Película Cerâmica", categoriaId: 5, preco: 30, ativo: true, publicado: true },
  { id: 4, nome: "Capinha Anti-impacto", categoriaId: 6, preco: 39.9, ativo: true, publicado: true },
  { id: 5, nome: "Carregador Turbo 25W", categoriaId: 6, preco: 59.9, ativo: true, publicado: true },
  { id: 6, nome: "Caixinha de Som Bluetooth", categoriaId: 3, preco: 129.9, ativo: true, publicado: true },
  { id: 7, nome: "Smartwatch Série 9", categoriaId: 4, preco: 189.9, ativo: true, publicado: true },
  { id: 8, nome: "Galaxy A15 128GB", categoriaId: 2, preco: 999, ativo: true, publicado: true },
  { id: 9, nome: "Redmi 13C 256GB", categoriaId: 2, preco: 899, ativo: true, publicado: true },
];

const clis: Cliente[] = [
  { id: 1, nome: "Maria Souza", whatsapp: "89999991111", consentimento: true },
  { id: 2, nome: "João Pereira", whatsapp: "89988882222", consentimento: true },
  { id: 3, nome: "Ana Lima", whatsapp: null, consentimento: false },
];

const aps: (Aparelho & { clienteId: number })[] = [
  { id: 1, clienteId: 1, marca: "Samsung", modelo: "A15" },
  { id: 2, clienteId: 2, marca: "Motorola", modelo: "G54" },
];

let proximoId = 100;
const novoId = () => ++proximoId;

const gars: (Garantia & { descricaoCliente?: string })[] = [
  { id: 1, codigo: "K7M2QX4P", descricao: "Troca de tela", clienteId: 1, inicio: somarDias(hoje, -80), fim: somarDias(hoje, 10), status: "VENCENDO" },
  { id: 2, codigo: "H9T3WD6N", descricao: "Caixinha de Som Bluetooth", clienteId: 2, inicio: somarDias(hoje, -30), fim: somarDias(hoje, 150), status: "VIGENTE" },
  { id: 3, codigo: "R4B8ZC2V", descricao: "Troca de bateria", clienteId: 3, inicio: somarDias(hoje, -120), fim: somarDias(hoje, -30), status: "VENCIDA" },
];
const avisadas = new Set<number>();

const ords: (Ordem & { itens: { valor: number }[] })[] = [
  { id: 1, clienteId: 2, aparelhoId: 2, defeito: "Não carrega", status: "ORCAMENTO", total: 0, entregueEm: null, itens: [] },
];

const lancs: Lancamento[] = [
  { id: 1, tipo: "ENTRADA", descricao: "Venda #1", valor: 85, data: hoje, origem: "VENDA", origemId: 1 },
  { id: 2, tipo: "SAIDA", descricao: "Compra de películas", valor: 120, data: hoje, origem: "MANUAL", origemId: null },
];

const status = (fim: string): StatusGarantia => {
  const d = diasAte(fim);
  return d < 0 ? "VENCIDA" : d <= lojaDemo.diasAvisoGarantia ? "VENCENDO" : "VIGENTE";
};

const espera = <T>(v: T): Promise<T> => Promise.resolve(structuredClone(v));
const sessao = { logado: false };

function gerarGarantia(descricao: string, clienteId: number, categoria: Categoria, dias: number | undefined) {
  const prazo = dias ?? categoria.garantiaDias;
  if (prazo <= 0) return null;
  const g: Garantia = {
    id: novoId(),
    codigo: Math.random().toString(36).slice(2, 10).toUpperCase().replace(/[01OIL]/g, "X"),
    descricao,
    clienteId,
    inicio: hoje,
    fim: somarDias(hoje, prazo),
    status: "VIGENTE",
  };
  gars.push(g);
  return g;
}

const equipeDemo: Usuario[] = [
  { id: 1, nome: "Marcos Andrade", login: "dono", papel: "DONO", ativo: true },
  { id: 2, nome: "Carlos (técnico)", login: "carlos", papel: "TECNICO", ativo: true },
  { id: 3, nome: "Ana (balcão)", login: "ana", papel: "ATENDENTE", ativo: true },
];
const camps: Campanha[] = [];
let atual = equipeDemo[0];
// regra da campanha: só cliente com WhatsApp que aceitou receber (LGPD)
const publico = () => clis.filter((c) => c.whatsapp && c.consentimento);

export const demo: Dados = {
  modoDemo: true,
  async entrar() {
    sessao.logado = true;
  },
  sair() {
    sessao.logado = false;
  },
  logado: () => sessao.logado,
  lojaPublica: () => espera(lojaDemo),
  loja: () => espera(lojaDemo),
  async salvarLoja(l) {
    Object.assign(lojaDemo, l);
    return structuredClone(lojaDemo);
  },
  categorias: () => espera(cats),
  categoriasPublicas: () => espera(cats),
  async salvarCategoria(c) {
    if (c.garantiaDias < 0) throw new ErroApi(400, "O prazo não pode ser negativo.");
    const existente = c.id ? cats.find((x) => x.id === c.id) : undefined;
    if (existente) Object.assign(existente, c);
    else cats.push({ ...c, id: novoId() });
    return structuredClone(existente ?? cats[cats.length - 1]);
  },
  clientes: (q) => {
    const t = q.trim().toLowerCase();
    const d = q.replace(/\D/g, "");
    return espera(clis.filter((c) => !t || c.nome.toLowerCase().includes(t) || (d && c.whatsapp?.includes(d))));
  },
  async criarCliente(c) {
    const novo: Cliente = { id: novoId(), nome: c.nome.trim(), whatsapp: c.whatsapp?.replace(/\D/g, "") || null, consentimento: c.consentimento };
    clis.push(novo);
    return structuredClone(novo);
  },
  aparelhos: (id) => espera(aps.filter((a) => a.clienteId === id)),
  async criarAparelho(id, a) {
    const novo = { id: novoId(), clienteId: id, ...a };
    aps.push(novo);
    return structuredClone(novo);
  },
  produtos: () => espera(prods),
  catalogo: () => espera(prods.filter((p) => p.ativo && p.publicado)),
  async salvarProduto(p) {
    const existente = p.id ? prods.find((x) => x.id === p.id) : undefined;
    if (existente) Object.assign(existente, p);
    else prods.push({ ...p, id: novoId() });
    return structuredClone(existente ?? prods[prods.length - 1]);
  },
  async vender(v) {
    if (v.itens.some((i) => i.qtd < 1)) throw new ErroApi(400, "A quantidade precisa ser 1 ou mais.");
    let total = 0;
    const geradas: { codigo: string; fim: string }[] = [];
    const id = novoId();
    for (const i of v.itens) {
      const p = prods.find((x) => x.id === i.produtoId)!;
      const c = cats.find((x) => x.id === p.categoriaId)!;
      total += p.preco * i.qtd;
      if ((i.diasGarantia ?? c.garantiaDias) > 0) {
        if (!v.clienteId) throw new ErroApi(400, `Informe o cliente: ${p.nome} tem garantia.`);
        const g = gerarGarantia(p.nome, v.clienteId, c, i.diasGarantia)!;
        geradas.push({ codigo: g.codigo, fim: g.fim });
      }
    }
    lancs.push({ id: novoId(), tipo: "ENTRADA", descricao: `Venda #${id}`, valor: total, data: hoje, origem: "VENDA", origemId: id });
    return { id, total, garantias: geradas };
  },
  ordens: () => espera(ords.map(({ itens, ...o }) => ({ ...o, total: itens.reduce((s, i) => s + i.valor, 0) }))),
  async abrirOrdem(o) {
    const nova = { id: novoId(), ...o, status: "RECEBIDO" as const, total: 0, entregueEm: null, itens: [] };
    ords.push(nova);
    return structuredClone(nova);
  },
  async itemDeOrdem(id, i) {
    const o = ords.find((x) => x.id === id)!;
    if (o.status === "ENTREGUE") throw new ErroApi(409, "A ordem já foi entregue e não pode mais mudar.");
    (o as unknown as { itens: { valor: number; descricao: string; categoriaId: number; dias?: number }[] }).itens.push({
      valor: i.valor,
      descricao: i.descricao,
      categoriaId: i.categoriaId,
      dias: i.diasGarantia,
    });
    return structuredClone({ ...o, total: o.itens.reduce((s, x) => s + x.valor, 0) });
  },
  async statusDaOrdem(id, novo) {
    const o = ords.find((x) => x.id === id)!;
    if (STATUS_ORDEM.indexOf(novo) !== STATUS_ORDEM.indexOf(o.status) + 1) {
      throw new ErroApi(409, `A ordem está em ${o.status} e só pode ir para o próximo passo.`);
    }
    o.status = novo;
    if (novo === "ENTREGUE") {
      o.entregueEm = hoje;
      const itens = o.itens as unknown as { valor: number; descricao: string; categoriaId: number; dias?: number }[];
      itens.forEach((i) => gerarGarantia(i.descricao, o.clienteId, cats.find((c) => c.id === i.categoriaId)!, i.dias));
      const total = itens.reduce((s, i) => s + i.valor, 0);
      lancs.push({ id: novoId(), tipo: "ENTRADA", descricao: `Ordem de serviço #${id}`, valor: total, data: hoje, origem: "ORDEM", origemId: id });
    }
    return structuredClone({ ...o, total: o.itens.reduce((s, x) => s + x.valor, 0) });
  },
  garantias: () => espera(gars.map((g) => ({ ...g, status: status(g.fim) })).sort((a, b) => b.fim.localeCompare(a.fim))),
  async lembretes() {
    const lista = gars.filter((g) => {
      const d = diasAte(g.fim);
      return d >= 0 && d <= lojaDemo.diasAvisoGarantia && !avisadas.has(g.id) && g.clienteId;
    });
    return lista.map((g) => {
      const c = clis.find((x) => x.id === g.clienteId)!;
      const [, m, d] = g.fim.split("-");
      const mensagem = `Olá, ${c.nome}! A garantia do seu ${g.descricao} vence em ${d}/${m}. Qualquer problema, é só chamar a ${lojaDemo.nome}.`;
      const fone = c.whatsapp ? (c.whatsapp.startsWith("55") && c.whatsapp.length >= 12 ? c.whatsapp : `55${c.whatsapp}`) : null;
      return {
        garantiaId: g.id,
        clienteId: c.id,
        clienteNome: c.nome,
        whatsapp: c.whatsapp,
        descricao: g.descricao,
        fim: g.fim,
        mensagem,
        link: fone ? `https://wa.me/${fone}?text=${encodeURIComponent(mensagem)}` : null,
        semTelefone: !c.whatsapp,
      };
    });
  },
  async marcarEnviado(garantiaId) {
    avisadas.add(garantiaId);
  },
  lancamentos: (mes) => espera(lancs.filter((l) => l.data.startsWith(mes))),
  async resumo(mes) {
    const l = lancs.filter((x) => x.data.startsWith(mes));
    const entradas = l.filter((x) => x.tipo === "ENTRADA").reduce((s, x) => s + x.valor, 0);
    const saidas = l.filter((x) => x.tipo === "SAIDA").reduce((s, x) => s + x.valor, 0);
    return { mes, entradas, saidas, saldo: entradas - saidas };
  },
  async lancar(l) {
    const novo: Lancamento = { id: novoId(), ...l, origem: "MANUAL", origemId: null };
    lancs.push(novo);
    return structuredClone(novo);
  },
  async consultar(codigo, ultimos4) {
    const g = gars.find((x) => x.codigo === codigo.trim().toUpperCase());
    const c = g && clis.find((x) => x.id === g.clienteId);
    if (!g || !c?.whatsapp || !c.whatsapp.endsWith(ultimos4)) {
      throw new ErroApi(404, "Garantia não encontrada. Confira o código e os 4 últimos dígitos do telefone.");
    }
    return { item: g.descricao, fim: g.fim, status: status(g.fim) };
  },
  eu: () => espera(atual),
  trocarPerfil(login) {
    atual = equipeDemo.find((u) => u.login === login && u.ativo) ?? atual;
  },
  equipe: () => espera(equipeDemo),
  async salvarUsuario({ senha: _senha, ...u }) {
    if (equipeDemo.some((x) => x.login === u.login && x.id !== u.id)) throw new ErroApi(409, "Esse login já está em uso.");
    const ex = u.id ? equipeDemo.find((x) => x.id === u.id) : undefined;
    if (!ex) {
      const novo: Usuario = { ...u, id: novoId() };
      equipeDemo.push(novo);
      return { ...novo };
    }
    const donos = equipeDemo.filter((x) => x.papel === "DONO" && x.ativo);
    if (ex.papel === "DONO" && (u.papel !== "DONO" || !u.ativo) && donos.length < 2) throw new ErroApi(400, "A loja precisa de pelo menos um dono ativo.");
    Object.assign(ex, u);
    if (atual.id === ex.id) atual = ex;
    return { ...ex };
  },
  publicoCampanha: () => espera(publico()),
  campanhas: () => espera([...camps].reverse()),
  async criarCampanha(c) {
    const n = publico().length;
    if (n === 0) throw new ErroApi(400, "Nenhum cliente aceitou receber promoções.");
    const nova: Campanha = { id: novoId(), ...c, data: hoje, destinatarios: n };
    camps.push(nova);
    return { ...nova };
  },
};
