package br.com.marcoslab.lojasandrade.ordem;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.math.BigDecimal;

/** Serviço ou peça cobrada numa ordem de serviço. */
@Entity
@Table(name = "item_ordem")
public class ItemOrdem {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "ordem_id", nullable = false)
    private Long ordemId;
    @Column(nullable = false)
    private String descricao;
    @Column(name = "categoria_id", nullable = false)
    private Long categoriaId;
    @Column(nullable = false)
    private BigDecimal valor;
    @Column(name = "dias_garantia")
    private Integer diasGarantia;
    /** Peça do estoque (nulo para serviço e para itens antigos): sai do estoque na entrega. */
    @Column(name = "produto_id")
    private Long produtoId;
    @Column(nullable = false)
    private int quantidade = 1;

    public ItemOrdem() {
    }

    public ItemOrdem(Long ordemId, String descricao, Long categoriaId, BigDecimal valor, Integer diasGarantia) {
        this.ordemId = ordemId;
        this.descricao = descricao;
        this.categoriaId = categoriaId;
        this.valor = valor;
        this.diasGarantia = diasGarantia;
    }

    public Long getId() { return id; }
    public Long getOrdemId() { return ordemId; }
    public String getDescricao() { return descricao; }
    public Long getCategoriaId() { return categoriaId; }
    public BigDecimal getValor() { return valor; }
    public Integer getDiasGarantia() { return diasGarantia; }
    public Long getProdutoId() { return produtoId; }
    public void setProdutoId(Long v) { produtoId = v; }
    public int getQuantidade() { return quantidade; }
    public void setQuantidade(int v) { quantidade = v; }
}
