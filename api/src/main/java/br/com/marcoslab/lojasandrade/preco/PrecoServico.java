package br.com.marcoslab.lojasandrade.preco;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.math.BigDecimal;

/** Preço de um serviço para um modelo, geral ou de uma unidade. Valor fixo quando mínimo = máximo. */
@Entity
@Table(name = "preco_servico")
public class PrecoServico {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(nullable = false)
    private String servico;
    @Column(nullable = false)
    private String modelo;
    @Column(name = "unidade_id")
    private Long unidadeId;
    @Column(name = "valor_min", nullable = false)
    private BigDecimal valorMin;
    @Column(name = "valor_max", nullable = false)
    private BigDecimal valorMax;
    private String observacao;

    public Long getId() { return id; }
    public String getServico() { return servico; }
    public void setServico(String v) { servico = v; }
    public String getModelo() { return modelo; }
    public void setModelo(String v) { modelo = v; }
    public Long getUnidadeId() { return unidadeId; }
    public void setUnidadeId(Long v) { unidadeId = v; }
    public BigDecimal getValorMin() { return valorMin; }
    public void setValorMin(BigDecimal v) { valorMin = v; }
    public BigDecimal getValorMax() { return valorMax; }
    public void setValorMax(BigDecimal v) { valorMax = v; }
    public String getObservacao() { return observacao; }
    public void setObservacao(String v) { observacao = v; }
}
