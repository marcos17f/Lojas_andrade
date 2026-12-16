package br.com.marcoslab.lojasandrade.financeiro;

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
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;

/** Entradas e saídas da loja. Venda e entrega de ordem de serviço lançam a entrada sozinhas; o resto é manual. */
@RestController
public class FinanceiroController {

    public enum Tipo { ENTRADA, SAIDA }

    @Entity
    @Table(name = "lancamento")
    public static class Lancamento {
        @Id
        @GeneratedValue(strategy = GenerationType.IDENTITY)
        private Long id;
        @Column(nullable = false)
        private String tipo;
        @Column(nullable = false)
        private String descricao;
        @Column(nullable = false)
        private BigDecimal valor;
        @Column(nullable = false)
        private LocalDate data;
        @Column(nullable = false)
        private String origem;
        @Column(name = "origem_id")
        private Long origemId;

        public Lancamento() {
        }

        Lancamento(Tipo tipo, String descricao, BigDecimal valor, LocalDate data, String origem, Long origemId) {
            this.tipo = tipo.name();
            this.descricao = descricao;
            this.valor = valor;
            this.data = data;
            this.origem = origem;
            this.origemId = origemId;
        }

        public Long getId() { return id; }
        public Tipo getTipo() { return Tipo.valueOf(tipo); }
        public String getDescricao() { return descricao; }
        public BigDecimal getValor() { return valor; }
        public LocalDate getData() { return data; }
        public String getOrigem() { return origem; }
        public Long getOrigemId() { return origemId; }
    }

    public interface LancamentoRepository extends JpaRepository<Lancamento, Long> {
        List<Lancamento> findByDataBetweenOrderByDataDesc(LocalDate de, LocalDate ate);
    }

    @Service
    public static class FinanceiroService {
        private final LancamentoRepository repo;
        private final Clock clock;

        public FinanceiroService(LancamentoRepository repo, Clock clock) {
            this.repo = repo;
            this.clock = clock;
        }

        /** Entrada automática de uma venda ({@code origem} VENDA) ou ordem de serviço (ORDEM), com a data de hoje. */
        public void registrarEntrada(String descricao, BigDecimal valor, String origem, Long origemId) {
            repo.save(new Lancamento(Tipo.ENTRADA, descricao, valor, LocalDate.now(clock), origem, origemId));
        }
    }

    public record LancamentoDto(Long id, @NotNull Tipo tipo, @NotBlank String descricao, @NotNull @DecimalMin("0.00") BigDecimal valor,
                                @NotNull LocalDate data, String origem, Long origemId) {
        static LancamentoDto de(Lancamento l) {
            return new LancamentoDto(l.getId(), l.getTipo(), l.getDescricao(), l.getValor(), l.getData(), l.getOrigem(), l.getOrigemId());
        }
    }

    public record Resumo(String mes, BigDecimal entradas, BigDecimal saidas, BigDecimal saldo) {
    }

    private final LancamentoRepository repo;

    public FinanceiroController(LancamentoRepository repo) {
        this.repo = repo;
    }

    @PostMapping("/api/financeiro/lancamentos")
    @ResponseStatus(HttpStatus.CREATED)
    public LancamentoDto lancar(@Valid @RequestBody LancamentoDto d) {
        return LancamentoDto.de(repo.save(new Lancamento(d.tipo(), d.descricao().trim(), d.valor(), d.data(), "MANUAL", null)));
    }

    @GetMapping("/api/financeiro/lancamentos")
    public List<LancamentoDto> lancamentos(@RequestParam String mes) {
        YearMonth m = YearMonth.parse(mes);
        return repo.findByDataBetweenOrderByDataDesc(m.atDay(1), m.atEndOfMonth()).stream().map(LancamentoDto::de).toList();
    }

    @GetMapping("/api/financeiro/resumo")
    public Resumo resumo(@RequestParam String mes) {
        YearMonth m = YearMonth.parse(mes);
        List<Lancamento> lista = repo.findByDataBetweenOrderByDataDesc(m.atDay(1), m.atEndOfMonth());
        BigDecimal entradas = lista.stream().filter(l -> l.getTipo() == Tipo.ENTRADA).map(Lancamento::getValor).reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal saidas = lista.stream().filter(l -> l.getTipo() == Tipo.SAIDA).map(Lancamento::getValor).reduce(BigDecimal.ZERO, BigDecimal::add);
        return new Resumo(mes, entradas, saidas, entradas.subtract(saidas));
    }
}
