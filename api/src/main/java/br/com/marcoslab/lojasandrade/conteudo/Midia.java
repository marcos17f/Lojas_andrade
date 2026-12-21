package br.com.marcoslab.lojasandrade.conteudo;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** Imagem ou vídeo que a loja manda ao cliente. Sem unidade, vale para todas. */
@Entity
@Table(name = "midia")
public class Midia {

    public enum Finalidade { PROVA_SOCIAL, FACHADA, MAPA }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "unidade_id")
    private Long unidadeId;
    @Column(nullable = false)
    private String finalidade;
    @Column(nullable = false)
    private String url;
    private String legenda;

    public Long getId() { return id; }
    public Long getUnidadeId() { return unidadeId; }
    public void setUnidadeId(Long v) { unidadeId = v; }
    public Finalidade getFinalidade() { return Finalidade.valueOf(finalidade); }
    public void setFinalidade(Finalidade v) { finalidade = v.name(); }
    public String getUrl() { return url; }
    public void setUrl(String v) { url = v; }
    public String getLegenda() { return legenda; }
    public void setLegenda(String v) { legenda = v; }
}
