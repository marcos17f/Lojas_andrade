package br.com.marcoslab.lojasandrade.meta;

import br.com.marcoslab.lojasandrade.erro.Erros;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

/** Metas do mês, uma por indicador. O progresso é calculado no painel com os números que ele já tem (vendas, OS, financeiro). Só o dono. */
@RestController
public class MetaController {

    public enum Indicador { FATURAMENTO, VENDAS_VALOR, VENDAS_QTD, OS_FATURAMENTO, APROVACAO }

    @Entity
    @Table(name = "meta")
    public static class Meta {
        @Id
        @GeneratedValue(strategy = GenerationType.IDENTITY)
        private Long id;
        @Column(nullable = false)
        private String mes;
        @Column(nullable = false)
        private String indicador;
        @Column(nullable = false)
        private BigDecimal alvo;
        /** vazio = meta da loja toda */
        @Column(nullable = false)
        private String responsavel = "";
        @Column(name = "criada_em", nullable = false)
        private LocalDateTime criadaEm = LocalDateTime.now();

        public Long getId() { return id; }
        public String getMes() { return mes; }
        public Indicador getIndicador() { return Indicador.valueOf(indicador); }
        public BigDecimal getAlvo() { return alvo; }
        public String getResponsavel() { return responsavel; }
    }

    public interface MetaRepository extends JpaRepository<Meta, Long> {
        List<Meta> findByMesOrderByIdAsc(String mes);

        Optional<Meta> findByMesAndIndicadorAndResponsavel(String mes, String indicador, String responsavel);
    }

    /** responsavel null = meta da loja toda. */
    public record MetaDto(Long id, String mes, Indicador indicador, BigDecimal alvo, String responsavel) {
        static MetaDto de(Meta m) {
            return new MetaDto(m.getId(), m.getMes(), m.getIndicador(), m.getAlvo(), m.getResponsavel().isEmpty() ? null : m.getResponsavel());
        }
    }

    public record MetaEntrada(@NotNull @Pattern(regexp = "\\d{4}-(0[1-9]|1[0-2])") String mes, @NotNull Indicador indicador,
                              @NotNull @DecimalMin("0.01") BigDecimal alvo, @jakarta.validation.constraints.Size(max = 80) String responsavel) {
    }

    /** Por pessoa só vale o que dá para atribuir a alguém: vendas (quem registrou) e OS entregues (técnico). */
    static final java.util.Set<Indicador> POR_PESSOA = java.util.EnumSet.of(Indicador.VENDAS_VALOR, Indicador.VENDAS_QTD, Indicador.OS_FATURAMENTO);

    private final MetaRepository repo;

    public MetaController(MetaRepository repo) {
        this.repo = repo;
    }

    @GetMapping("/api/metas")
    public List<MetaDto> listar(@RequestParam String mes) {
        return repo.findByMesOrderByIdAsc(mes).stream().map(MetaDto::de).toList();
    }

    /** Cria ou troca o alvo da meta daquele indicador no mês. */
    @PutMapping("/api/metas")
    public MetaDto definir(@Valid @RequestBody MetaEntrada d) {
        if (d.indicador() == Indicador.APROVACAO && d.alvo().compareTo(BigDecimal.valueOf(100)) > 0) {
            throw new Erros.Validacao(java.util.Map.of("alvo", "A taxa de aprovação vai até 100%."));
        }
        String resp = d.responsavel() == null ? "" : d.responsavel().strip();
        if (!resp.isEmpty() && !POR_PESSOA.contains(d.indicador())) {
            throw new Erros.Validacao(java.util.Map.of("indicador", "Meta por pessoa só para vendas e faturamento da assistência."));
        }
        Meta m = repo.findByMesAndIndicadorAndResponsavel(d.mes(), d.indicador().name(), resp).orElseGet(Meta::new);
        m.responsavel = resp;
        m.mes = d.mes();
        m.indicador = d.indicador().name();
        m.alvo = d.alvo();
        return MetaDto.de(repo.save(m));
    }

    @DeleteMapping("/api/metas/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void excluir(@PathVariable Long id) {
        repo.delete(repo.findById(id).orElseThrow(() -> new Erros.NaoEncontrado("Meta não encontrada.")));
    }
}
