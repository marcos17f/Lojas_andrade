package br.com.marcoslab.lojasandrade.agenda;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "unidade")
public class Unidade {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(nullable = false)
    private String nome;
    @Column(nullable = false)
    private String endereco;
    private String referencia;
    private String estacionamento;
    @Column(name = "mapa_url")
    private String mapaUrl;
    @Column(nullable = false)
    private boolean ativa = true;

    public Long getId() { return id; }
    public String getNome() { return nome; }
    public void setNome(String v) { nome = v; }
    public String getEndereco() { return endereco; }
    public void setEndereco(String v) { endereco = v; }
    public String getReferencia() { return referencia; }
    public void setReferencia(String v) { referencia = v; }
    public String getEstacionamento() { return estacionamento; }
    public void setEstacionamento(String v) { estacionamento = v; }
    public String getMapaUrl() { return mapaUrl; }
    public void setMapaUrl(String v) { mapaUrl = v; }
    public boolean isAtiva() { return ativa; }
    public void setAtiva(boolean v) { ativa = v; }
}
