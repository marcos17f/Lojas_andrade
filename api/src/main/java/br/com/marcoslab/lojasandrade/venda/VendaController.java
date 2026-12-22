package br.com.marcoslab.lojasandrade.venda;

import br.com.marcoslab.lojasandrade.agenda.UnidadeController.UnidadeRepository;
import br.com.marcoslab.lojasandrade.cliente.ClienteController.ClienteRepository;
import br.com.marcoslab.lojasandrade.erro.Erros;
import br.com.marcoslab.lojasandrade.garantia.Categoria;
import br.com.marcoslab.lojasandrade.garantia.CategoriaController.CategoriaRepository;
import br.com.marcoslab.lojasandrade.financeiro.FinanceiroController.FinanceiroService;
import br.com.marcoslab.lojasandrade.garantia.Garantia;
import br.com.marcoslab.lojasandrade.garantia.GarantiaService;
import br.com.marcoslab.lojasandrade.produto.EstoqueService;
import br.com.marcoslab.lojasandrade.produto.Produto;
import br.com.marcoslab.lojasandrade.produto.ProdutoController.ProdutoRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

/** Venda rápida: película e acessório entram sem cliente; o que tem garantia exige cliente. */
@RestController
public class VendaController {

    public interface VendaRepository extends JpaRepository<Venda, Long> {
        java.util.Optional<Venda> findByCodigoRecibo(String codigo);
    }

    public interface ItemVendaRepository extends JpaRepository<ItemVenda, Long> {
        List<ItemVenda> findByVendaId(Long vendaId);
    }

    public record ItemDto(@NotNull Long produtoId, @Min(1) int qtd, @Min(0) Integer diasGarantia) {
    }

    public record VendaDto(Long clienteId, Long unidadeId, @NotBlank String formaPagamento, @NotEmpty @Valid List<ItemDto> itens) {
    }

    public record GarantiaGerada(String codigo, LocalDate fim) {
    }

    public record VendaResposta(Long id, BigDecimal total, List<GarantiaGerada> garantias, String codigoRecibo) {
    }

    private final VendaRepository vendas;
    private final ItemVendaRepository itens;
    private final ProdutoRepository produtos;
    private final CategoriaRepository categorias;
    private final ClienteRepository clientes;
    private final GarantiaService garantias;
    private final Clock clock;
    private final FinanceiroService financeiro;
    private final EstoqueService estoque;
    private final UnidadeRepository unidades;

    public VendaController(VendaRepository vendas, ItemVendaRepository itens, ProdutoRepository produtos,
                           CategoriaRepository categorias, ClienteRepository clientes, GarantiaService garantias, Clock clock,
                           FinanceiroService financeiro, EstoqueService estoque, UnidadeRepository unidades) {
        this.financeiro = financeiro;
        this.estoque = estoque;
        this.unidades = unidades;
        this.vendas = vendas;
        this.itens = itens;
        this.produtos = produtos;
        this.categorias = categorias;
        this.clientes = clientes;
        this.garantias = garantias;
        this.clock = clock;
    }

    @PostMapping("/api/vendas")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public VendaResposta vender(@Valid @RequestBody VendaDto d) {
        if (d.clienteId() != null && !clientes.existsById(d.clienteId())) {
            throw new Erros.NaoEncontrado("Cliente não encontrado.");
        }
        if (d.unidadeId() != null && !unidades.existsById(d.unidadeId())) {
            throw new Erros.NaoEncontrado("Unidade não encontrada.");
        }
        Venda v = new Venda();
        v.setClienteId(d.clienteId());
        v.setFormaPagamento(d.formaPagamento());
        v.setTotal(BigDecimal.ZERO);
        v.setCodigoRecibo(br.com.marcoslab.lojasandrade.ordem.CodigoPublico.novo());
        v = vendas.save(v);

        BigDecimal total = BigDecimal.ZERO;
        List<GarantiaGerada> geradas = new ArrayList<>();
        LocalDate hoje = LocalDate.now(clock);
        for (ItemDto i : d.itens()) {
            Produto p = produtos.findById(i.produtoId()).orElseThrow(() -> new Erros.NaoEncontrado("Produto não encontrado."));
            Categoria c = categorias.findById(p.getCategoriaId()).orElseThrow();
            estoque.baixar(p.getId(), d.unidadeId(), i.qtd());
            itens.save(new ItemVenda(v.getId(), p.getId(), i.qtd(), p.getPreco(), i.diasGarantia()));
            total = total.add(p.getPreco().multiply(BigDecimal.valueOf(i.qtd())));
            if (GarantiaService.prazoEfetivo(c, i.diasGarantia()) > 0) {
                if (d.clienteId() == null) {
                    throw new Erros.Validacao(java.util.Map.of("clienteId", "Informe o cliente: " + p.getNome() + " tem garantia."));
                }
                Garantia g = garantias.gerar(Garantia.Origem.VENDA, v.getId(), d.clienteId(), p.getNome(), c, hoje, i.diasGarantia());
                geradas.add(new GarantiaGerada(g.getCodigo(), g.getFim()));
            }
        }
        v.setTotal(total);
        vendas.save(v);
        financeiro.registrarEntrada("Venda #" + v.getId(), total, "VENDA", v.getId());
        return new VendaResposta(v.getId(), total, geradas, v.getCodigoRecibo());
    }
}
