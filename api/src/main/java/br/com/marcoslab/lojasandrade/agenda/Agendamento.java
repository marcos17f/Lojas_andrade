package br.com.marcoslab.lojasandrade.agenda;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.LocalDateTime;

@Entity
@Table(name = "agendamento")
public class Agendamento {

    public enum Estado { AGENDADO, CANCELADO, CONCLUIDO }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "unidade_id", nullable = false)
    private Long unidadeId;
    @Column(name = "cliente_id", nullable = false)
    private Long clienteId;
    @Column(name = "aparelho_id", nullable = false)
    private Long aparelhoId;
    @Column(name = "ordem_id", nullable = false)
    private Long ordemId;
    @Column(nullable = false)
    private String defeito;
    @Column(nullable = false)
    private LocalDateTime inicio;
    @Column(nullable = false)
    private String estado = Estado.AGENDADO.name();

    public Long getId() { return id; }
    public Long getUnidadeId() { return unidadeId; }
    public void setUnidadeId(Long v) { unidadeId = v; }
    public Long getClienteId() { return clienteId; }
    public void setClienteId(Long v) { clienteId = v; }
    public Long getAparelhoId() { return aparelhoId; }
    public void setAparelhoId(Long v) { aparelhoId = v; }
    public Long getOrdemId() { return ordemId; }
    public void setOrdemId(Long v) { ordemId = v; }
    public String getDefeito() { return defeito; }
    public void setDefeito(String v) { defeito = v; }
    public LocalDateTime getInicio() { return inicio; }
    public void setInicio(LocalDateTime v) { inicio = v; }
    public Estado getEstado() { return Estado.valueOf(estado); }
    public void setEstado(Estado v) { estado = v.name(); }
}
