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
import jakarta.persistence.LockModeType;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

/** Venda rápida: película e acessório entram sem cliente; o que tem garantia exige cliente. */
@RestController
public class VendaController {

    public interface VendaRepository extends JpaRepository<Venda, Long> {
        java.util.Optional<Venda> findByCodigoRecibo(String codigo);
        List<Venda> findTop500ByCriadaEmBetweenOrderByIdDesc(java.time.LocalDateTime de, java.time.LocalDateTime ate);

        /** Vendas de um período [de, ate), sem limite: para somar o faturamento do mês. */
        List<Venda> findByCriadaEmGreaterThanEqualAndCriadaEmLessThan(java.time.LocalDateTime de, java.time.LocalDateTime ate);

        @Lock(LockModeType.PESSIMISTIC_WRITE)
        @Query("select v from Venda v where v.id = :id")
        java.util.Optional<Venda> findByIdParaAtualizar(@Param("id") Long id);
    }

    public interface ItemVendaRepository extends JpaRepository<ItemVenda, Long> {
        List<ItemVenda> findByVendaId(Long vendaId);
        List<ItemVenda> findByVendaIdIn(java.util.Collection<Long> vendaIds);

        /** Custo dos itens vendidos no período (itens sem custo cadastrado contam zero). */
        @org.springframework.data.jpa.repository.Query("select coalesce(sum(i.qtd * i.custoUnit), 0) from ItemVenda i, Venda v where v.id = i.vendaId and v.criadaEm >= :de and v.criadaEm < :ate and v.situacao <> 'CANCELADA' and i.custoUnit is not null")
        BigDecimal custoNoPeriodo(@org.springframework.data.repository.query.Param("de") java.time.LocalDateTime de, @org.springframework.data.repository.query.Param("ate") java.time.LocalDateTime ate);

        /** Valor vendido no período só dos itens que têm custo (base do lucro bruto). */
        @org.springframework.data.jpa.repository.Query("select coalesce(sum(i.qtd * i.precoUnit), 0) from ItemVenda i, Venda v where v.id = i.vendaId and v.criadaEm >= :de and v.criadaEm < :ate and v.situacao <> 'CANCELADA' and i.custoUnit is not null")
        BigDecimal vendidoComCusto(@org.springframework.data.repository.query.Param("de") java.time.LocalDateTime de, @org.springframework.data.repository.query.Param("ate") java.time.LocalDateTime ate);
    }

    public record ItemResumo(String nome, int qtd, BigDecimal precoUnit) {
    }

    public record VendaResumo(Long id, java.time.LocalDateTime criadaEm, Long clienteId, String clienteNome, String formaPagamento,
                              BigDecimal total, List<ItemResumo> itens, String codigoRecibo, String situacao, java.time.LocalDateTime canceladaEm,
                              String motivoCancelamento, Long unidadeId, String vendedor) {
    }

    public record Cancelamento(@jakarta.validation.constraints.NotBlank @jakarta.validation.constraints.Size(max = 200) String motivo) {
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
    private final br.com.marcoslab.lojasandrade.equipe.Perfil.PerfilRepository perfis;
    private final br.com.marcoslab.lojasandrade.equipe.EquipeController.UsuarioRepository usuarios;

    /** Nome de quem está logado, como aparece na equipe (perfil, cadastro ou o dono). */
    private String quemVende() {
        var a = org.springframework.security.core.context.SecurityContextHolder.getContext().getAuthentication();
        if (a == null || a.getName() == null) return null;
        return perfis.findById(a.getName()).map(br.com.marcoslab.lojasandrade.equipe.Perfil::getNome).filter(n -> n != null && !n.isBlank())
                .orElseGet(() -> usuarios.findByLogin(a.getName()).map(br.com.marcoslab.lojasandrade.equipe.Usuario::getNome).orElse("Dono da loja"));
    }

    public VendaController(VendaRepository vendas, ItemVendaRepository itens, ProdutoRepository produtos,
                           CategoriaRepository categorias, ClienteRepository clientes, GarantiaService garantias, Clock clock,
                           FinanceiroService financeiro, EstoqueService estoque, UnidadeRepository unidades,
                           br.com.marcoslab.lojasandrade.equipe.Perfil.PerfilRepository perfis,
                           br.com.marcoslab.lojasandrade.equipe.EquipeController.UsuarioRepository usuarios) {
        this.perfis = perfis;
        this.usuarios = usuarios;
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

    /** Pedidos de venda do período (padrão: últimos 30 dias), do mais novo ao mais antigo, até 500. */
    @GetMapping("/api/vendas")
    @Transactional(readOnly = true)
    public List<VendaResumo> listar(@RequestParam(required = false) LocalDate de, @RequestParam(required = false) LocalDate ate) {
        LocalDate fim = ate != null ? ate : LocalDate.now(clock);
        LocalDate ini = de != null ? de : fim.minusDays(30);
        List<Venda> lista = vendas.findTop500ByCriadaEmBetweenOrderByIdDesc(ini.atStartOfDay(), fim.plusDays(1).atStartOfDay());
        var porVenda = itens.findByVendaIdIn(lista.stream().map(Venda::getId).toList()).stream()
                .collect(java.util.stream.Collectors.groupingBy(ItemVenda::getVendaId));
        var nomes = new java.util.HashMap<Long, String>();
        produtos.findAllById(porVenda.values().stream().flatMap(List::stream).map(ItemVenda::getProdutoId).distinct().toList())
                .forEach(p -> nomes.put(p.getId(), p.getNome()));
        var clientesNome = new java.util.HashMap<Long, String>();
        clientes.findAllById(lista.stream().map(Venda::getClienteId).filter(java.util.Objects::nonNull).distinct().toList())
                .forEach(c -> clientesNome.put(c.getId(), c.getNome()));
        return lista.stream().map(v -> new VendaResumo(v.getId(), v.getCriadaEm(), v.getClienteId(), clientesNome.get(v.getClienteId()),
                v.getFormaPagamento(), v.getTotal(),
                porVenda.getOrDefault(v.getId(), List.of()).stream()
                        .map(i -> new ItemResumo(nomes.getOrDefault(i.getProdutoId(), "Produto #" + i.getProdutoId()), i.getQtd(), i.getPrecoUnit())).toList(),
                v.getCodigoRecibo(), v.getSituacao(), v.getCanceladaEm(), v.getMotivoCancelamento(), v.getUnidadeId(), v.getVendedor())).toList();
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
        v.setUnidadeId(d.unidadeId());
        v.setVendedor(quemVende());
        v = vendas.save(v);

        BigDecimal total = BigDecimal.ZERO;
        List<GarantiaGerada> geradas = new ArrayList<>();
        LocalDate hoje = LocalDate.now(clock);
        List<ItemDto> ordenados = d.itens().stream().sorted(Comparator.comparing(ItemDto::produtoId)).toList();
        for (ItemDto i : ordenados) {
            Produto p = produtos.findById(i.produtoId()).orElseThrow(() -> new Erros.NaoEncontrado("Produto não encontrado."));
            Categoria c = categorias.findById(p.getCategoriaId()).orElseThrow();
            estoque.baixar(p.getId(), d.unidadeId(), i.qtd(), "Venda #" + v.getId());
            itens.save(new ItemVenda(v.getId(), p.getId(), i.qtd(), p.getPreco(), i.diasGarantia(), p.getCusto()));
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

    /**
     * Cancelar a venda: as peças voltam ao estoque da loja (no histórico), o valor sai do caixa como estorno e as garantias geradas acabam
     * (o cliente não recebe lembrete de garantia de venda cancelada). Venda já cancelada dá 409.
     */
    @org.springframework.web.bind.annotation.PostMapping("/api/vendas/{id}/cancelar")
    @Transactional
    public VendaResumo cancelar(@org.springframework.web.bind.annotation.PathVariable Long id, @Valid @RequestBody Cancelamento d,
                                org.springframework.security.core.Authentication quem) {
        Venda v = vendas.findByIdParaAtualizar(id).orElseThrow(() -> new Erros.NaoEncontrado("Venda não encontrada."));
        if ("CANCELADA".equals(v.getSituacao())) throw new Erros.Conflito("Esta venda já foi cancelada.");
        String ref = "Cancelamento da venda #" + v.getId();
        List<ItemVenda> itensOrdenados = itens.findByVendaIdIn(List.of(v.getId())).stream().sorted(Comparator.comparing(ItemVenda::getProdutoId)).toList();
        for (ItemVenda i : itensOrdenados) estoque.devolver(i.getProdutoId(), v.getUnidadeId(), i.getQtd(), ref, quem.getName());
        financeiro.registrarSaida("Estorno da venda #" + v.getId(), v.getTotal(), "VENDA", v.getId());
        garantias.encerrar(Garantia.Origem.VENDA, v.getId(), LocalDate.now(clock));
        v.setSituacao("CANCELADA");
        v.setCanceladaEm(LocalDateTime.now(clock));
        v.setMotivoCancelamento(d.motivo().strip());
        vendas.save(v);
        LocalDate dia = v.getCriadaEm().toLocalDate();
        return listar(dia, dia).stream().filter(r -> r.id().equals(v.getId())).findFirst().orElseThrow();
    }
}
