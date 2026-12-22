package br.com.marcoslab.lojasandrade.ordem;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.math.BigDecimal;

/** Peça do estoque ou serviço dentro de uma opção do orçamento. */
@Entity
@Table(name = "item_opcao")
public class ItemOpcao {

    public enum Tipo { PECA, SERVICO }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "opcao_id", nullable = false)
    private Long opcaoId;
    @Column(nullable = false)
    private String tipo;
    @Column(name = "produto_id")
    private Long produtoId;
    @Column(name = "servico_id")
    private Long servicoId;
    @Column(nullable = false)
    private String descricao;
    @Column(nullable = false)
    private int quantidade;
    @Column(name = "valor_unitario", nullable = false)
    private BigDecimal valorUnitario;
    /** Desconto em reais sobre a linha (quantidade × valor). */
    @Column(nullable = false)
    private BigDecimal desconto = BigDecimal.ZERO;

    public ItemOpcao() {
    }

    public ItemOpcao(Long opcaoId, Tipo tipo, Long produtoId, Long servicoId, String descricao, int quantidade, BigDecimal valorUnitario) {
        this.opcaoId = opcaoId;
        this.tipo = tipo.name();
        this.produtoId = produtoId;
        this.servicoId = servicoId;
        this.descricao = descricao;
        this.quantidade = quantidade;
        this.valorUnitario = valorUnitario;
    }

    public Long getId() { return id; }
    public Long getOpcaoId() { return opcaoId; }
    public Tipo getTipo() { return Tipo.valueOf(tipo); }
    public Long getProdutoId() { return produtoId; }
    public Long getServicoId() { return servicoId; }
    public String getDescricao() { return descricao; }
    public int getQuantidade() { return quantidade; }
    public BigDecimal getValorUnitario() { return valorUnitario; }
    public BigDecimal getDesconto() { return desconto; }
    public void setDesconto(BigDecimal v) { desconto = v == null ? BigDecimal.ZERO : v; }

    public BigDecimal getTotal() {
        return valorUnitario.multiply(BigDecimal.valueOf(quantidade)).subtract(desconto).max(BigDecimal.ZERO);
    }
}
