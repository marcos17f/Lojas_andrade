package br.com.marcoslab.lojasandrade.ordem;

import br.com.marcoslab.lojasandrade.agenda.Agendamento;
import br.com.marcoslab.lojasandrade.agenda.AgendamentoController.AgendamentoRepository;
import br.com.marcoslab.lojasandrade.agenda.UnidadeController.UnidadeRepository;
import br.com.marcoslab.lojasandrade.cliente.Cliente;
import br.com.marcoslab.lojasandrade.cliente.ClienteController.ClienteRepository;
import br.com.marcoslab.lojasandrade.crm.Conversa;
import br.com.marcoslab.lojasandrade.crm.CrmService;
import br.com.marcoslab.lojasandrade.erro.Erros;
import br.com.marcoslab.lojasandrade.financeiro.FinanceiroController.FinanceiroService;
import br.com.marcoslab.lojasandrade.followup.FollowupJob;
import br.com.marcoslab.lojasandrade.followup.FollowupService;
import br.com.marcoslab.lojasandrade.garantia.Categoria;
import br.com.marcoslab.lojasandrade.garantia.CategoriaController.CategoriaRepository;
import br.com.marcoslab.lojasandrade.garantia.Garantia;
import br.com.marcoslab.lojasandrade.garantia.GarantiaService;
import br.com.marcoslab.lojasandrade.ordem.OrdemController.ItemOrdemRepository;
import br.com.marcoslab.lojasandrade.ordem.OrdemController.OrdemRepository;
import br.com.marcoslab.lojasandrade.ordem.OrdemRepos.EventoRepository;
import br.com.marcoslab.lojasandrade.ordem.OrdemRepos.FotoRepository;
import br.com.marcoslab.lojasandrade.ordem.OrdemRepos.ItemOpcaoRepository;
import br.com.marcoslab.lojasandrade.ordem.OrdemRepos.OpcaoRepository;
import br.com.marcoslab.lojasandrade.ordem.OrdemRepos.OrdemPublicaRepository;
import br.com.marcoslab.lojasandrade.ordem.OrdemServico.Status;
import br.com.marcoslab.lojasandrade.produto.EstoqueService;
import br.com.marcoslab.lojasandrade.produto.Produto;
import br.com.marcoslab.lojasandrade.produto.ProdutoController.ProdutoRepository;
import br.com.marcoslab.lojasandrade.servico.Servico;
import br.com.marcoslab.lojasandrade.servico.ServicoController.ServicoRepository;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** Ciclo da OS (spec 006): orçamento em opções, envio e decisão, situações, fotos e entrega. */
@Service
public class OrdemCicloService {

    public static final Set<String> FORMAS_DE_PAGAMENTO = Set.of("DINHEIRO", "PIX", "CARTAO", "LINK");
    static final int MAX_FOTOS_POR_TIPO = 10;
    static final int MAX_BYTES_FOTO = 5 * 1024 * 1024;
    private static final Set<FollowupJob.Tipo> AVISOS_DE_RETIRADA = Set.of(FollowupJob.Tipo.OS_PRONTA, FollowupJob.Tipo.ESQUECIDO_3D,
            FollowupJob.Tipo.ESQUECIDO_7D, FollowupJob.Tipo.ESQUECIDO_30D);

    /** Item pedido ao montar uma opção: peça (produtoId) ou serviço (servicoId); valor nulo = o do cadastro. */
    public record ItemPedido(ItemOpcao.Tipo tipo, Long produtoId, Long servicoId, int quantidade, BigDecimal valorUnitario, BigDecimal desconto) {
    }

    public record OpcaoPedida(String nome, String explicacao, int prazoDias, int garantiaDias, List<ItemPedido> itens) {
    }

    /** Dados da OS editáveis na página (fora o orçamento). */
    public record DadosOs(String tecnico, String numeroSerie, String defeito, String observacoes) {
    }

    private final OrdemRepository ordens;
    private final OrdemPublicaRepository publicas;
    private final ItemOrdemRepository itensOrdem;
    private final OpcaoRepository opcoes;
    private final ItemOpcaoRepository itensOpcao;
    private final FotoRepository fotos;
    private final EventoRepository eventos;
    private final ProdutoRepository produtos;
    private final ServicoRepository servicos;
    private final CategoriaRepository categorias;
    private final GarantiaService garantias;
    private final FinanceiroService financeiro;
    private final EstoqueService estoque;
    private final UnidadeRepository unidades;
    private final ClienteRepository clientes;
    private final AgendamentoRepository agendamentos;
    private final CrmService crm;
    private final FollowupService followups;
    private final ApplicationEventPublisher publicador;
    private final Clock clock;

    public OrdemCicloService(OrdemRepository ordens, OrdemPublicaRepository publicas, ItemOrdemRepository itensOrdem, OpcaoRepository opcoes,
                             ItemOpcaoRepository itensOpcao, FotoRepository fotos, EventoRepository eventos, ProdutoRepository produtos,
                             ServicoRepository servicos, CategoriaRepository categorias, GarantiaService garantias, FinanceiroService financeiro,
                             EstoqueService estoque, UnidadeRepository unidades, ClienteRepository clientes, AgendamentoRepository agendamentos,
                             CrmService crm, FollowupService followups, ApplicationEventPublisher publicador, Clock clock) {
        this.ordens = ordens;
        this.publicas = publicas;
        this.itensOrdem = itensOrdem;
        this.opcoes = opcoes;
        this.itensOpcao = itensOpcao;
        this.fotos = fotos;
        this.eventos = eventos;
        this.produtos = produtos;
        this.servicos = servicos;
        this.categorias = categorias;
        this.garantias = garantias;
        this.financeiro = financeiro;
        this.estoque = estoque;
        this.unidades = unidades;
        this.clientes = clientes;
        this.agendamentos = agendamentos;
        this.crm = crm;
        this.followups = followups;
        this.publicador = publicador;
        this.clock = clock;
    }

    OrdemServico buscar(Long id) {
        return ordens.findById(id).orElseThrow(() -> new Erros.NaoEncontrado("Ordem de serviço não encontrada."));
    }

    void evento(Long ordemId, EventoOrdem.Tipo tipo, String texto) {
        eventos.save(new EventoOrdem(ordemId, tipo, texto));
    }

    static String nomeDaSituacao(Status s) {
        return switch (s) {
            case RECEBIDO -> "Recebido na loja";
            case ORCAMENTO -> "Em orçamento";
            case AGUARDANDO_APROVACAO -> "Orçamento enviado, aguardando sua aprovação";
            case APROVADO -> "Orçamento aprovado";
            case RECUSADO -> "Orçamento recusado";
            case EM_CONSERTO -> "Em conserto";
            case PRONTO -> "Pronto para retirada";
            case ENTREGUE -> "Entregue";
        };
    }

    /** O link público nasce na primeira vez que alguém precisa dele (inclusive para OS antigas). */
    @Transactional
    public OrdemServico garantirCodigo(OrdemServico o) {
        if (o.getCodigoPublico() == null) {
            o.setCodigoPublico(CodigoPublico.novo());
            o = ordens.save(o);
        }
        return o;
    }

    /** Quando a equipe começa a atuar numa OS nascida de agendamento, ela deixa de ser rascunho e o agendamento é concluído. */
    void efetivarSeRascunho(OrdemServico o) {
        if (!o.isRascunho()) return;
        o.setRascunho(false);
        ordens.save(o);
        agendamentos.findByOrdemId(o.getId()).ifPresent(a -> {
            if (a.getEstado() == Agendamento.Estado.AGENDADO) {
                a.setEstado(Agendamento.Estado.CONCLUIDO);
                agendamentos.save(a);
            }
        });
    }

    BigDecimal totalDaOrdem(Long ordemId) {
        return itensOrdem.findByOrdemId(ordemId).stream().map(ItemOrdem::getValor).reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    private void publicar(OrdemServico o) {
        publicador.publishEvent(new OrdemStatusMudou(o.getId(), o.getClienteId(), o.getStatus().name(), totalDaOrdem(o.getId())));
    }

    // ---------- orçamento ----------

    /** Troca todas as opções do orçamento. Só antes do envio (ou depois de recusado); leva a OS para "Em orçamento". */
    @Transactional
    public void salvarOpcoes(Long ordemId, List<OpcaoPedida> pedidas) {
        OrdemServico o = buscar(ordemId);
        if (!Set.of(Status.RECEBIDO, Status.ORCAMENTO, Status.RECUSADO, Status.AGUARDANDO_APROVACAO).contains(o.getStatus())) {
            throw new Erros.Conflito("O orçamento só pode mudar antes da aprovação.");
        }
        if (pedidas.isEmpty()) throw new Erros.Validacao(Map.of("opcoes", "Informe ao menos uma opção."));
        efetivarSeRascunho(o);
        List<OpcaoOrcamento> antigas = opcoes.findByOrdemIdOrderByPosicaoAscIdAsc(ordemId);
        if (!antigas.isEmpty()) {
            itensOpcao.apagarDasOpcoes(antigas.stream().map(OpcaoOrcamento::getId).toList());
            opcoes.deleteAll(antigas);
        }
        int pos = 0;
        for (OpcaoPedida p : pedidas) {
            if (p.nome() == null || p.nome().isBlank()) throw new Erros.Validacao(Map.of("nome", "Dê um nome para a opção."));
            if (p.itens() == null || p.itens().isEmpty()) throw new Erros.Validacao(Map.of("itens", "A opção \"" + p.nome() + "\" está sem itens."));
            OpcaoOrcamento nova = new OpcaoOrcamento(ordemId, p.nome().trim(), Math.max(0, p.prazoDias()), Math.max(0, p.garantiaDias()), pos++);
            nova.setExplicacao(vazioVira(p.explicacao()));
            OpcaoOrcamento op = opcoes.save(nova);
            for (ItemPedido i : p.itens()) itensOpcao.save(montarItem(op.getId(), i));
        }
        if (o.getStatus() != Status.ORCAMENTO) {
            // editar depois de enviado exige novo envio
            o.setStatus(Status.ORCAMENTO);
            ordens.save(o);
            evento(ordemId, EventoOrdem.Tipo.SITUACAO, nomeDaSituacao(Status.ORCAMENTO));
            publicar(o);
        }
    }

    private ItemOpcao montarItem(Long opcaoId, ItemPedido i) {
        ItemOpcao item = montarItemSemDesconto(opcaoId, i);
        BigDecimal desconto = i.desconto() == null ? BigDecimal.ZERO : i.desconto();
        BigDecimal bruto = item.getValorUnitario().multiply(BigDecimal.valueOf(item.getQuantidade()));
        if (desconto.signum() < 0 || desconto.compareTo(bruto) > 0) {
            throw new Erros.Validacao(Map.of("desconto", "O desconto de " + item.getDescricao() + " não pode passar do valor do item."));
        }
        item.setDesconto(desconto);
        return item;
    }

    private ItemOpcao montarItemSemDesconto(Long opcaoId, ItemPedido i) {
        if (i.quantidade() < 1) throw new Erros.Validacao(Map.of("quantidade", "A quantidade mínima é 1."));
        if (i.valorUnitario() != null && i.valorUnitario().signum() < 0) throw new Erros.Validacao(Map.of("valor", "Valor não pode ser negativo."));
        if (i.tipo() == ItemOpcao.Tipo.PECA) {
            Produto p = produtos.findById(i.produtoId() == null ? -1L : i.produtoId()).orElseThrow(() -> new Erros.NaoEncontrado("Peça não encontrada no estoque."));
            BigDecimal valor = i.valorUnitario() != null ? i.valorUnitario() : p.getPreco();
            return new ItemOpcao(opcaoId, ItemOpcao.Tipo.PECA, p.getId(), null, p.getNome(), i.quantidade(), valor);
        }
        Servico s = servicos.findById(i.servicoId() == null ? -1L : i.servicoId()).orElseThrow(() -> new Erros.NaoEncontrado("Serviço não encontrado."));
        BigDecimal valor = i.valorUnitario() != null ? i.valorUnitario() : s.getPreco();
        return new ItemOpcao(opcaoId, ItemOpcao.Tipo.SERVICO, null, s.getId(), s.getNome(), i.quantidade(), valor);
    }

    /** Manda o link do orçamento pelo WhatsApp (pela fila, com a regra da janela) e devolve o link para copiar. */
    @Transactional
    public OrdemServico enviarParaAprovacao(Long ordemId) {
        OrdemServico o = garantirCodigo(buscar(ordemId));
        if (o.getStatus() != Status.ORCAMENTO && o.getStatus() != Status.AGUARDANDO_APROVACAO) {
            throw new Erros.Conflito("Só dá para enviar um orçamento em aberto.");
        }
        if (opcoes.findByOrdemIdOrderByPosicaoAscIdAsc(ordemId).isEmpty()) throw new Erros.Conflito("Monte ao menos uma opção antes de enviar.");
        if (o.getStatus() != Status.AGUARDANDO_APROVACAO) {
            o.setStatus(Status.AGUARDANDO_APROVACAO);
            o = ordens.save(o);
            evento(ordemId, EventoOrdem.Tipo.SITUACAO, nomeDaSituacao(Status.AGUARDANDO_APROVACAO));
            publicar(o);
        }
        Conversa c = conversaDoCliente(o);
        if (c != null) {
            followups.agendarDaOrdem(c.getId(), ordemId, FollowupJob.Tipo.ORCAMENTO_ENVIADO, Duration.ZERO);
            evento(ordemId, EventoOrdem.Tipo.ENVIO, "Orçamento enviado pelo WhatsApp");
        } else {
            evento(ordemId, EventoOrdem.Tipo.ENVIO, "Cliente sem WhatsApp: copie o link e envie");
        }
        return o;
    }

    /** Aprovação (com a opção escolhida) ou recusa. Só a primeira decisão vale. {@code quem}: "cliente" ou o login da equipe. */
    @Transactional
    public void decidir(Long ordemId, Long opcaoId, boolean aprovar, String quem) {
        OrdemServico o = buscar(ordemId);
        if (aprovar) {
            List<OpcaoOrcamento> doOrcamento = opcoes.findByOrdemIdOrderByPosicaoAscIdAsc(ordemId);
            OpcaoOrcamento escolhida = doOrcamento.stream().filter(op -> op.getId().equals(opcaoId)).findFirst()
                    .orElseThrow(() -> new Erros.Validacao(Map.of("opcaoId", "Escolha uma das opções do orçamento.")));
            if (o.getStatus() == Status.ORCAMENTO) { // aprovação no balcão, sem envio
                o.setStatus(Status.AGUARDANDO_APROVACAO);
                ordens.saveAndFlush(o);
            }
            if (publicas.decidir(ordemId, Status.APROVADO.name(), escolhida.getId(), LocalDateTime.now(clock)) == 0) {
                throw new Erros.Conflito("Esse orçamento já foi respondido.");
            }
            copiarParaAOrdem(ordemId, escolhida);
            OrdemServico aprovada = buscar(ordemId);
            aprovada.setDataPrevista(OrdemServico.somarDiasUteis(LocalDate.now(clock), escolhida.getPrazoDias()));
            ordens.save(aprovada);
            evento(ordemId, EventoOrdem.Tipo.APROVACAO, "Orçamento aprovado (" + escolhida.getNome() + ") por " + quem);
        } else {
            if (publicas.decidir(ordemId, Status.RECUSADO.name(), null, LocalDateTime.now(clock)) == 0) {
                throw new Erros.Conflito("Esse orçamento já foi respondido.");
            }
            evento(ordemId, EventoOrdem.Tipo.RECUSA, "Orçamento recusado por " + quem);
        }
        OrdemServico atual = buscar(ordemId);
        crm.avisarNaConversaDoCliente(atual.getClienteId(), "OS " + atual.getNumero() + ": " + (aprovar ? "orçamento aprovado" : "orçamento recusado") + " pelo " + quem);
        publicar(atual);
    }

    /** Os itens da opção aprovada viram os itens da OS: total, garantia, financeiro e estoque seguem a partir deles. */
    private void copiarParaAOrdem(Long ordemId, OpcaoOrcamento op) {
        itensOrdem.deleteAll(itensOrdem.findByOrdemId(ordemId));
        Long categoriaServico = categoriaDeServico();
        for (ItemOpcao i : itensOpcao.findByOpcaoIdIn(List.of(op.getId()))) {
            Long categoria = i.getProdutoId() != null
                    ? produtos.findById(i.getProdutoId()).map(Produto::getCategoriaId).orElse(categoriaServico) : categoriaServico;
            String descricao = i.getQuantidade() > 1 ? i.getQuantidade() + "× " + i.getDescricao() : i.getDescricao();
            ItemOrdem item = new ItemOrdem(ordemId, descricao, categoria, i.getTotal(), op.getGarantiaDias());
            item.setProdutoId(i.getProdutoId());
            item.setQuantidade(i.getQuantidade());
            itensOrdem.save(item);
        }
    }

    /** Categoria usada pelos serviços: "Reparo" se existir, senão a primeira. */
    private Long categoriaDeServico() {
        List<Categoria> todas = categorias.findAll();
        return todas.stream().filter(c -> c.getNome().equalsIgnoreCase("Reparo")).findFirst().or(() -> todas.stream().findFirst())
                .map(Categoria::getId).orElseThrow(() -> new Erros.Conflito("Cadastre ao menos uma categoria."));
    }

    @Transactional
    public OrdemServico salvarDados(Long ordemId, DadosOs d) {
        OrdemServico o = buscar(ordemId);
        if (o.getStatus() == Status.ENTREGUE) throw new Erros.Conflito("A ordem já foi entregue e não pode mais mudar.");
        if (d.defeito() != null) {
            if (d.defeito().isBlank()) throw new Erros.Validacao(Map.of("defeito", "Descreva o problema."));
            o.setDefeito(d.defeito().trim());
        }
        o.setTecnico(vazioVira(d.tecnico()));
        o.setNumeroSerie(vazioVira(d.numeroSerie()));
        o.setObservacoes(vazioVira(d.observacoes()));
        return ordens.save(o);
    }

    private static String vazioVira(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }

    private static String truncar(String s, int max) {
        return s.length() <= max ? s : s.substring(0, max - 1) + "…";
    }

    /** Previsão de pronto: aprovação + prazo da opção aprovada, em dias úteis (gravada na aprovação); null antes dela. */
    public LocalDate dataPrevista(OrdemServico o) {
        return o.getDataPrevista();
    }

    /** O cliente esqueceu o aparelho: manda o lembrete de retirada agora, pela fila (regra da janela do WhatsApp). */
    @Transactional
    public void avisarRetirada(Long ordemId) {
        OrdemServico o = buscar(ordemId);
        if (o.getStatus() != Status.PRONTO) throw new Erros.Conflito("Só dá para avisar a retirada de um aparelho pronto.");
        Conversa c = conversaDoCliente(o);
        if (c == null) throw new Erros.Conflito("O cliente não tem WhatsApp cadastrado.");
        followups.agendarDaOrdem(c.getId(), ordemId, FollowupJob.Tipo.ESQUECIDO_3D, Duration.ZERO);
        evento(ordemId, EventoOrdem.Tipo.AVISO, "Lembrete de retirada enviado ao cliente");
    }

    // ---------- situações e entrega ----------

    @Transactional
    public OrdemServico mudarSituacao(Long ordemId, Status para, String formaPagamento) {
        OrdemServico o = publicas.travar(ordemId).orElseThrow(() -> new Erros.NaoEncontrado("Ordem de serviço não encontrada."));
        if (!OrdemServico.podeIr(o.getStatus(), para)) {
            throw new Erros.Conflito("A ordem está em \"" + nomeDaSituacao(o.getStatus()) + "\" e não pode ir para \"" + nomeDaSituacao(para) + "\".");
        }
        if (para == Status.AGUARDANDO_APROVACAO) return enviarParaAprovacao(ordemId);
        efetivarSeRascunho(o);
        if (para == Status.ENTREGUE) return entregar(o, formaPagamento);
        o.setStatus(para);
        if (para == Status.PRONTO) o.setDataTermino(LocalDateTime.now(clock));
        o = ordens.save(o);
        evento(ordemId, EventoOrdem.Tipo.SITUACAO, nomeDaSituacao(para));
        if (para == Status.PRONTO) avisarPronto(o);
        publicar(o);
        return o;
    }

    private void avisarPronto(OrdemServico o) {
        o = garantirCodigo(o);
        Conversa c = conversaDoCliente(o);
        if (c == null) return;
        followups.agendarDaOrdem(c.getId(), o.getId(), FollowupJob.Tipo.OS_PRONTA, Duration.ZERO);
        followups.agendarDaOrdem(c.getId(), o.getId(), FollowupJob.Tipo.ESQUECIDO_3D, Duration.ofDays(3));
        followups.agendarDaOrdem(c.getId(), o.getId(), FollowupJob.Tipo.ESQUECIDO_7D, Duration.ofDays(7));
        followups.agendarDaOrdem(c.getId(), o.getId(), FollowupJob.Tipo.ESQUECIDO_30D, Duration.ofDays(30));
    }

    /** Entrega: forma de pagamento, peças fora do estoque, garantia, entrada no financeiro, recibo; cancela os avisos de retirada. */
    private OrdemServico entregar(OrdemServico o, String formaPagamento) {
        String forma = formaPagamento == null ? null : formaPagamento.trim().toUpperCase();
        if (forma != null && !FORMAS_DE_PAGAMENTO.contains(forma)) {
            throw new Erros.Validacao(Map.of("formaPagamento", "Use dinheiro, Pix, cartão ou link."));
        }
        Long id = o.getId();
        LocalDate hoje = LocalDate.now(clock);
        Long unidade = o.getUnidadeId() != null ? o.getUnidadeId()
                : unidades.findAll().stream().filter(u -> u.isAtiva()).map(u -> u.getId()).findFirst().orElse(null);
        BigDecimal total = BigDecimal.ZERO;
        List<String> faltaram = new ArrayList<>();
        for (ItemOrdem i : itensOrdem.findByOrdemId(id)) {
            Categoria c = categorias.findById(i.getCategoriaId()).orElseThrow();
            garantias.gerar(Garantia.Origem.ORDEM, id, o.getClienteId(), i.getDescricao(), c, hoje, i.getDiasGarantia());
            total = total.add(i.getValor());
            if (i.getProdutoId() != null && !estoque.baixarSePuder(i.getProdutoId(), unidade, i.getQuantidade(), "Entrega da " + o.getNumero())) faltaram.add(i.getDescricao());
        }
        if (!faltaram.isEmpty()) evento(id, EventoOrdem.Tipo.ESTOQUE_INSUFICIENTE,
                truncar("Estoque não tinha o suficiente de: " + String.join(", ", faltaram), 300));
        o.setStatus(Status.ENTREGUE);
        o.setEntregueEm(hoje);
        o.setFormaPagamento(forma);
        o.setCodigoRecibo(CodigoPublico.novo());
        o = ordens.save(o);
        financeiro.registrarEntrada("Ordem de serviço " + o.getNumero() + (forma == null ? "" : " (" + rotuloPagamento(forma) + ")"), total, "ORDEM", id);
        evento(id, EventoOrdem.Tipo.SITUACAO, nomeDaSituacao(Status.ENTREGUE));
        if (forma != null) evento(id, EventoOrdem.Tipo.PAGAMENTO, "Recebido no balcão: " + rotuloPagamento(forma));
        followups.cancelarDaOrdem(id, AVISOS_DE_RETIRADA, "aparelho retirado");
        publicar(o);
        return o;
    }

    public static String rotuloPagamento(String forma) {
        if (forma == null) return "não informado";
        return switch (forma) {
            case "DINHEIRO" -> "Dinheiro";
            case "PIX" -> "Pix";
            case "CARTAO" -> "Cartão";
            case "LINK" -> "Link de pagamento";
            default -> forma;
        };
    }

    // ---------- fotos ----------

    public static String tipoDaImagem(byte[] b) {
        if (b.length > 3 && (b[0] & 0xFF) == 0xFF && (b[1] & 0xFF) == 0xD8 && (b[2] & 0xFF) == 0xFF) return "image/jpeg";
        if (b.length > 8 && (b[0] & 0xFF) == 0x89 && b[1] == 'P' && b[2] == 'N' && b[3] == 'G') return "image/png";
        if (b.length > 12 && b[0] == 'R' && b[1] == 'I' && b[2] == 'F' && b[3] == 'F' && b[8] == 'W' && b[9] == 'E' && b[10] == 'B' && b[11] == 'P') return "image/webp";
        return null;
    }

    @Transactional
    public FotoOrdem adicionarFoto(Long ordemId, FotoOrdem.Tipo tipo, byte[] conteudo) {
        OrdemServico o = buscar(ordemId);
        if (conteudo == null || conteudo.length == 0) throw new Erros.Validacao(Map.of("arquivo", "Envie uma foto."));
        if (conteudo.length > MAX_BYTES_FOTO) throw new Erros.Validacao(Map.of("arquivo", "A foto passa de 5 MB."));
        String tipoImagem = tipoDaImagem(conteudo);
        if (tipoImagem == null) throw new Erros.Validacao(Map.of("arquivo", "Envie uma foto em JPG, PNG ou WEBP."));
        if (fotos.countByOrdemIdAndTipo(ordemId, tipo.name()) >= MAX_FOTOS_POR_TIPO) {
            throw new Erros.Conflito("Essa OS já tem " + MAX_FOTOS_POR_TIPO + " fotos de " + tipo.name().toLowerCase() + ".");
        }
        if (o.getStatus() == Status.ENTREGUE && tipo == FotoOrdem.Tipo.ENTRADA) throw new Erros.Conflito("A OS já foi entregue.");
        return fotos.save(new FotoOrdem(ordemId, tipo, conteudo, tipoImagem));
    }

    // ---------- conversa do cliente ----------

    /** A conversa do WhatsApp do cliente da OS (criada se ainda não existe), ou null se o cliente não tem WhatsApp. */
    Conversa conversaDoCliente(OrdemServico o) {
        Cliente cl = clientes.findById(o.getClienteId()).orElse(null);
        if (cl == null || cl.getWhatsapp() == null || cl.getWhatsapp().isBlank()) return null;
        String digitos = cl.getWhatsapp().replaceAll("\\D", "");
        // o WhatsApp precisa do código do país; cadastro local costuma vir só com DDD
        if (digitos.length() <= 11) digitos = "55" + digitos;
        try {
            return crm.obterConversa(digitos, cl.getNome(), null);
        } catch (RuntimeException e) {
            return null;
        }
    }
}
