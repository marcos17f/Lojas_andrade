package br.com.marcoslab.lojasandrade.ordem;

import br.com.marcoslab.lojasandrade.erro.Erros;
import br.com.marcoslab.lojasandrade.loja.LojaRepository;
import br.com.marcoslab.lojasandrade.ordem.OrdemCicloService.ItemPedido;
import br.com.marcoslab.lojasandrade.ordem.OrdemCicloService.OpcaoPedida;
import br.com.marcoslab.lojasandrade.ordem.OrdemController.OrdemDto;
import br.com.marcoslab.lojasandrade.ordem.OrdemController.OrdemRepository;
import br.com.marcoslab.lojasandrade.ordem.OrdemRepos.EventoRepository;
import br.com.marcoslab.lojasandrade.ordem.OrdemRepos.FotoRepository;
import br.com.marcoslab.lojasandrade.ordem.OrdemRepos.FotoResumo;
import br.com.marcoslab.lojasandrade.ordem.OrdemRepos.ItemOpcaoRepository;
import br.com.marcoslab.lojasandrade.ordem.OrdemRepos.OpcaoRepository;
import br.com.marcoslab.lojasandrade.ordem.OrdemServico.Status;
import br.com.marcoslab.lojasandrade.pagamento.Provedores.LinkPagamento;
import br.com.marcoslab.lojasandrade.pagamento.Provedores.LinkRepository;
import br.com.marcoslab.lojasandrade.pagamento.Provedores.NotaRepository;
import br.com.marcoslab.lojasandrade.pagamento.Provedores.NotaServico;
import br.com.marcoslab.lojasandrade.pagamento.Provedores.ProvedorNota;
import br.com.marcoslab.lojasandrade.pagamento.Provedores.ProvedorPagamento;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/** Telas da equipe para o ciclo da OS (spec 006). Perfis em SegurancaConfig. */
@RestController
public class OrdemCicloController {

    public record ItemDto(@NotNull ItemOpcao.Tipo tipo, Long produtoId, Long servicoId, @Min(1) int quantidade, BigDecimal valorUnitario, BigDecimal desconto) {
    }

    public record OpcaoEntrada(@NotBlank @Size(max = 80) String nome, @Size(max = 200) String explicacao, @Min(0) int prazoDias, @Min(0) int garantiaDias,
                               @NotEmpty List<@Valid ItemDto> itens) {
    }

    public record DadosEntrada(@Size(max = 80) String tecnico, @Size(max = 60) String numeroSerie, @Size(max = 500) String defeito,
                               @Size(max = 1000) String observacoes) {
    }

    /** Campos da página da OS além do orçamento. */
    public record DadosVistos(String tecnico, String numeroSerie, String observacoes, LocalDateTime abertaEm, java.time.LocalDate dataPrevista,
                              LocalDateTime dataTermino) {
    }

    public record Decisao(Long opcaoId, boolean aprovar) {
    }

    public record Entrega(@NotBlank String formaPagamento) {
    }

    public record ItemVisto(Long id, String tipo, Long produtoId, Long servicoId, String descricao, int quantidade, BigDecimal valorUnitario,
                            BigDecimal desconto, BigDecimal total) {
    }

    public record OpcaoVista(Long id, String nome, String explicacao, int prazoDias, int garantiaDias, BigDecimal total, boolean aprovada, List<ItemVisto> itens) {
    }

    public record EventoVisto(String tipo, String texto, LocalDateTime em) {
    }

    public record LinkVisto(String provedor, String url, BigDecimal valor, String situacao, LocalDateTime em) {
    }

    public record NotaVista(String provedor, String numero, String situacao, LocalDateTime em) {
    }

    /** Uma OS entregue no mês e a última nota dela (nula se ainda não emitida). */
    public record LinhaNota(Long ordemId, String ordemNumero, String cliente, java.time.LocalDate entregueEm, BigDecimal total, NotaVista nota) {
    }

    public record Detalhe(OrdemDto ordem, DadosVistos dados, List<OpcaoVista> opcoes, List<FotoResumo> fotos, List<EventoVisto> eventos, String linkPublico,
                          String linkRecibo, String formaPagamento, String condicoes, List<LinkVisto> pagamentos, List<NotaVista> notas) {
    }

    private final OrdemCicloService ciclo;
    private final OrdemController ordensController;
    private final OrdemRepository ordens;
    private final OpcaoRepository opcoes;
    private final ItemOpcaoRepository itensOpcao;
    private final FotoRepository fotos;
    private final EventoRepository eventos;
    private final LojaRepository lojas;
    private final OrdemMensagens mensagens;
    private final ProvedorPagamento pagamentos;
    private final ProvedorNota notas;
    private final LinkRepository links;
    private final NotaRepository notasRepo;
    private final br.com.marcoslab.lojasandrade.cliente.ClienteController.ClienteRepository clientes;

    public OrdemCicloController(OrdemCicloService ciclo, OrdemController ordensController, OrdemRepository ordens, OpcaoRepository opcoes,
                                ItemOpcaoRepository itensOpcao, FotoRepository fotos, EventoRepository eventos,
                                LojaRepository lojas, OrdemMensagens mensagens, ProvedorPagamento pagamentos, ProvedorNota notas,
                                LinkRepository links, NotaRepository notasRepo,
                                br.com.marcoslab.lojasandrade.cliente.ClienteController.ClienteRepository clientes) {
        this.clientes = clientes;
        this.ciclo = ciclo;
        this.ordensController = ordensController;
        this.ordens = ordens;
        this.opcoes = opcoes;
        this.itensOpcao = itensOpcao;
        this.fotos = fotos;
        this.eventos = eventos;
        this.lojas = lojas;
        this.mensagens = mensagens;
        this.pagamentos = pagamentos;
        this.notas = notas;
        this.links = links;
        this.notasRepo = notasRepo;
    }

    /** Opções com itens e totais (também usado pelo link público). */
    static List<OpcaoVista> opcoesDa(OrdemServico o, OpcaoRepository opcoes, ItemOpcaoRepository itensOpcao) {
        List<OpcaoOrcamento> ops = opcoes.findByOrdemIdOrderByPosicaoAscIdAsc(o.getId());
        if (ops.isEmpty()) return List.of();
        Map<Long, List<ItemOpcao>> porOpcao = itensOpcao.findByOpcaoIdIn(ops.stream().map(OpcaoOrcamento::getId).toList()).stream()
                .collect(Collectors.groupingBy(ItemOpcao::getOpcaoId));
        return ops.stream().map(op -> {
            List<ItemOpcao> its = porOpcao.getOrDefault(op.getId(), List.of());
            List<ItemVisto> vistos = its.stream().map(i -> new ItemVisto(i.getId(), i.getTipo().name(), i.getProdutoId(), i.getServicoId(), i.getDescricao(),
                    i.getQuantidade(), i.getValorUnitario(), i.getDesconto(), i.getTotal())).toList();
            BigDecimal total = its.stream().map(ItemOpcao::getTotal).reduce(BigDecimal.ZERO, BigDecimal::add);
            return new OpcaoVista(op.getId(), op.getNome(), op.getExplicacao(), op.getPrazoDias(), op.getGarantiaDias(), total,
                    op.getId().equals(o.getOpcaoAprovadaId()), vistos);
        }).toList();
    }

    @GetMapping("/api/ordens/{id}")
    public Detalhe detalhe(@PathVariable Long id) {
        OrdemServico o = ciclo.garantirCodigo(ciclo.buscar(id));
        DadosVistos dados = new DadosVistos(o.getTecnico(), o.getNumeroSerie(), o.getObservacoes(), o.getAbertaEm(), ciclo.dataPrevista(o), o.getDataTermino());
        return new Detalhe(ordensController.dto(o), dados, opcoesDa(o, opcoes, itensOpcao), fotos.resumo(id),
                eventos.findByOrdemIdOrderByCriadoEmAscIdAsc(id).stream().map(e -> new EventoVisto(e.getTipo().name(), e.getTexto(), e.getCriadoEm())).toList(),
                mensagens.linkDaOs(o), o.getCodigoRecibo() == null ? null : mensagens.linkDoRecibo(o.getCodigoRecibo()), o.getFormaPagamento(),
                lojas.findById(1L).map(l -> l.getCondicoesOs()).orElse(null),
                links.findByOrdemIdOrderByIdDesc(id).stream().map(l -> new LinkVisto(l.getProvedor(), l.getUrl(), l.getValor(), l.getSituacao(), l.getCriadoEm())).toList(),
                notasRepo.findByOrdemIdOrderByIdDesc(id).stream().map(n -> new NotaVista(n.getProvedor(), n.getNumero(), n.getSituacao(), n.getCriadaEm())).toList());
    }

    @PutMapping("/api/ordens/{id}/opcoes")
    public Detalhe salvarOpcoes(@PathVariable Long id, @RequestBody @NotEmpty List<@Valid OpcaoEntrada> entrada) {
        ciclo.salvarOpcoes(id, entrada.stream().map(op -> new OpcaoPedida(op.nome(), op.explicacao(), op.prazoDias(), op.garantiaDias(),
                op.itens().stream().map(i -> new ItemPedido(i.tipo(), i.produtoId(), i.servicoId(), i.quantidade(), i.valorUnitario(), i.desconto())).toList())).toList());
        return detalhe(id);
    }

    @PutMapping("/api/ordens/{id}/dados")
    public Detalhe salvarDados(@PathVariable Long id, @Valid @RequestBody DadosEntrada d) {
        ciclo.salvarDados(id, new OrdemCicloService.DadosOs(d.tecnico(), d.numeroSerie(), d.defeito(), d.observacoes()));
        return detalhe(id);
    }

    @PostMapping("/api/ordens/{id}/enviar-aprovacao")
    public Detalhe enviar(@PathVariable Long id) {
        ciclo.enviarParaAprovacao(id);
        return detalhe(id);
    }

    /** Decisão registrada no balcão (o cliente disse pessoalmente ou por telefone). */
    @PostMapping("/api/ordens/{id}/decisao")
    public Detalhe decidir(@PathVariable Long id, @RequestBody Decisao d, Authentication auth) {
        ciclo.decidir(id, d.opcaoId(), d.aprovar(), "loja (" + auth.getName() + ")");
        return detalhe(id);
    }

    @PostMapping("/api/ordens/{id}/entregar")
    public Detalhe entregar(@PathVariable Long id, @Valid @RequestBody Entrega e) {
        ciclo.mudarSituacao(id, Status.ENTREGUE, e.formaPagamento());
        return detalhe(id);
    }

    @PostMapping(value = "/api/ordens/{id}/fotos", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public FotoResumo enviarFoto(@PathVariable Long id, @RequestParam FotoOrdem.Tipo tipo, @RequestPart("arquivo") MultipartFile arquivo) throws IOException {
        FotoOrdem f = ciclo.adicionarFoto(id, tipo, arquivo.getBytes());
        return new FotoResumo(f.getId(), f.getTipo().name(), f.getCriadaEm());
    }

    @GetMapping("/api/ordens/{id}/fotos/{fotoId}")
    @Transactional(readOnly = true)
    public ResponseEntity<byte[]> foto(@PathVariable Long id, @PathVariable Long fotoId) {
        FotoOrdem f = fotos.findByIdAndOrdemId(fotoId, id).orElseThrow(() -> new Erros.NaoEncontrado("Foto não encontrada."));
        return ResponseEntity.ok().contentType(MediaType.parseMediaType(f.getContentType())).body(f.getConteudo());
    }

    @DeleteMapping("/api/ordens/{id}/fotos/{fotoId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void apagarFoto(@PathVariable Long id, @PathVariable Long fotoId) {
        fotos.delete(fotos.findByIdAndOrdemId(fotoId, id).orElseThrow(() -> new Erros.NaoEncontrado("Foto não encontrada.")));
    }

    /** Aparelhos prontos há 3 dias ou mais e ainda não retirados. */
    @GetMapping("/api/ordens/esquecidas")
    public List<OrdemDto> esquecidas() {
        LocalDateTime limite = LocalDateTime.now().minusDays(3);
        return ordens.findAll().stream().filter(o -> o.getStatus() == Status.PRONTO && o.getSituacaoDesde() != null && o.getSituacaoDesde().isBefore(limite))
                .map(ordensController::dto).toList();
    }

    @PostMapping("/api/ordens/{id}/avisar-retirada")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void avisarRetirada(@PathVariable Long id) {
        ciclo.avisarRetirada(id);
    }

    @PostMapping("/api/ordens/{id}/link-pagamento")
    @ResponseStatus(HttpStatus.CREATED)
    public LinkVisto gerarLink(@PathVariable Long id) {
        OrdemServico o = ciclo.buscar(id);
        BigDecimal total = ciclo.totalDaOrdem(id);
        if (total.signum() <= 0) throw new Erros.Conflito("A OS ainda não tem valor para cobrar.");
        var gerado = pagamentos.gerarLink(o.getNumero(), total, "Ordem de serviço " + o.getNumero());
        LinkPagamento l = links.save(new LinkPagamento(id, gerado, total));
        ciclo.evento(id, EventoOrdem.Tipo.PAGAMENTO, "Link de pagamento gerado (" + l.getProvedor().toLowerCase() + ")");
        return new LinkVisto(l.getProvedor(), l.getUrl(), l.getValor(), l.getSituacao(), l.getCriadoEm());
    }

    /** Notas fiscais: as OS entregues no mês, com a nota emitida (ou não). */
    @GetMapping("/api/notas")
    @Transactional(readOnly = true)
    public List<LinhaNota> notasDoMes(@RequestParam String mes) {
        java.time.YearMonth m = java.time.YearMonth.parse(mes);
        List<OrdemServico> os = ordens.findByStatusAndEntregueEmBetweenOrderByEntregueEmDesc(Status.ENTREGUE.name(), m.atDay(1), m.atEndOfMonth());
        var ultima = new java.util.HashMap<Long, NotaServico>();
        notasRepo.findByOrdemIdIn(os.stream().map(OrdemServico::getId).toList())
                .forEach(n -> ultima.merge(n.getOrdemId(), n, (a, b) -> a.getId() > b.getId() ? a : b));
        var nomes = new java.util.HashMap<Long, String>();
        clientes.findAllById(os.stream().map(OrdemServico::getClienteId).distinct().toList()).forEach(c -> nomes.put(c.getId(), c.getNome()));
        return os.stream().map(o -> {
            NotaServico n = ultima.get(o.getId());
            return new LinhaNota(o.getId(), o.getNumero(), nomes.get(o.getClienteId()), o.getEntregueEm(), ciclo.totalDaOrdem(o.getId()),
                    n == null ? null : new NotaVista(n.getProvedor(), n.getNumero(), n.getSituacao(), n.getCriadaEm()));
        }).toList();
    }

    @PostMapping("/api/ordens/{id}/nota")
    @ResponseStatus(HttpStatus.CREATED)
    public NotaVista emitirNota(@PathVariable Long id) {
        OrdemServico o = ciclo.buscar(id);
        if (o.getStatus() != Status.ENTREGUE) throw new Erros.Conflito("A nota é emitida depois da entrega.");
        var emitida = notas.emitir(o.getNumero(), ciclo.totalDaOrdem(id), "Ordem de serviço " + o.getNumero());
        NotaServico n = notasRepo.save(new NotaServico(id, emitida));
        ciclo.evento(id, EventoOrdem.Tipo.NOTA, "Nota de serviço " + n.getSituacao().toLowerCase());
        return new NotaVista(n.getProvedor(), n.getNumero(), n.getSituacao(), n.getCriadaEm());
    }
}
