package br.com.marcoslab.lojasandrade.produto;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "estoque_unidade")
public class EstoqueUnidade {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "produto_id", nullable = false)
    private Long produtoId;
    @Column(name = "unidade_id", nullable = false)
    private Long unidadeId;
    @Column(nullable = false)
    private int quantidade;

    public EstoqueUnidade() {
    }

    public EstoqueUnidade(Long produtoId, Long unidadeId, int quantidade) {
        this.produtoId = produtoId;
        this.unidadeId = unidadeId;
        this.quantidade = quantidade;
    }

    public Long getId() { return id; }
    public Long getProdutoId() { return produtoId; }
    public Long getUnidadeId() { return unidadeId; }
    public int getQuantidade() { return quantidade; }
    public void setQuantidade(int v) { quantidade = v; }
}
