package br.com.marcoslab.lojasandrade.ordem;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.LocalDateTime;

/** Foto do aparelho na entrada ou na saída, guardada no banco (o disco do servidor não é permanente). */
@Entity
@Table(name = "foto_ordem")
public class FotoOrdem {

    public enum Tipo { ENTRADA, SAIDA }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "ordem_id", nullable = false)
    private Long ordemId;
    @Column(nullable = false)
    private String tipo;
    @Column(nullable = false)
    private byte[] conteudo;
    @Column(name = "content_type", nullable = false)
    private String contentType;
    @Column(name = "criada_em", nullable = false)
    private LocalDateTime criadaEm = LocalDateTime.now();

    public FotoOrdem() {
    }

    public FotoOrdem(Long ordemId, Tipo tipo, byte[] conteudo, String contentType) {
        this.ordemId = ordemId;
        this.tipo = tipo.name();
        this.conteudo = conteudo;
        this.contentType = contentType;
    }

    public Long getId() { return id; }
    public Long getOrdemId() { return ordemId; }
    public Tipo getTipo() { return Tipo.valueOf(tipo); }
    public byte[] getConteudo() { return conteudo; }
    public String getContentType() { return contentType; }
    public LocalDateTime getCriadaEm() { return criadaEm; }
}
