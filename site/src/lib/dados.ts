import type { ConfigItem } from "./menu";
import { demo } from "./demo";
import { real } from "./real";
import type {
  Chamado,
  GrupoChat,
  SituacaoChamado,
  ModeloProposta,
  SessaoAparelho,
  MovimentoEstoque,
  ResultadoImportacao,
  PainelWhatsapp,
  PerfilEntrada,
  Aparelho,
  Categoria,
  Cliente,
  ClienteEntrada,
  ConsultaResposta,
  ItemVenda,
  Lancamento,
  LancamentoEntrada,
  Lembrete,
  Loja,
  Ordem,
  Garantia,
  Produto,
  Resumo,
  StatusOrdem,
  Campanha,
  DestinatarioDisparo,
  MensagemEquipe,
  PessoaChat,
  PropostaPublica,
  Proposta,
  PropostaEntrada,
  Contrato,
  ContratoEntrada,
  LinhaNota,
  IndicadorMeta,
  Meta,
  EnvioAutomatico,
  Tarefa,
  TarefaEntrada,
  ArtigoLoja,
  CardKanban,
  ConfigAgente,
  ConexaoWhatsapp,
  DetalheOrdem,
  FormaPagamento,
  FotoResumo,
  IndicadoresAssistencia,
  OpcaoEntrada,
  OsPublica,
  ReciboPublico,
  Servico,
  QrWhatsapp,
  EstoqueLinha,
  FinalidadeMidia,
  FunilKanban,
  MidiaLoja,
  ModeloMeta,
  Metricas,
  PrecoLoja,
  RegraVagaLoja,
  RunAgente,
  UnidadeLoja,
  ConversaKanban,
  ItemTimeline,
  Quadro,
  TagKanban,
  Usuario,
  VendaResposta,
  VendaResumo,
} from "./tipos";

/** O que o site precisa da API. A versão real fala com o Spring Boot; a de demonstração guarda tudo na memória. */
export interface Dados {
  modoDemo: boolean;
  entrar(usuario: string, senha: string): Promise<void>;
  sair(): void;
  logado(): boolean;
  lojaPublica(): Promise<Loja>;
  loja(): Promise<Loja>;
  salvarLoja(l: Loja): Promise<Loja>;
  categorias(): Promise<Categoria[]>;
  categoriasPublicas(): Promise<Categoria[]>;
  salvarCategoria(c: Omit<Categoria, "id"> & { id?: number }): Promise<Categoria>;
  clientes(q: string): Promise<Cliente[]>;
  criarCliente(c: { nome: string; whatsapp?: string | null; consentimento: boolean } & Partial<ClienteEntrada>): Promise<Cliente>;
  editarCliente(id: number, c: ClienteEntrada): Promise<Cliente>;
  aparelhos(clienteId: number): Promise<Aparelho[]>;
  criarAparelho(clienteId: number, a: { marca: string; modelo: string; imei?: string }): Promise<Aparelho>;
  produtos(): Promise<Produto[]>;
  catalogo(): Promise<Produto[]>;
  salvarProduto(p: Omit<Produto, "id"> & { id?: number }): Promise<Produto>;
  vendas(de?: string, ate?: string): Promise<VendaResumo[]>;
  /** Só o dono: linhas da planilha (CSV lido no navegador); {@code inicio} é o nº da linha na planilha, para apontar os erros. */
  importarClientes(linhas: Record<string, string>[], inicio: number): Promise<ResultadoImportacao>;
  importarProdutos(linhas: Record<string, string>[], inicio: number): Promise<ResultadoImportacao>;
  /** Só o dono: devolve ao estoque, estorna no caixa e encerra as garantias da venda. */
  cancelarVenda(id: number, motivo: string): Promise<VendaResumo>;
  vender(v: { clienteId?: number; unidadeId?: number; formaPagamento: string; itens: ItemVenda[] }): Promise<VendaResposta>;
  ordens(): Promise<Ordem[]>;
  abrirOrdem(o: { clienteId: number; aparelhoId: number; defeito: string; unidadeId?: number | null }): Promise<Ordem>;
  itemDeOrdem(id: number, i: { descricao: string; categoriaId: number; valor: number; diasGarantia?: number }): Promise<Ordem>;
  statusDaOrdem(id: number, status: StatusOrdem): Promise<Ordem>;
  garantias(): Promise<Garantia[]>;
  lembretes(): Promise<Lembrete[]>;
  marcarEnviado(garantiaId: number): Promise<void>;
  lancamentos(mes: string): Promise<Lancamento[]>;
  resumo(mes: string): Promise<Resumo>;
  /** Filtro de período do dashboard (datas ISO, inclusive). */
  lancamentosPeriodo(de: string, ate: string): Promise<Lancamento[]>;
  resumoPeriodo(de: string, ate: string): Promise<Resumo>;
  painelWhatsapp(de: string, ate: string): Promise<PainelWhatsapp>;
  lancar(l: LancamentoEntrada): Promise<Lancamento>;
  editarLancamento(id: number, l: LancamentoEntrada): Promise<Lancamento>;
  pagarLancamento(id: number, pago: boolean): Promise<Lancamento>;
  excluirLancamento(id: number): Promise<void>;
  consultar(codigo: string, ultimos4: string): Promise<ConsultaResposta>;
  eu(): Promise<Usuario>;
  trocarPerfil(login: string): void;
  equipe(): Promise<Usuario[]>;
  /** senha: obrigatória ao criar (mín. 8); em branco ao editar mantém a atual. */
  salvarUsuario(u: Omit<Usuario, "id"> & { id?: number; senha?: string }): Promise<Usuario>;
  publicoCampanha(): Promise<Cliente[]>;
  campanhas(): Promise<Campanha[]>;
  criarCampanha(c: { titulo: string; texto: string; clienteIds: number[]; agendarPara?: string | null }): Promise<Campanha>;
  destinatariosCampanha(id: number): Promise<DestinatarioDisparo[]>;
  tarefas(concluidas?: boolean): Promise<Tarefa[]>;
  chatEquipe(depois?: number, com?: string | null, grupo?: number | null): Promise<MensagemEquipe[]>;
  enviarChatEquipe(texto: string, para?: string | null, grupo?: number | null): Promise<MensagemEquipe>;
  anexarChatEquipe(arquivo: File, texto: string, para?: string | null, grupo?: number | null): Promise<MensagemEquipe>;
  urlAnexoEquipe(mensagemId: number): string;
  gruposChat(): Promise<GrupoChat[]>;
  criarGrupoChat(nome: string, membros: string[]): Promise<GrupoChat>;
  sairGrupoChat(id: number): Promise<void>;
  pessoasChat(): Promise<PessoaChat[]>;
  trocarSenha(atual: string, nova: string): Promise<void>;
  /** Os próprios dados (nome, e-mail, telefone, cargo); login e papel só o dono muda, em Equipe. */
  atualizarPerfil(p: PerfilEntrada): Promise<Usuario>;
  /** Aparelhos conectados (sessões de login) de quem está logado. */
  sessoes(): Promise<SessaoAparelho[]>;
  modelosProposta(): Promise<ModeloProposta[]>;
  chamados(): Promise<Chamado[]>;
  abrirChamado(c: { assunto: string; tela?: string | null; descricao: string }): Promise<Chamado>;
  responderChamado(id: number, texto: string): Promise<Chamado>;
  situacaoChamado(id: number, situacao: SituacaoChamado): Promise<Chamado>;
  salvarModeloProposta(m: Omit<ModeloProposta, "id">): Promise<ModeloProposta>;
  excluirModeloProposta(id: number): Promise<void>;
  encerrarSessao(id: string): Promise<void>;
  sairDasOutras(): Promise<{ encerradas: number }>;
  propostaPublica(codigo: string): Promise<PropostaPublica>;
  decidirProposta(codigo: string, aceitar: boolean): Promise<PropostaPublica>;
  propostas(): Promise<Proposta[]>;
  salvarProposta(p: PropostaEntrada & { id?: number }): Promise<Proposta>;
  recusarProposta(id: number): Promise<Proposta>;
  converterProposta(id: number, c: { formaPagamento: string; unidadeId?: number | null }): Promise<Proposta>;
  excluirProposta(id: number): Promise<void>;
  contratos(): Promise<Contrato[]>;
  salvarContrato(c: ContratoEntrada & { id?: number }): Promise<Contrato>;
  cancelarContrato(id: number, cancelado: boolean): Promise<Contrato>;
  notasDoMes(mes: string): Promise<LinhaNota[]>;
  metas(mes: string): Promise<Meta[]>;
  definirMeta(m: { mes: string; indicador: IndicadorMeta; alvo: number; responsavel?: string | null }): Promise<Meta>;
  excluirMeta(id: number): Promise<void>;
  filaAutomatica(dias: number): Promise<EnvioAutomatico[]>;
  cancelarEnvio(id: number): Promise<unknown>;
  salvarTarefa(t: TarefaEntrada & { id?: number }): Promise<Tarefa>;
  concluirTarefa(id: number, feita: boolean): Promise<Tarefa>;
  excluirTarefa(id: number): Promise<void>;
  cancelarCampanha(id: number): Promise<Campanha>;
  // Atendimentos (CRM Kanban)
  funis(): Promise<FunilKanban[]>;
  quadro(funilId?: number): Promise<Quadro>;
  criarFunil(nome: string): Promise<FunilKanban>;
  modeloAssistencia(): Promise<FunilKanban>;
  novoCard(c: { nome: string; whatsapp: string; colunaId?: number; valor?: number }): Promise<CardKanban>;
  moverCard(id: number, colunaId: number, indice?: number): Promise<CardKanban>;
  atribuirCard(id: number, responsavel: string | null): Promise<CardKanban>;
  excluirCard(id: number): Promise<void>;
  marcarLida(conversaId: number): Promise<void>;
  marcarFavorita(conversaId: number, valor: boolean): Promise<void>;
  /** Arquivada sai da caixa até o cliente escrever de novo. */
  arquivarConversa(conversaId: number, valor: boolean): Promise<void>;
  editarColuna(id: number, c: { nome: string; info: string | null; cor: string | null }): Promise<void>;
  excluirColuna(id: number): Promise<void>;
  moverColuna(id: number, indice: number): Promise<void>;
  /** Tempo real: chama {@code aoMudar} quando algo muda no quadro; devolve a função que para de escutar. */
  escutarQuadro(aoMudar: () => void): () => void;
  editarCard(id: number, d: { valor: number | null; resumo: string }): Promise<CardKanban>;
  tagsKanban(): Promise<TagKanban[]>;
  alternarTag(cardId: number, tagId: number, aplicar: boolean): Promise<CardKanban>;
  gravarCampos(cardId: number, campos: Record<string, string>): Promise<CardKanban>;
  novaColuna(c: { nome: string; info?: string; cor?: string; funilId?: number }): Promise<void>;
  conversa(id: number): Promise<ConversaKanban>;
  timeline(id: number): Promise<ItemTimeline[]>;
  responder(id: number, texto: string): Promise<void>;
  rascunhos(conversaId: number): Promise<ItemTimeline[]>;
  aprovarRascunhos(conversaId: number): Promise<number>;
  descartarRascunhos(conversaId: number): Promise<number>;
  // Agente de IA (só o dono)
  configAgente(): Promise<ConfigAgente>;
  salvarConfigAgente(c: ConfigAgente): Promise<ConfigAgente>;
  runsAgente(conversaId: number): Promise<RunAgente[]>;
  metricas(dias: number): Promise<Metricas>;
  // Cadastros do atendimento (só o dono)
  unidades(): Promise<UnidadeLoja[]>;
  salvarUnidade(u: UnidadeLoja): Promise<UnidadeLoja>;
  regras(unidadeId: number): Promise<RegraVagaLoja[]>;
  criarRegra(unidadeId: number, r: RegraVagaLoja): Promise<RegraVagaLoja>;
  removerRegra(unidadeId: number, regraId: number): Promise<void>;
  precos(): Promise<PrecoLoja[]>;
  salvarPreco(p: PrecoLoja): Promise<PrecoLoja>;
  artigos(): Promise<ArtigoLoja[]>;
  salvarArtigo(a: ArtigoLoja): Promise<ArtigoLoja>;
  midiasLoja(): Promise<MidiaLoja[]>;
  criarMidia(m: MidiaLoja): Promise<MidiaLoja>;
  removerMidia(id: number): Promise<void>;
  modelosMeta(): Promise<ModeloMeta[]>;
  aprovarModelo(chave: string, nomeMeta: string): Promise<ModeloMeta>;
  /** Preferências da barra lateral deste usuário (JSON). */
  estadoUi(): Promise<string>;
  salvarEstadoUi(json: string): Promise<void>;
  menuConfig(): Promise<ConfigItem[]>;
  /** Só o dono: quais módulos aparecem no menu de toda a equipe. */
  salvarMenu(itens: ConfigItem[]): Promise<ConfigItem[]>;
  estoque(): Promise<EstoqueLinha[]>;
  definirEstoque(e: EstoqueLinha): Promise<EstoqueLinha>;
  /** Entrada, saída ou balanço: o servidor calcula o saldo e guarda no histórico. */
  movimentarEstoque(m: { produtoId: number; unidadeId: number; tipo: "ENTRADA" | "SAIDA" | "BALANCO"; quantidade: number; motivo: string | null }): Promise<EstoqueLinha>;
  movimentosEstoque(de: string, ate: string, produtoId?: number): Promise<MovimentoEstoque[]>;
  // ciclo da OS (spec 006)
  servicos(): Promise<Servico[]>;
  salvarServico(s: Servico): Promise<Servico>;
  detalheOrdem(id: number): Promise<DetalheOrdem>;
  salvarOpcoes(id: number, opcoes: OpcaoEntrada[]): Promise<DetalheOrdem>;
  salvarDadosOrdem(id: number, d: { tecnico: string | null; numeroSerie: string | null; defeito: string; observacoes: string | null }): Promise<DetalheOrdem>;
  enviarAprovacao(id: number): Promise<DetalheOrdem>;
  decidirOrdem(id: number, opcaoId: number | null, aprovar: boolean): Promise<DetalheOrdem>;
  entregarOrdem(id: number, forma: FormaPagamento): Promise<DetalheOrdem>;
  enviarFoto(id: number, tipo: "ENTRADA" | "SAIDA", arquivo: File): Promise<FotoResumo>;
  urlFoto(id: number, fotoId: number): string;
  apagarFoto(id: number, fotoId: number): Promise<void>;
  gerarLinkPagamento(id: number): Promise<void>;
  emitirNota(id: number): Promise<void>;
  esquecidas(): Promise<Ordem[]>;
  avisarRetirada(id: number): Promise<void>;
  indicadores(mes: string): Promise<IndicadoresAssistencia>;
  osPublica(codigo: string): Promise<OsPublica>;
  decidirPublico(codigo: string, opcaoId: number | null, aprovar: boolean): Promise<OsPublica>;
  urlFotoPublica(codigo: string, fotoId: number): string;
  recibo(codigo: string): Promise<ReciboPublico>;
  whatsappStatus(): Promise<ConexaoWhatsapp>;
  /** Autoverificação do sistema (só dono): o que está impedindo cliente de ser atendido agora. */
  saudeSistema(): Promise<{ problemas: string[] }>;
  whatsappQr(): Promise<QrWhatsapp>;
  whatsappDesconectar(): Promise<void>;
}

/** Sem NEXT_PUBLIC_API_URL o site roda em modo demonstração (é assim que se mostra para o cliente). */
export const dados: Dados = process.env.NEXT_PUBLIC_API_URL ? real : demo;
