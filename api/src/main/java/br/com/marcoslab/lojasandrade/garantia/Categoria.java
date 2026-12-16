package br.com.marcoslab.lojasandrade.garantia;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** Categoria de produto ou serviço e o prazo de garantia padrão dela, em dias (0 = sem garantia). */
@Entity
@Table(name = "categoria")
public class Categoria {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(nullable = false, unique = true)
    private String nome;
    @Column(name = "garantia_dias", nullable = false)
    private int garantiaDias;

    public Categoria() {
    }

    public Categoria(String nome, int garantiaDias) {
        this.nome = nome;
        this.garantiaDias = garantiaDias;
    }

    public Long getId() { return id; }
    public String getNome() { return nome; }
    public void setNome(String v) { nome = v; }
    public int getGarantiaDias() { return garantiaDias; }
    public void setGarantiaDias(int v) { garantiaDias = v; }
}
