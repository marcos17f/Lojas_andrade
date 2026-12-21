package br.com.marcoslab.lojasandrade.agenda;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.LocalTime;

/** Em que dias e horários a unidade atende, quanto dura cada atendimento e quantas vagas há por horário. */
@Entity
@Table(name = "regra_vaga")
public class RegraVaga {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "unidade_id", nullable = false)
    private Long unidadeId;
    /** Como java.time.DayOfWeek: 1 = segunda ... 7 = domingo. */
    @Column(name = "dia_semana", nullable = false)
    private int diaSemana;
    @Column(nullable = false)
    private LocalTime inicio;
    @Column(nullable = false)
    private LocalTime fim;
    @Column(name = "duracao_min", nullable = false)
    private int duracaoMin;
    @Column(nullable = false)
    private int vagas;

    public Long getId() { return id; }
    public Long getUnidadeId() { return unidadeId; }
    public void setUnidadeId(Long v) { unidadeId = v; }
    public int getDiaSemana() { return diaSemana; }
    public void setDiaSemana(int v) { diaSemana = v; }
    public LocalTime getInicio() { return inicio; }
    public void setInicio(LocalTime v) { inicio = v; }
    public LocalTime getFim() { return fim; }
    public void setFim(LocalTime v) { fim = v; }
    public int getDuracaoMin() { return duracaoMin; }
    public void setDuracaoMin(int v) { duracaoMin = v; }
    public int getVagas() { return vagas; }
    public void setVagas(int v) { vagas = v; }
}
