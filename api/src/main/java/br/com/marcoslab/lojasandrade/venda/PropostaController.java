package br.com.marcoslab.lojasandrade.venda;

import br.com.marcoslab.lojasandrade.cliente.ClienteController.ClienteRepository;
import br.com.marcoslab.lojasandrade.erro.Erros;
import br.com.marcoslab.lojasandrade.produto.Produto;
import br.com.marcoslab.lojasandrade.produto.ProdutoController.ProdutoRepository;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.LockModeType;
import jakarta.persistence.Table;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Propostas (orçamento de venda) com itens do catálogo. Aceita, vira pedido de venda: baixa o estoque, gera garantias e lança no
 * financeiro pelo mesmo caminho da venda no balcão (com o preço atual do catálogo).
 */
@RestController
public class PropostaController {

    public enum Situacao { ABERTA, ACEITA, RECUSADA }

    @Entity
    @Table(name = "proposta")
    public static class Proposta {
        @Id
        @GeneratedValue(strategy = GenerationType.IDENTITY)
        private Long id;
        @Column(name = "cliente_id", nullable = false)
        private Long clienteId;
        @Column(nullable = false)
        private String titulo;
        @Column(nullable = false)
        private String situacao = Situacao.ABERTA.name();
        private LocalDate validade;
        private String observacoes;
        @Column(name = "venda_id")
        private Long vendaId;
        @Column(name = "criada_por")
        private String criadaPor;
        @Column(name = "criada_em", nullable = false)
        private LocalDateTime criadaEm = LocalDateTime.now();
        @Column(name = "decidida_em")
        private LocalDateTime decididaEm;
        @Column(name = "codigo_publico")
        private String codigoPublico;
        @Column(name = "visualizada_em")
        private LocalDateTime visualizadaEm;
        @Column(name = "aceita_cliente_em")
        private LocalDateTime aceitaClienteEm;

        Situacao situacao() { return Situacao.valueOf(situacao); }
    }

    @Entity
    @Table(name = "proposta_item")
    public static class PropostaItem {
        @Id
        @GeneratedValue(strategy = GenerationType.IDENTITY)
        private Long id;
        @Column(name = "proposta_id", nullable = false)
        private Long propostaId;
        @Column(name = "produto_id", nullable = false)
        private Long produtoId;
        @Column(nullable = false)
        private int qtd;
        @Column(name = "preco_unit", nullable = false)
        private BigDecimal precoUnit;
    }

    public interface PropostaRepository extends JpaRepository<Proposta, Long> {
        List<Proposta> findTop300ByOrderByIdDesc();

        java.util.Optional<Proposta> findByCodigoPublico(String codigo);

        @Lock(LockModeType.PESSIMISTIC_WRITE)
        java.util.Optional<Proposta> findWithLockById(Long id);
    }

    public interface PropostaItemRepository extends JpaRepository<PropostaItem, Long> {
        List<PropostaItem> findByPropostaIdIn(java.util.Collection<Long> ids);

        void deleteByPropostaId(Long id);
    }

    public record ItemEntrada(@NotNull Long produtoId, @Min(1) int qtd) {
    }

    public record PropostaEntrada(@NotNull Long clienteId, @NotBlank @Size(max = 120) String titulo, LocalDate validade,
                                  @Size(max = 1000) String observacoes, @NotEmpty @Valid List<ItemEntrada> itens) {
    }

    public record Conversao(@NotBlank String formaPagamento, Long unidadeId) {
    }

    public record ItemDto(Long produtoId, String nome, int qtd, BigDecimal precoUnit) {
    }

    public record PropostaDto(Long id, String numero, Long clienteId, String clienteNome, String clienteWhatsapp, String titulo, Situacao situacao,
                              LocalDate validade, String observacoes, Long vendaId, BigDecimal total, List<ItemDto> itens,
                              String criadaPor, LocalDateTime criadaEm, LocalDateTime decididaEm,
                              String codigoPublico, LocalDateTime visualizadaEm, LocalDateTime aceitaClienteEm) {
    }

    /** O que o cliente vê no link (sem dados internos). */
    public record PropostaPublica(String numero, String loja, String endereco, String whatsappLoja, String cliente, String titulo, List<ItemDto> itens,
                                  BigDecimal total, LocalDate validade, String observacoes, String situacao, boolean aceitaPeloCliente) {
    }

    public record DecisaoPublica(boolean aceitar) {
    }

    private final PropostaRepository repo;
    private final PropostaItemRepository itens;
    private final ProdutoRepository produtos;
    private final ClienteRepository clientes;
    private final VendaController vendas;
    private final Clock clock;
    private final br.com.marcoslab.lojasandrade.loja.LojaRepository lojas;

    public PropostaController(PropostaRepository repo, PropostaItemRepository itens, ProdutoRepository produtos, ClienteRepository clientes,
                              VendaController vendas, Clock clock, br.com.marcoslab.lojasandrade.loja.LojaRepository lojas) {
        this.lojas = lojas;
        this.repo = repo;
        this.itens = itens;
        this.produtos = produtos;
        this.clientes = clientes;
        this.vendas = vendas;
        this.clock = clock;
    }

    @GetMapping("/api/propostas")
    @Transactional(readOnly = true)
    public List<PropostaDto> listar() {
        return dtos(repo.findTop300ByOrderByIdDesc());
    }

    @PostMapping("/api/propostas")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public PropostaDto criar(@Valid @RequestBody PropostaEntrada d, Authentication quem) {
        Proposta p = new Proposta();
        p.criadaPor = quem == null ? null : quem.getName();
        return salvar(p, d);
    }

    @PutMapping("/api/propostas/{id}")
    @Transactional
    public PropostaDto editar(@PathVariable Long id, @Valid @RequestBody PropostaEntrada d) {
        Proposta p = aberta(id);
        itens.deleteByPropostaId(id);
        return salvar(p, d);
    }

    @PostMapping("/api/propostas/{id}/recusar")
    @Transactional
    public PropostaDto recusar(@PathVariable Long id) {
        Proposta p = aberta(id);
        p.situacao = Situacao.RECUSADA.name();
        p.decididaEm = LocalDateTime.now(clock);
        return dtos(List.of(repo.save(p))).get(0);
    }

    /** Cliente aceitou: registra o pedido de venda com os itens da proposta e liga os dois. */
    @PostMapping("/api/propostas/{id}/converter")
    @Transactional
    public PropostaDto converter(@PathVariable Long id, @Valid @RequestBody Conversao c) {
        Proposta p = abertaParaConverter(id);
        List<VendaController.ItemDto> lista = itens.findByPropostaIdIn(List.of(id)).stream()
                .map(i -> new VendaController.ItemDto(i.produtoId, i.qtd, null)).toList();
        var venda = vendas.vender(new VendaController.VendaDto(p.clienteId, c.unidadeId(), c.formaPagamento(), lista));
        p.situacao = Situacao.ACEITA.name();
        p.vendaId = venda.id();
        p.decididaEm = LocalDateTime.now(clock);
        return dtos(List.of(repo.save(p))).get(0);
    }

    @DeleteMapping("/api/propostas/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    public void excluir(@PathVariable Long id) {
        Proposta p = aberta(id);
        itens.deleteByPropostaId(id);
        repo.delete(p);
    }

    /** Link do cliente: marca a primeira visualização. */
    @GetMapping("/api/publico/proposta/{codigo}")
    @Transactional
    public PropostaPublica publica(@org.springframework.web.bind.annotation.PathVariable String codigo) {
        Proposta p = porCodigo(codigo);
        if (p.visualizadaEm == null) {
            p.visualizadaEm = LocalDateTime.now(clock);
            repo.save(p);
        }
        return publica(p);
    }

    /** O cliente aceita (a equipe gera o pedido) ou recusa pelo link. */
    @PostMapping("/api/publico/proposta/{codigo}/decisao")
    @Transactional
    public PropostaPublica decidirPublico(@org.springframework.web.bind.annotation.PathVariable String codigo, @RequestBody DecisaoPublica d) {
        Proposta p = porCodigo(codigo);
        if (p.situacao() != Situacao.ABERTA || p.aceitaClienteEm != null) throw new Erros.Conflito("Essa proposta já foi respondida.");
        if (p.validade != null && p.validade.isBefore(LocalDate.now(clock))) throw new Erros.Conflito("Essa proposta venceu. Fale com a loja para uma nova.");
        if (d.aceitar()) {
            p.aceitaClienteEm = LocalDateTime.now(clock);
        } else {
            p.situacao = Situacao.RECUSADA.name();
            p.decididaEm = LocalDateTime.now(clock);
        }
        return publica(repo.save(p));
    }

    private Proposta porCodigo(String codigo) {
        return repo.findByCodigoPublico(codigo).orElseThrow(() -> new Erros.NaoEncontrado("Proposta não encontrada."));
    }

    private PropostaPublica publica(Proposta p) {
        PropostaDto d = dtos(List.of(p)).get(0);
        var l = lojas.findById(1L).orElse(null);
        String situacao = p.situacao() != Situacao.ABERTA ? p.situacao().name()
                : p.validade != null && p.validade.isBefore(LocalDate.now(clock)) ? "VENCIDA" : "ABERTA";
        String cliente = d.clienteNome() == null ? null : d.clienteNome().strip().split("\\s+")[0];
        return new PropostaPublica(d.numero(), l == null ? null : l.getNome(), l == null ? null : l.getEndereco(), l == null ? null : l.getWhatsapp(),
                cliente, d.titulo(), d.itens(), d.total(), d.validade(), d.observacoes(), situacao, p.aceitaClienteEm != null);
    }

    private Proposta aberta(Long id) {
        Proposta p = repo.findById(id).orElseThrow(() -> new Erros.NaoEncontrado("Proposta não encontrada."));
        if (p.situacao() != Situacao.ABERTA) throw new Erros.Conflito("A proposta já foi " + (p.situacao() == Situacao.ACEITA ? "aceita" : "recusada") + ".");
        return p;
    }

    private Proposta abertaParaConverter(Long id) {
        Proposta p = repo.findWithLockById(id).orElseThrow(() -> new Erros.NaoEncontrado("Proposta não encontrada."));
        if (p.situacao() != Situacao.ABERTA) throw new Erros.Conflito("A proposta já foi " + (p.situacao() == Situacao.ACEITA ? "aceita" : "recusada") + ".");
        return p;
    }

    private PropostaDto salvar(Proposta p, PropostaEntrada d) {
        if (!clientes.existsById(d.clienteId())) throw new Erros.NaoEncontrado("Cliente não encontrado.");
        p.clienteId = d.clienteId();
        p.titulo = d.titulo().trim();
        p.validade = d.validade();
        p.observacoes = d.observacoes() == null || d.observacoes().isBlank() ? null : d.observacoes().trim();
        if (p.codigoPublico == null) p.codigoPublico = br.com.marcoslab.lojasandrade.ordem.CodigoPublico.novo();
        p = repo.save(p);
        for (ItemEntrada i : d.itens()) {
            Produto pr = produtos.findById(i.produtoId()).orElseThrow(() -> new Erros.NaoEncontrado("Produto não encontrado."));
            PropostaItem it = new PropostaItem();
            it.propostaId = p.id;
            it.produtoId = pr.getId();
            it.qtd = i.qtd();
            it.precoUnit = pr.getPreco();
            itens.save(it);
        }
        return dtos(List.of(p)).get(0);
    }

    private List<PropostaDto> dtos(List<Proposta> ps) {
        Map<Long, List<PropostaItem>> porProposta = new HashMap<>();
        itens.findByPropostaIdIn(ps.stream().map(p -> p.id).toList()).forEach(i -> porProposta.computeIfAbsent(i.propostaId, k -> new java.util.ArrayList<>()).add(i));
        Map<Long, String> nomesProduto = new HashMap<>();
        produtos.findAllById(porProposta.values().stream().flatMap(List::stream).map(i -> i.produtoId).distinct().toList())
                .forEach(pr -> nomesProduto.put(pr.getId(), pr.getNome()));
        Map<Long, br.com.marcoslab.lojasandrade.cliente.Cliente> cls = new HashMap<>();
        clientes.findAllById(ps.stream().map(p -> p.clienteId).distinct().toList()).forEach(c -> cls.put(c.getId(), c));
        return ps.stream().map(p -> {
            List<ItemDto> its = porProposta.getOrDefault(p.id, List.of()).stream()
                    .map(i -> new ItemDto(i.produtoId, nomesProduto.getOrDefault(i.produtoId, "Produto #" + i.produtoId), i.qtd, i.precoUnit)).toList();
            BigDecimal total = its.stream().map(i -> i.precoUnit().multiply(BigDecimal.valueOf(i.qtd()))).reduce(BigDecimal.ZERO, BigDecimal::add);
            var c = cls.get(p.clienteId);
            return new PropostaDto(p.id, String.format("PROP-%05d", p.id), p.clienteId, c == null ? null : c.getNome(), c == null ? null : c.getWhatsapp(),
                    p.titulo, p.situacao(), p.validade, p.observacoes, p.vendaId, total, its, p.criadaPor, p.criadaEm, p.decididaEm,
                    p.codigoPublico, p.visualizadaEm, p.aceitaClienteEm);
        }).toList();
    }
}
