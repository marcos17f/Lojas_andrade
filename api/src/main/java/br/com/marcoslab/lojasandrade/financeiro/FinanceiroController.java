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
import br.com.marcoslab.lojasandrade.erro.Erros;
import jakarta.validation.constraints.Size;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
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
import java.util.Map;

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
        @Column(nullable = false)
        private boolean pago = true;
        @Column(name = "pago_em")
        private LocalDate pagoEm;
        private String categoria;
        @Column(name = "forma_pagamento")
        private String formaPagamento;
        private String observacao;

        public Lancamento() {
        }

        Lancamento(Tipo tipo, String descricao, BigDecimal valor, LocalDate data, String origem, Long origemId) {
            this.tipo = tipo.name();
            this.descricao = descricao;
            this.valor = valor;
            this.data = data;
            this.origem = origem;
            this.origemId = origemId;
            this.pagoEm = data;
        }

        public Long getId() { return id; }
        public Tipo getTipo() { return Tipo.valueOf(tipo); }
        public String getDescricao() { return descricao; }
        public BigDecimal getValor() { return valor; }
        public LocalDate getData() { return data; }
        public String getOrigem() { return origem; }
        public Long getOrigemId() { return origemId; }
        public boolean isPago() { return pago; }
        public LocalDate getPagoEm() { return pagoEm; }
        public String getCategoria() { return categoria; }
        public String getFormaPagamento() { return formaPagamento; }
        public String getObservacao() { return observacao; }

        void preencher(LancamentoDto d, LocalDate hoje) {
            tipo = d.tipo().name();
            descricao = d.descricao().trim();
            valor = d.valor();
            data = d.data();
            pago = d.pago() == null || d.pago();
            pagoEm = pago ? (pagoEm != null ? pagoEm : (d.data().isAfter(hoje) ? hoje : d.data())) : null;
            categoria = vazioNulo(d.categoria());
            formaPagamento = vazioNulo(d.formaPagamento());
            observacao = vazioNulo(d.observacao());
        }

        void pagar(boolean v, LocalDate hoje) {
            pago = v;
            pagoEm = v ? hoje : null;
        }

        private static String vazioNulo(String s) {
            return s == null || s.isBlank() ? null : s.trim();
        }
    }

    public interface LancamentoRepository extends JpaRepository<Lancamento, Long> {
        List<Lancamento> findByDataBetweenOrderByDataDesc(LocalDate de, LocalDate ate);

        long countByPagoFalseAndDataBefore(LocalDate data);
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

        /** Saída automática (estorno de venda cancelada), com a data de hoje. */
        public void registrarSaida(String descricao, BigDecimal valor, String origem, Long origemId) {
            repo.save(new Lancamento(Tipo.SAIDA, descricao, valor, LocalDate.now(clock), origem, origemId));
        }
    }

    /** {@code data} é a data do lançamento (o vencimento, quando ainda não foi pago). {@code pago} nulo conta como pago. */
    public record LancamentoDto(Long id, @NotNull Tipo tipo, @NotBlank @Size(max = 200) String descricao,
                                @NotNull @DecimalMin("0.00") BigDecimal valor, @NotNull LocalDate data, String origem, Long origemId,
                                Boolean pago, LocalDate pagoEm, @Size(max = 60) String categoria,
                                @Size(max = 30) String formaPagamento, @Size(max = 500) String observacao) {
        static LancamentoDto de(Lancamento l) {
            return new LancamentoDto(l.getId(), l.getTipo(), l.getDescricao(), l.getValor(), l.getData(), l.getOrigem(), l.getOrigemId(),
                    l.isPago(), l.getPagoEm(), l.getCategoria(), l.getFormaPagamento(), l.getObservacao());
        }
    }

    /** Entradas e saídas já pagas no mês; a receber e a pagar em aberto no mês; atrasadas = em aberto vencidas (qualquer mês). */
    /** ... e o lucro bruto das vendas: valor dos itens com custo cadastrado menos o custo deles. */
    public record Resumo(String mes, BigDecimal entradas, BigDecimal saidas, BigDecimal saldo, BigDecimal aReceber, BigDecimal aPagar, long atrasadas,
                         BigDecimal vendidoComCusto, BigDecimal custoItens) {
    }

    private final LancamentoRepository repo;
    private final Clock clock;
    private final br.com.marcoslab.lojasandrade.venda.VendaController.ItemVendaRepository itensVenda;

    public FinanceiroController(LancamentoRepository repo, Clock clock, br.com.marcoslab.lojasandrade.venda.VendaController.ItemVendaRepository itensVenda) {
        this.repo = repo;
        this.clock = clock;
        this.itensVenda = itensVenda;
    }

    @PostMapping("/api/financeiro/lancamentos")
    @ResponseStatus(HttpStatus.CREATED)
    public LancamentoDto lancar(@Valid @RequestBody LancamentoDto d) {
        Lancamento l = new Lancamento(d.tipo(), d.descricao().trim(), d.valor(), d.data(), "MANUAL", null);
        l.preencher(d, LocalDate.now(clock));
        return LancamentoDto.de(repo.save(l));
    }

    /** Edita um lançamento manual (os de venda e OS vêm da origem e não mudam aqui). */
    @PutMapping("/api/financeiro/lancamentos/{id}")
    public LancamentoDto editar(@PathVariable Long id, @Valid @RequestBody LancamentoDto d) {
        Lancamento l = manual(id);
        l.preencher(d, LocalDate.now(clock));
        return LancamentoDto.de(repo.save(l));
    }

    @PostMapping("/api/financeiro/lancamentos/{id}/pagar")
    public LancamentoDto pagar(@PathVariable Long id, @RequestParam(defaultValue = "true") boolean pago) {
        Lancamento l = repo.findById(id).orElseThrow(() -> new Erros.NaoEncontrado("Lançamento não encontrado."));
        l.pagar(pago, LocalDate.now(clock));
        return LancamentoDto.de(repo.save(l));
    }

    @DeleteMapping("/api/financeiro/lancamentos/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void excluir(@PathVariable Long id) {
        repo.delete(manual(id));
    }

    private Lancamento manual(Long id) {
        Lancamento l = repo.findById(id).orElseThrow(() -> new Erros.NaoEncontrado("Lançamento não encontrado."));
        if (!"MANUAL".equals(l.getOrigem())) throw new Erros.Conflito("Lançamento de venda ou ordem de serviço: altere pela origem.");
        return l;
    }

    /** O mês ({@code mes=AAAA-MM}) ou um período livre ({@code de} e {@code ate}, para o filtro do dashboard). */
    private static LocalDate[] periodo(String mes, LocalDate de, LocalDate ate) {
        if (de != null && ate != null) {
            if (ate.isBefore(de) || de.plusDays(400).isBefore(ate)) throw new Erros.Validacao(Map.of("ate", "Período inválido (até 400 dias)."));
            return new LocalDate[]{de, ate};
        }
        if (mes == null) throw new Erros.Validacao(Map.of("mes", "Informe o mês ou o período."));
        YearMonth m = YearMonth.parse(mes);
        return new LocalDate[]{m.atDay(1), m.atEndOfMonth()};
    }

    @GetMapping("/api/financeiro/lancamentos")
    public List<LancamentoDto> lancamentos(@RequestParam(required = false) String mes,
                                           @RequestParam(required = false) @org.springframework.format.annotation.DateTimeFormat(iso = org.springframework.format.annotation.DateTimeFormat.ISO.DATE) LocalDate de,
                                           @RequestParam(required = false) @org.springframework.format.annotation.DateTimeFormat(iso = org.springframework.format.annotation.DateTimeFormat.ISO.DATE) LocalDate ate) {
        LocalDate[] p = periodo(mes, de, ate);
        return repo.findByDataBetweenOrderByDataDesc(p[0], p[1]).stream().map(LancamentoDto::de).toList();
    }

    @GetMapping("/api/financeiro/resumo")
    public Resumo resumo(@RequestParam(required = false) String mes,
                         @RequestParam(required = false) @org.springframework.format.annotation.DateTimeFormat(iso = org.springframework.format.annotation.DateTimeFormat.ISO.DATE) LocalDate de,
                         @RequestParam(required = false) @org.springframework.format.annotation.DateTimeFormat(iso = org.springframework.format.annotation.DateTimeFormat.ISO.DATE) LocalDate ate) {
        LocalDate[] p = periodo(mes, de, ate);
        List<Lancamento> lista = repo.findByDataBetweenOrderByDataDesc(p[0], p[1]);
        BigDecimal entradas = soma(lista, Tipo.ENTRADA, true);
        BigDecimal saidas = soma(lista, Tipo.SAIDA, true);
        java.time.LocalDateTime ini = p[0].atStartOfDay(), fim = p[1].plusDays(1).atStartOfDay();
        return new Resumo(mes != null ? mes : p[0] + "/" + p[1], entradas, saidas, entradas.subtract(saidas), soma(lista, Tipo.ENTRADA, false), soma(lista, Tipo.SAIDA, false),
                repo.countByPagoFalseAndDataBefore(LocalDate.now(clock)), itensVenda.vendidoComCusto(ini, fim), itensVenda.custoNoPeriodo(ini, fim));
    }

    private static BigDecimal soma(List<Lancamento> lista, Tipo tipo, boolean pago) {
        return lista.stream().filter(l -> l.getTipo() == tipo && l.isPago() == pago).map(Lancamento::getValor).reduce(BigDecimal.ZERO, BigDecimal::add);
    }
}
