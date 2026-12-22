package br.com.marcoslab.lojasandrade.servico;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.math.BigDecimal;

/** Mão de obra cobrada nas ordens de serviço (ex.: troca de tela), com preço, prazo e garantia padrão. */
@Entity
@Table(name = "servico")
public class Servico {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(nullable = false)
    private String nome;
    @Column(nullable = false)
    private BigDecimal preco;
    @Column(name = "prazo_dias", nullable = false)
    private int prazoDias = 1;
    @Column(name = "garantia_dias", nullable = false)
    private int garantiaDias = 90;
    @Column(nullable = false)
    private boolean ativo = true;

    public Long getId() { return id; }
    public String getNome() { return nome; }
    public void setNome(String v) { nome = v; }
    public BigDecimal getPreco() { return preco; }
    public void setPreco(BigDecimal v) { preco = v; }
    public int getPrazoDias() { return prazoDias; }
    public void setPrazoDias(int v) { prazoDias = v; }
    public int getGarantiaDias() { return garantiaDias; }
    public void setGarantiaDias(int v) { garantiaDias = v; }
    public boolean isAtivo() { return ativo; }
    public void setAtivo(boolean v) { ativo = v; }
}
