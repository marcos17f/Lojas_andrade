package br.com.marcoslab.lojasandrade.followup;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.LocalDateTime;

/** Uma tarefa agendada: lembrar do horário, reengajar quem sumiu, ver quem faltou, perguntar como foi. */
@Entity
@Table(name = "followup_job")
public class FollowupJob {

    public enum Tipo { REENGAJAMENTO_1, REENGAJAMENTO_2, REENGAJAMENTO_3, REENGAJAMENTO_4, REENGAJAMENTO_5,
        LEMBRETE_VESPERA, LEMBRETE_MANHA, LEMBRETE_1H, LEMBRETE_10MIN, NO_SHOW_15MIN, NO_SHOW_1DIA, POS_VENDA,
        ORCAMENTO_ENVIADO, OS_PRONTA, ESQUECIDO_3D, ESQUECIDO_7D, ESQUECIDO_30D, DISPARO;

        public boolean daOrdem() {
            return this == ORCAMENTO_ENVIADO || this == OS_PRONTA || name().startsWith("ESQUECIDO");
        }

        public boolean reengajamento() {
            return name().startsWith("REENGAJAMENTO");
        }

        public boolean lembrete() {
            return name().startsWith("LEMBRETE");
        }
    }

    public enum Status { PENDENTE, ENVIADO, CANCELADO, FALHOU }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "conversa_id", nullable = false)
    private Long conversaId;
    @Column(nullable = false)
    private String tipo;
    @Column(name = "executar_em", nullable = false)
    private LocalDateTime executarEm;
    @Column(nullable = false)
    private String status = Status.PENDENTE.name();
    @Column(name = "agendamento_id")
    private Long agendamentoId;
    @Column(name = "ordem_id")
    private Long ordemId;
    private String detalhe;
    @Column(name = "campanha_id")
    private Long campanhaId;
    @Column(name = "cliente_id")
    private Long clienteId;
    @Column(name = "criado_em", nullable = false)
    private LocalDateTime criadoEm = LocalDateTime.now();
    @Column(name = "executado_em")
    private LocalDateTime executadoEm;

    public Long getId() { return id; }
    public Long getConversaId() { return conversaId; }
    public void setConversaId(Long v) { conversaId = v; }
    public Tipo getTipo() { return Tipo.valueOf(tipo); }
    public void setTipo(Tipo v) { tipo = v.name(); }
    public LocalDateTime getExecutarEm() { return executarEm; }
    public void setExecutarEm(LocalDateTime v) { executarEm = v; }
    public Status getStatus() { return Status.valueOf(status); }
    public void setStatus(Status v) { status = v.name(); }
    public Long getAgendamentoId() { return agendamentoId; }
    public void setAgendamentoId(Long v) { agendamentoId = v; }
    public Long getOrdemId() { return ordemId; }
    public void setOrdemId(Long v) { ordemId = v; }
    public Long getCampanhaId() { return campanhaId; }
    public void setCampanhaId(Long v) { campanhaId = v; }
    public Long getClienteId() { return clienteId; }
    public void setClienteId(Long v) { clienteId = v; }
    public String getDetalhe() { return detalhe; }
    public void setDetalhe(String v) { detalhe = v == null || v.length() <= 300 ? v : v.substring(0, 300); }
    public LocalDateTime getCriadoEm() { return criadoEm; }
    public void setCriadoEm(LocalDateTime v) { criadoEm = v; }
    public LocalDateTime getExecutadoEm() { return executadoEm; }
    public void setExecutadoEm(LocalDateTime v) { executadoEm = v; }
}
