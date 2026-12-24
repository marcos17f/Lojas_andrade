package br.com.marcoslab.lojasandrade.cliente;

import br.com.marcoslab.lojasandrade.cliente.ClienteController.ClienteRepository;
import br.com.marcoslab.lojasandrade.erro.Erros;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** Contratos com clientes (manutenção, garantia estendida, locação...): vigência, valor mensal e o texto. */
@RestController
public class ContratoController {

    @Entity
    @Table(name = "contrato")
    public static class Contrato {
        @Id
        @GeneratedValue(strategy = GenerationType.IDENTITY)
        private Long id;
        @Column(name = "cliente_id", nullable = false)
        private Long clienteId;
        @Column(nullable = false)
        private String titulo;
        @Column(nullable = false)
        private String tipo;
        @Column(name = "valor_mensal")
        private BigDecimal valorMensal;
        @Column(nullable = false)
        private LocalDate inicio;
        private LocalDate fim;
        @Column(nullable = false)
        private boolean cancelado;
        private String texto;
        @Column(name = "criada_em", nullable = false)
        private LocalDateTime criadaEm = LocalDateTime.now();
    }

    public interface ContratoRepository extends JpaRepository<Contrato, Long> {
    }

    public record ContratoEntrada(@NotNull Long clienteId, @NotBlank @Size(max = 120) String titulo,
                                  @NotNull @Pattern(regexp = "Manutenção|Garantia estendida|Locação|Assistência mensal|Outro") String tipo,
                                  @DecimalMin("0.00") BigDecimal valorMensal, @NotNull LocalDate inicio, LocalDate fim, @Size(max = 4000) String texto) {
    }

    public record ContratoDto(Long id, String numero, Long clienteId, String clienteNome, String titulo, String tipo, BigDecimal valorMensal,
                              LocalDate inicio, LocalDate fim, boolean cancelado, String texto, LocalDateTime criadaEm) {
    }

    private final ContratoRepository repo;
    private final ClienteRepository clientes;

    public ContratoController(ContratoRepository repo, ClienteRepository clientes) {
        this.repo = repo;
        this.clientes = clientes;
    }

    @GetMapping("/api/contratos")
    public List<ContratoDto> listar() {
        List<Contrato> cs = repo.findAll(org.springframework.data.domain.Sort.by(org.springframework.data.domain.Sort.Direction.DESC, "id"));
        Map<Long, String> nomes = new HashMap<>();
        clientes.findAllById(cs.stream().map(c -> c.clienteId).distinct().toList()).forEach(c -> nomes.put(c.getId(), c.getNome()));
        return cs.stream().map(c -> dto(c, nomes.get(c.clienteId))).toList();
    }

    @PostMapping("/api/contratos")
    @ResponseStatus(HttpStatus.CREATED)
    public ContratoDto criar(@Valid @RequestBody ContratoEntrada d) {
        return salvar(new Contrato(), d);
    }

    @PutMapping("/api/contratos/{id}")
    public ContratoDto editar(@PathVariable Long id, @Valid @RequestBody ContratoEntrada d) {
        return salvar(achar(id), d);
    }

    /** Cancela (ou reativa) o contrato. */
    @PostMapping("/api/contratos/{id}/cancelar")
    public ContratoDto cancelar(@PathVariable Long id, @RequestParam(defaultValue = "true") boolean cancelado) {
        Contrato c = achar(id);
        c.cancelado = cancelado;
        return dto(repo.save(c), nome(c.clienteId));
    }

    private Contrato achar(Long id) {
        return repo.findById(id).orElseThrow(() -> new Erros.NaoEncontrado("Contrato não encontrado."));
    }

    private ContratoDto salvar(Contrato c, ContratoEntrada d) {
        if (!clientes.existsById(d.clienteId())) throw new Erros.NaoEncontrado("Cliente não encontrado.");
        if (d.fim() != null && d.fim().isBefore(d.inicio())) throw new Erros.Validacao(Map.of("fim", "O fim não pode ser antes do início."));
        c.clienteId = d.clienteId();
        c.titulo = d.titulo().trim();
        c.tipo = d.tipo();
        c.valorMensal = d.valorMensal();
        c.inicio = d.inicio();
        c.fim = d.fim();
        c.texto = d.texto() == null || d.texto().isBlank() ? null : d.texto().strip();
        return dto(repo.save(c), nome(d.clienteId()));
    }

    private String nome(Long clienteId) {
        return clientes.findById(clienteId).map(Cliente::getNome).orElse(null);
    }

    private static ContratoDto dto(Contrato c, String clienteNome) {
        return new ContratoDto(c.id, String.format("CT-%05d", c.id), c.clienteId, clienteNome, c.titulo, c.tipo, c.valorMensal, c.inicio, c.fim,
                c.cancelado, c.texto, c.criadaEm);
    }
}
