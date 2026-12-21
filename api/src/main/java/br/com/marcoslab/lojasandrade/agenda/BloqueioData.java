package br.com.marcoslab.lojasandrade.agenda;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.LocalDate;

/** Dia em que a unidade não atende (feriado, folga). */
@Entity
@Table(name = "bloqueio_data")
public class BloqueioData {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "unidade_id", nullable = false)
    private Long unidadeId;
    @Column(nullable = false)
    private LocalDate data;
    private String motivo;

    public Long getId() { return id; }
    public Long getUnidadeId() { return unidadeId; }
    public void setUnidadeId(Long v) { unidadeId = v; }
    public LocalDate getData() { return data; }
    public void setData(LocalDate v) { data = v; }
    public String getMotivo() { return motivo; }
    public void setMotivo(String v) { motivo = v; }
}
