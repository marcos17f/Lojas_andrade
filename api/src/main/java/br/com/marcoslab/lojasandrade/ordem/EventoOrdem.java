package br.com.marcoslab.lojasandrade.ordem;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.LocalDateTime;

/** Linha do tempo da OS. O link público mostra só SITUACAO, APROVACAO e RECUSA. */
@Entity
@Table(name = "evento_ordem")
public class EventoOrdem {

    public enum Tipo { SITUACAO, ENVIO, APROVACAO, RECUSA, AVISO, ESTOQUE_INSUFICIENTE, PAGAMENTO, NOTA }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "ordem_id", nullable = false)
    private Long ordemId;
    @Column(nullable = false)
    private String tipo;
    @Column(nullable = false)
    private String texto;
    @Column(name = "criado_em", nullable = false)
    private LocalDateTime criadoEm = LocalDateTime.now();

    public EventoOrdem() {
    }

    public EventoOrdem(Long ordemId, Tipo tipo, String texto) {
        this.ordemId = ordemId;
        this.tipo = tipo.name();
        this.texto = texto.length() > 300 ? texto.substring(0, 300) : texto;
    }

    public Long getId() { return id; }
    public Long getOrdemId() { return ordemId; }
    public Tipo getTipo() { return Tipo.valueOf(tipo); }
    public String getTexto() { return texto; }
    public LocalDateTime getCriadoEm() { return criadoEm; }

    public boolean publico() {
        return getTipo() == Tipo.SITUACAO || getTipo() == Tipo.APROVACAO || getTipo() == Tipo.RECUSA;
    }
}
