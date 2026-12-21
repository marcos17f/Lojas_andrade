package br.com.marcoslab.lojasandrade.crm;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** Etapa do funil. */
@Entity
@Table(name = "coluna")
public class Coluna {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "funil_id", nullable = false)
    private Long funilId;
    @Column(nullable = false)
    private String nome;
    private String info;
    @Column(nullable = false)
    private int posicao;
    /** Cor da barra no topo da coluna (#rrggbb). */
    private String cor;
    /** Coluna de uma unidade específica (ex.: "Retirado em loja – Centro"). */
    @Column(name = "unidade_id")
    private Long unidadeId;

    public Long getId() { return id; }
    public Long getFunilId() { return funilId; }
    public void setFunilId(Long v) { funilId = v; }
    public String getNome() { return nome; }
    public void setNome(String v) { nome = v; }
    public String getInfo() { return info; }
    public void setInfo(String v) { info = v; }
    public String getCor() { return cor; }
    public void setCor(String v) { cor = v; }
    public Long getUnidadeId() { return unidadeId; }
    public void setUnidadeId(Long v) { unidadeId = v; }
    public int getPosicao() { return posicao; }
    public void setPosicao(int v) { posicao = v; }
}
