package br.com.marcoslab.lojasandrade.venda;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "venda")
public class Venda {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "cliente_id")
    private Long clienteId;
    @Column(name = "forma_pagamento", nullable = false)
    private String formaPagamento;
    @Column(nullable = false)
    private BigDecimal total;
    @Column(name = "criada_em", nullable = false)
    private LocalDateTime criadaEm = LocalDateTime.now();
    /** Código do link público do recibo. */
    @Column(name = "codigo_recibo")
    private String codigoRecibo;

    public LocalDateTime getCriadaEm() { return criadaEm; }
    public String getCodigoRecibo() { return codigoRecibo; }
    public void setCodigoRecibo(String v) { codigoRecibo = v; }

    public Long getId() { return id; }
    public Long getClienteId() { return clienteId; }
    public void setClienteId(Long v) { clienteId = v; }
    public String getFormaPagamento() { return formaPagamento; }
    public void setFormaPagamento(String v) { formaPagamento = v; }
    public BigDecimal getTotal() { return total; }
    public void setTotal(BigDecimal v) { total = v; }
}
