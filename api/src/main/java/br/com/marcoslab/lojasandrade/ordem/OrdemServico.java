package br.com.marcoslab.lojasandrade.ordem;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "ordem_servico")
public class OrdemServico {

    /** Ordem em que a OS anda: cada status só avança para o seguinte. */
    public enum Status { RECEBIDO, ORCAMENTO, APROVADO, PRONTO, ENTREGUE }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "cliente_id", nullable = false)
    private Long clienteId;
    @Column(name = "aparelho_id", nullable = false)
    private Long aparelhoId;
    @Column(nullable = false)
    private String defeito;
    @Column(nullable = false)
    private String status = Status.RECEBIDO.name();
    @Column(name = "aberta_em", nullable = false)
    private LocalDateTime abertaEm = LocalDateTime.now();
    @Column(name = "entregue_em")
    private LocalDate entregueEm;

    public Long getId() { return id; }
    public Long getClienteId() { return clienteId; }
    public void setClienteId(Long v) { clienteId = v; }
    public Long getAparelhoId() { return aparelhoId; }
    public void setAparelhoId(Long v) { aparelhoId = v; }
    public String getDefeito() { return defeito; }
    public void setDefeito(String v) { defeito = v; }
    public Status getStatus() { return Status.valueOf(status); }
    public void setStatus(Status v) { status = v.name(); }
    public LocalDate getEntregueEm() { return entregueEm; }
    public void setEntregueEm(LocalDate v) { entregueEm = v; }
}
