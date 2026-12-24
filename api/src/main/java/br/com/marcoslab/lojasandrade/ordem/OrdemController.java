package br.com.marcoslab.lojasandrade.ordem;

import br.com.marcoslab.lojasandrade.cliente.Aparelho;
import br.com.marcoslab.lojasandrade.cliente.Cliente;
import br.com.marcoslab.lojasandrade.cliente.ClienteController.AparelhoRepository;
import br.com.marcoslab.lojasandrade.cliente.ClienteController.ClienteRepository;
import br.com.marcoslab.lojasandrade.erro.Erros;
import br.com.marcoslab.lojasandrade.garantia.CategoriaController.CategoriaRepository;
import br.com.marcoslab.lojasandrade.ordem.OrdemServico.Status;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

@RestController
public class OrdemController {

    public interface OrdemRepository extends JpaRepository<OrdemServico, Long> {
        List<OrdemServico> findByStatusAndEntregueEmBetweenOrderByEntregueEmDesc(String status, java.time.LocalDate de, java.time.LocalDate ate);
    }

    public interface ItemOrdemRepository extends JpaRepository<ItemOrdem, Long> {
        List<ItemOrdem> findByOrdemId(Long ordemId);

        List<ItemOrdem> findByOrdemIdIn(Collection<Long> ordemIds);
    }

    public record NovaOrdem(@NotNull Long clienteId, @NotNull Long aparelhoId, @NotBlank String defeito, Long unidadeId) {
    }

    public record NovoStatus(@NotNull Status status) {
    }

    public record NovoItem(@NotBlank String descricao, @NotNull Long categoriaId, @NotNull @DecimalMin("0.00") BigDecimal valor,
                           @Min(0) Integer diasGarantia) {
    }

    public record OrdemDto(Long id, String numero, boolean rascunho, Long clienteId, Long aparelhoId, String defeito, Status status,
                           BigDecimal total, LocalDate entregueEm, LocalDateTime situacaoDesde, String cliente, String aparelho, Long unidadeId,
                           String tecnico, LocalDate dataPrevista, LocalDateTime decididaEm, LocalDateTime dataTermino, LocalDateTime abertaEm,
                           String codigoRecibo) {
    }

    private final OrdemRepository ordens;
    private final ItemOrdemRepository itens;
    private final ClienteRepository clientes;
    private final AparelhoRepository aparelhos;
    private final CategoriaRepository categorias;
    private final OrdemCicloService ciclo;

    public OrdemController(OrdemRepository ordens, ItemOrdemRepository itens, ClienteRepository clientes, AparelhoRepository aparelhos,
                           CategoriaRepository categorias, OrdemCicloService ciclo) {
        this.ordens = ordens;
        this.itens = itens;
        this.clientes = clientes;
        this.aparelhos = aparelhos;
        this.categorias = categorias;
        this.ciclo = ciclo;
    }

    private static String descricao(Aparelho a) {
        return a == null ? null : (a.getMarca() + " " + a.getModelo()).trim();
    }

    private OrdemDto dto(OrdemServico o, BigDecimal total, Cliente c, Aparelho a) {
        return new OrdemDto(o.getId(), o.getNumero(), o.isRascunho(), o.getClienteId(), o.getAparelhoId(), o.getDefeito(), o.getStatus(),
                total, o.getEntregueEm(), o.getSituacaoDesde(), c == null ? null : c.getNome(), descricao(a), o.getUnidadeId(),
                o.getTecnico(), o.getDataPrevista(), o.getDecididaEm(), o.getDataTermino(), o.getAbertaEm(), o.getCodigoRecibo());
    }

    OrdemDto dto(OrdemServico o) {
        return dto(o, ciclo.totalDaOrdem(o.getId()), clientes.findById(o.getClienteId()).orElse(null), aparelhos.findById(o.getAparelhoId()).orElse(null));
    }

    @PostMapping("/api/ordens")
    @ResponseStatus(HttpStatus.CREATED)
    public OrdemDto abrir(@Valid @RequestBody NovaOrdem d) {
        if (!clientes.existsById(d.clienteId())) throw new Erros.NaoEncontrado("Cliente não encontrado.");
        var aparelho = aparelhos.findById(d.aparelhoId()).orElseThrow(() -> new Erros.NaoEncontrado("Aparelho não encontrado."));
        if (!aparelho.getClienteId().equals(d.clienteId())) throw new Erros.Conflito("Esse aparelho é de outro cliente.");
        OrdemServico o = new OrdemServico();
        o.setClienteId(d.clienteId());
        o.setAparelhoId(d.aparelhoId());
        o.setDefeito(d.defeito().trim());
        o.setUnidadeId(d.unidadeId());
        o.setCodigoPublico(CodigoPublico.novo());
        return dto(ordens.save(o));
    }

    @GetMapping("/api/ordens")
    public List<OrdemDto> listar() {
        List<OrdemServico> todas = ordens.findAll();
        if (todas.isEmpty()) return List.of();
        Map<Long, BigDecimal> totais = itens.findByOrdemIdIn(todas.stream().map(OrdemServico::getId).toList()).stream()
                .collect(Collectors.groupingBy(ItemOrdem::getOrdemId, Collectors.reducing(BigDecimal.ZERO, ItemOrdem::getValor, BigDecimal::add)));
        Map<Long, Cliente> cls = clientes.findAllById(todas.stream().map(OrdemServico::getClienteId).distinct().toList()).stream()
                .collect(Collectors.toMap(Cliente::getId, Function.identity()));
        Map<Long, Aparelho> aps = aparelhos.findAllById(todas.stream().map(OrdemServico::getAparelhoId).distinct().toList()).stream()
                .collect(Collectors.toMap(Aparelho::getId, Function.identity()));
        return todas.stream().map(o -> dto(o, totais.getOrDefault(o.getId(), BigDecimal.ZERO), cls.get(o.getClienteId()), aps.get(o.getAparelhoId()))).toList();
    }

    @PostMapping("/api/ordens/{id}/itens")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public OrdemDto adicionarItem(@PathVariable Long id, @Valid @RequestBody NovoItem d) {
        OrdemServico o = ciclo.buscar(id);
        if (o.getStatus() == Status.ENTREGUE) throw new Erros.Conflito("A ordem já foi entregue e não pode mais mudar.");
        if (!categorias.existsById(d.categoriaId())) throw new Erros.NaoEncontrado("Categoria não encontrada.");
        ciclo.efetivarSeRascunho(o);
        itens.save(new ItemOrdem(id, d.descricao().trim(), d.categoriaId(), d.valor(), d.diasGarantia()));
        return dto(o);
    }

    /** Muda a situação conforme a tabela de transições (ver {@link OrdemServico#PODE_IR}); entregar aqui não exige forma de pagamento. */
    @PutMapping("/api/ordens/{id}/status")
    public OrdemDto mudarStatus(@PathVariable Long id, @Valid @RequestBody NovoStatus d) {
        return dto(ciclo.mudarSituacao(id, d.status(), null));
    }
}
