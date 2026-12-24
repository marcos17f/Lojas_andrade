package br.com.marcoslab.lojasandrade.pagamento;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

/**
 * Link de pagamento e nota de serviço por provedor. Enquanto a loja não contratar um provedor, valem os simulados:
 * nada é cobrado nem emitido de verdade. Para ligar um provedor real, crie outro {@code @Component} da interface,
 * condicionado à credencial, como o {@code MetaEnviador}/{@code EvolutionEnviador}.
 */
public final class Provedores {

    private Provedores() {
    }

    public record LinkGerado(String provedor, String url, String situacao) {
    }

    public record NotaEmitida(String provedor, String numero, String situacao) {
    }

    public interface ProvedorPagamento {
        LinkGerado gerarLink(String referencia, BigDecimal valor, String descricao);
    }

    public interface ProvedorNota {
        NotaEmitida emitir(String referencia, BigDecimal valor, String descricao);
    }

    /** shortcut: sem provedor contratado; trocar por Mercado Pago/Asaas (pagamento) e NFE.io ou similar (nota) quando a loja contratar. */
    @Component
    public static class Simulado implements ProvedorPagamento, ProvedorNota {
        @Override
        public LinkGerado gerarLink(String referencia, BigDecimal valor, String descricao) {
            return new LinkGerado("SIMULADO", "https://pagamento.simulado/" + referencia + "/" + UUID.randomUUID(), "PENDENTE");
        }

        @Override
        public NotaEmitida emitir(String referencia, BigDecimal valor, String descricao) {
            return new NotaEmitida("SIMULADO", null, "SIMULADA");
        }
    }

    @Entity
    @Table(name = "link_pagamento")
    public static class LinkPagamento {
        @Id
        @GeneratedValue(strategy = GenerationType.IDENTITY)
        private Long id;
        @Column(name = "ordem_id", nullable = false)
        private Long ordemId;
        @Column(nullable = false)
        private String provedor;
        @Column(nullable = false)
        private String url;
        @Column(nullable = false)
        private BigDecimal valor;
        @Column(nullable = false)
        private String situacao;
        @Column(name = "criado_em", nullable = false)
        private LocalDateTime criadoEm = LocalDateTime.now();

        public LinkPagamento() {
        }

        public LinkPagamento(Long ordemId, LinkGerado l, BigDecimal valor) {
            this.ordemId = ordemId;
            this.provedor = l.provedor();
            this.url = l.url();
            this.valor = valor;
            this.situacao = l.situacao();
        }

        public Long getId() { return id; }
        public Long getOrdemId() { return ordemId; }
        public String getProvedor() { return provedor; }
        public String getUrl() { return url; }
        public BigDecimal getValor() { return valor; }
        public String getSituacao() { return situacao; }
        public LocalDateTime getCriadoEm() { return criadoEm; }
    }

    @Entity
    @Table(name = "nota_servico")
    public static class NotaServico {
        @Id
        @GeneratedValue(strategy = GenerationType.IDENTITY)
        private Long id;
        @Column(name = "ordem_id", nullable = false)
        private Long ordemId;
        @Column(nullable = false)
        private String provedor;
        private String numero;
        @Column(nullable = false)
        private String situacao;
        @Column(name = "criada_em", nullable = false)
        private LocalDateTime criadaEm = LocalDateTime.now();

        public NotaServico() {
        }

        public NotaServico(Long ordemId, NotaEmitida n) {
            this.ordemId = ordemId;
            this.provedor = n.provedor();
            this.numero = n.numero();
            this.situacao = n.situacao();
        }

        public Long getId() { return id; }
        public Long getOrdemId() { return ordemId; }
        public String getProvedor() { return provedor; }
        public String getNumero() { return numero; }
        public String getSituacao() { return situacao; }
        public LocalDateTime getCriadaEm() { return criadaEm; }
    }

    public interface LinkRepository extends JpaRepository<LinkPagamento, Long> {
        List<LinkPagamento> findByOrdemIdOrderByIdDesc(Long ordemId);
    }

    public interface NotaRepository extends JpaRepository<NotaServico, Long> {
        List<NotaServico> findByOrdemIdOrderByIdDesc(Long ordemId);

        List<NotaServico> findByOrdemIdIn(java.util.Collection<Long> ordemIds);
    }
}
