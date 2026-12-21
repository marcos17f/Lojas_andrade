package br.com.marcoslab.lojasandrade.conteudo;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** Conhecimento de manutenção por tipo de aparelho e defeito (causas comuns, o que costuma resolver, prazos típicos). */
@Entity
@Table(name = "artigo_tecnico")
public class ArtigoTecnico {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "tipo_aparelho", nullable = false)
    private String tipoAparelho;
    @Column(nullable = false)
    private String defeito;
    @Column(nullable = false)
    private String titulo;
    @Column(nullable = false)
    private String texto;

    public Long getId() { return id; }
    public String getTipoAparelho() { return tipoAparelho; }
    public void setTipoAparelho(String v) { tipoAparelho = v; }
    public String getDefeito() { return defeito; }
    public void setDefeito(String v) { defeito = v; }
    public String getTitulo() { return titulo; }
    public void setTitulo(String v) { titulo = v; }
    public String getTexto() { return texto; }
    public void setTexto(String v) { texto = v; }
}
