package br.com.marcoslab.lojasandrade.campanha;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.LocalDateTime;

@Entity
@Table(name = "campanha")
public class Campanha {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(nullable = false)
    private String titulo;
    @Column(nullable = false)
    private String texto;
    @Column(name = "criada_em", nullable = false)
    private LocalDateTime criadaEm = LocalDateTime.now();
    @Column(nullable = false)
    private int destinatarios;
    @Column(name = "agendada_para")
    private LocalDateTime agendadaPara;

    protected Campanha() {
    }

    public Campanha(String titulo, String texto, int destinatarios) {
        this.titulo = titulo;
        this.texto = texto;
        this.destinatarios = destinatarios;
    }

    public Long getId() { return id; }
    public String getTitulo() { return titulo; }
    public String getTexto() { return texto; }
    public LocalDateTime getCriadaEm() { return criadaEm; }
    public int getDestinatarios() { return destinatarios; }
    public LocalDateTime getAgendadaPara() { return agendadaPara; }
    public void setAgendadaPara(LocalDateTime v) { agendadaPara = v; }
}
