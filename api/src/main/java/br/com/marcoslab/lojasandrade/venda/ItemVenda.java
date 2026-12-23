package br.com.marcoslab.lojasandrade.venda;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.math.BigDecimal;

@Entity
@Table(name = "item_venda")
public class ItemVenda {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "venda_id", nullable = false)
    private Long vendaId;
    @Column(name = "produto_id", nullable = false)
    private Long produtoId;
    @Column(nullable = false)
    private int qtd;
    @Column(name = "preco_unit", nullable = false)
    private BigDecimal precoUnit;
    @Column(name = "dias_garantia")
    private Integer diasGarantia;
    @Column(name = "custo_unit")
    private BigDecimal custoUnit;

    public ItemVenda() {
    }

    public ItemVenda(Long vendaId, Long produtoId, int qtd, BigDecimal precoUnit, Integer diasGarantia) {
        this.vendaId = vendaId;
        this.produtoId = produtoId;
        this.qtd = qtd;
        this.precoUnit = precoUnit;
        this.diasGarantia = diasGarantia;
    }

    public ItemVenda(Long vendaId, Long produtoId, int qtd, BigDecimal precoUnit, Integer diasGarantia, BigDecimal custoUnit) {
        this(vendaId, produtoId, qtd, precoUnit, diasGarantia);
        this.custoUnit = custoUnit;
    }

    public Long getId() { return id; }
    public Long getVendaId() { return vendaId; }
    public Long getProdutoId() { return produtoId; }
    public int getQtd() { return qtd; }
    public BigDecimal getPrecoUnit() { return precoUnit; }
    public Integer getDiasGarantia() { return diasGarantia; }
    public BigDecimal getCustoUnit() { return custoUnit; }
}
