package br.com.marcoslab.lojasandrade.produto;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.math.BigDecimal;

@Entity
@Table(name = "produto")
public class Produto {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(nullable = false)
    private String nome;
    @Column(name = "categoria_id", nullable = false)
    private Long categoriaId;
    @Column(nullable = false)
    private BigDecimal preco;
    @Column(name = "foto_url")
    private String fotoUrl;
    @Column(nullable = false)
    private boolean ativo = true;
    @Column(nullable = false)
    private boolean publicado = true;
    /** Preço de custo; só o painel vê (o catálogo público não leva). */
    private BigDecimal custo;
    @jakarta.persistence.Column(name = "estoque_minimo")
    private Integer estoqueMinimo;

    public Long getId() { return id; }
    public String getNome() { return nome; }
    public void setNome(String v) { nome = v; }
    public Long getCategoriaId() { return categoriaId; }
    public void setCategoriaId(Long v) { categoriaId = v; }
    public BigDecimal getPreco() { return preco; }
    public void setPreco(BigDecimal v) { preco = v; }
    public String getFotoUrl() { return fotoUrl; }
    public void setFotoUrl(String v) { fotoUrl = v; }
    public boolean isAtivo() { return ativo; }
    public void setAtivo(boolean v) { ativo = v; }
    public boolean isPublicado() { return publicado; }
    public BigDecimal getCusto() { return custo; }
    public void setCusto(BigDecimal v) { custo = v; }
    public Integer getEstoqueMinimo() { return estoqueMinimo; }
    public void setEstoqueMinimo(Integer v) { estoqueMinimo = v; }
    public void setPublicado(boolean v) { publicado = v; }
}
