package br.com.marcoslab.lojasandrade.ordem;

import br.com.marcoslab.lojasandrade.cliente.ClienteController.AparelhoRepository;
import br.com.marcoslab.lojasandrade.cliente.ClienteController.ClienteRepository;
import br.com.marcoslab.lojasandrade.erro.Erros;
import br.com.marcoslab.lojasandrade.loja.Loja;
import br.com.marcoslab.lojasandrade.loja.LojaRepository;
import br.com.marcoslab.lojasandrade.ordem.OrdemCicloController.OpcaoVista;
import br.com.marcoslab.lojasandrade.ordem.OrdemController.ItemOrdemRepository;
import br.com.marcoslab.lojasandrade.ordem.OrdemRepos.EventoRepository;
import br.com.marcoslab.lojasandrade.ordem.OrdemRepos.FotoRepository;
import br.com.marcoslab.lojasandrade.ordem.OrdemRepos.ItemOpcaoRepository;
import br.com.marcoslab.lojasandrade.ordem.OrdemRepos.OpcaoRepository;
import br.com.marcoslab.lojasandrade.ordem.OrdemRepos.OrdemPublicaRepository;
import br.com.marcoslab.lojasandrade.ordem.OrdemServico.Status;
import br.com.marcoslab.lojasandrade.produto.Produto;
import br.com.marcoslab.lojasandrade.produto.ProdutoController.ProdutoRepository;
import br.com.marcoslab.lojasandrade.venda.Venda;
import br.com.marcoslab.lojasandrade.venda.VendaController.ItemVendaRepository;
import br.com.marcoslab.lojasandrade.venda.VendaController.VendaRepository;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

/**
 * Link do cliente (sem login): vê o orçamento, aprova ou recusa uma vez, e acompanha o conserto; e o recibo.
 * Só mostra dados da própria OS, sem telefone; código inexistente responde 404 sem detalhe.
 */
@RestController
public class PublicoOsController {

    public record ItemPublico(String descricao, int quantidade, BigDecimal valor) {
    }

    /** {@code prontoAte}: se aprovar hoje, fica pronto até essa data (dias úteis). */
    public record OpcaoPublica(Long id, String nome, String explicacao, List<ItemPublico> itens, BigDecimal total, int prazoDias, int garantiaDias,
                               boolean aprovada, java.time.LocalDate prontoAte) {
    }

    public record Passo(String texto, LocalDateTime em) {
    }

    public record OsPublica(String numero, String loja, String endereco, String horario, String aparelho, String defeito, String situacao,
                            String situacaoTexto, boolean podeDecidir, List<OpcaoPublica> opcoes, List<Passo> linhaDoTempo, String condicoes,
                            List<Long> fotosEntrada, String linkRecibo, java.time.LocalDate entrada, java.time.LocalDate dataPrevista) {
    }

    public record DecisaoCliente(Long opcaoId, boolean aprovar) {
    }

    public record ReciboPublico(String tipo, String numero, String loja, String endereco, String whatsappLoja, String cliente, String aparelho,
                                List<ItemPublico> itens, BigDecimal total, String formaPagamento, Integer garantiaDias, LocalDateTime data) {
    }

    private final OrdemPublicaRepository publicas;
    private final OrdemCicloService ciclo;
    private final OpcaoRepository opcoes;
    private final ItemOpcaoRepository itensOpcao;
    private final ItemOrdemRepository itensOrdem;
    private final EventoRepository eventos;
    private final FotoRepository fotos;
    private final AparelhoRepository aparelhos;
    private final ClienteRepository clientes;
    private final LojaRepository lojas;
    private final VendaRepository vendas;
    private final ItemVendaRepository itensVenda;
    private final ProdutoRepository produtos;
    private final OrdemMensagens mensagens;
    private final br.com.marcoslab.lojasandrade.agente.FerramentasLoja ferramentas;

    public PublicoOsController(OrdemPublicaRepository publicas, OrdemCicloService ciclo, OpcaoRepository opcoes, ItemOpcaoRepository itensOpcao,
                               ItemOrdemRepository itensOrdem, EventoRepository eventos, FotoRepository fotos, AparelhoRepository aparelhos,
                               ClienteRepository clientes, LojaRepository lojas, VendaRepository vendas, ItemVendaRepository itensVenda,
                               ProdutoRepository produtos, OrdemMensagens mensagens, br.com.marcoslab.lojasandrade.agente.FerramentasLoja ferramentas) {
        this.publicas = publicas;
        this.ciclo = ciclo;
        this.opcoes = opcoes;
        this.itensOpcao = itensOpcao;
        this.itensOrdem = itensOrdem;
        this.eventos = eventos;
        this.fotos = fotos;
        this.aparelhos = aparelhos;
        this.clientes = clientes;
        this.lojas = lojas;
        this.vendas = vendas;
        this.itensVenda = itensVenda;
        this.produtos = produtos;
        this.mensagens = mensagens;
        this.ferramentas = ferramentas;
    }

    private static Erros.NaoEncontrado naoAchou() {
        return new Erros.NaoEncontrado("Link não encontrado.");
    }

    private OrdemServico porCodigo(String codigo) {
        if (!CodigoPublico.valido(codigo)) throw naoAchou();
        return publicas.findByCodigoPublico(codigo).orElseThrow(PublicoOsController::naoAchou);
    }

    private Loja loja() {
        return lojas.findById(1L).orElseThrow();
    }

    private String aparelho(OrdemServico o) {
        return aparelhos.findById(o.getAparelhoId()).map(a -> (a.getMarca() + " " + a.getModelo()).trim()).orElse(null);
    }

    private static String primeiroNome(String nome) {
        return nome == null || nome.isBlank() ? null : nome.strip().split("\\s+")[0];
    }

    @GetMapping("/api/publico/os/{codigo}")
    public OsPublica ver(@PathVariable String codigo) {
        OrdemServico o = porCodigo(codigo);
        Loja l = loja();
        boolean podeDecidir = o.getStatus() == Status.AGUARDANDO_APROVACAO;
        // as opções só aparecem depois de enviadas (antes disso a loja ainda está montando)
        List<OpcaoPublica> ops = o.getStatus() == Status.RECEBIDO || o.getStatus() == Status.ORCAMENTO ? List.of()
                : OrdemCicloController.opcoesDa(o, opcoes, itensOpcao).stream()
                .filter(op -> podeDecidir || o.getOpcaoAprovadaId() == null || op.aprovada())
                .map(v -> publica(v, java.time.LocalDate.now())).toList();
        List<Passo> linha = eventos.findByOrdemIdOrderByCriadoEmAscIdAsc(o.getId()).stream().filter(EventoOrdem::publico)
                .map(e -> new Passo(e.getTexto().replaceAll(" por loja \\(.*\\)$", " na loja").replaceAll(" por cliente$", ""), e.getCriadoEm())).toList();
        List<Long> entrada = fotos.resumo(o.getId()).stream().filter(f -> f.tipo().equals("ENTRADA")).map(OrdemRepos.FotoResumo::id).toList();
        String horario = ferramentas.funcionamento();
        return new OsPublica(o.getNumero(), l.getNome(), l.getEndereco(), horario, aparelho(o), o.getDefeito(), o.getStatus().name(),
                OrdemCicloService.nomeDaSituacao(o.getStatus()), podeDecidir, ops, linha, l.getCondicoesOs(), entrada,
                o.getCodigoRecibo() == null ? null : mensagens.linkDoRecibo(o.getCodigoRecibo()), o.getAbertaEm().toLocalDate(), ciclo.dataPrevista(o));
    }

    private static OpcaoPublica publica(OpcaoVista v, java.time.LocalDate hoje) {
        return new OpcaoPublica(v.id(), v.nome(), v.explicacao(), v.itens().stream().map(i -> new ItemPublico(i.descricao(), i.quantidade(), i.total())).toList(),
                v.total(), v.prazoDias(), v.garantiaDias(), v.aprovada(), OrdemServico.somarDiasUteis(hoje, v.prazoDias()));
    }

    @PostMapping("/api/publico/os/{codigo}/decisao")
    public OsPublica decidir(@PathVariable String codigo, @RequestBody DecisaoCliente d) {
        OrdemServico o = porCodigo(codigo);
        if (o.getStatus() != Status.AGUARDANDO_APROVACAO) throw new Erros.Conflito("Esse orçamento já foi respondido.");
        ciclo.decidir(o.getId(), d.opcaoId(), d.aprovar(), "cliente");
        return ver(codigo);
    }

    @GetMapping("/api/publico/os/{codigo}/fotos/{fotoId}")
    @Transactional(readOnly = true)
    public ResponseEntity<byte[]> foto(@PathVariable String codigo, @PathVariable Long fotoId) {
        OrdemServico o = porCodigo(codigo);
        FotoOrdem f = fotos.findByIdAndOrdemId(fotoId, o.getId())
                .filter(foto -> foto.getTipo() == FotoOrdem.Tipo.ENTRADA)
                .orElseThrow(PublicoOsController::naoAchou);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).contentType(MediaType.parseMediaType(f.getContentType())).body(f.getConteudo());
    }

    @GetMapping("/api/publico/recibo/{codigo}")
    public ReciboPublico recibo(@PathVariable String codigo) {
        if (!CodigoPublico.valido(codigo)) throw naoAchou();
        Loja l = loja();
        var os = publicas.findByCodigoRecibo(codigo);
        if (os.isPresent()) {
            OrdemServico o = os.get();
            List<ItemPublico> itens = itensOrdem.findByOrdemId(o.getId()).stream().map(i -> new ItemPublico(i.getDescricao(), i.getQuantidade(), i.getValor())).toList();
            Integer garantia = itensOrdem.findByOrdemId(o.getId()).stream().map(ItemOrdem::getDiasGarantia).filter(java.util.Objects::nonNull).max(Integer::compare).orElse(null);
            String cliente = clientes.findById(o.getClienteId()).map(c -> primeiroNome(c.getNome())).orElse(null);
            return new ReciboPublico("OS", o.getNumero(), l.getNome(), l.getEndereco(), l.getWhatsapp(), cliente, aparelho(o), itens,
                    itens.stream().map(ItemPublico::valor).reduce(BigDecimal.ZERO, BigDecimal::add), OrdemCicloService.rotuloPagamento(o.getFormaPagamento()),
                    garantia, o.getEntregueEm() == null ? null : o.getEntregueEm().atStartOfDay());
        }
        Venda v = vendas.findByCodigoRecibo(codigo).orElseThrow(PublicoOsController::naoAchou);
        List<ItemPublico> itens = itensVenda.findByVendaId(v.getId()).stream().map(i -> new ItemPublico(
                produtos.findById(i.getProdutoId()).map(Produto::getNome).orElse("Produto"), i.getQtd(), i.getPrecoUnit().multiply(BigDecimal.valueOf(i.getQtd())))).toList();
        String cliente = v.getClienteId() == null ? null : clientes.findById(v.getClienteId()).map(c -> primeiroNome(c.getNome())).orElse(null);
        return new ReciboPublico("VENDA", String.format("V-%05d", v.getId()), l.getNome(), l.getEndereco(), l.getWhatsapp(), cliente, null, itens, v.getTotal(),
                OrdemCicloService.rotuloPagamento(v.getFormaPagamento().toUpperCase()), null, v.getCriadaEm());
    }
}
