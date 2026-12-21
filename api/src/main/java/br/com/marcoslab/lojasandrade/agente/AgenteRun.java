package br.com.marcoslab.lojasandrade.agente;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/** Uma execução da agente: o que entrou, o que decidiu, o que saiu, quanto custou e quanto demorou (replay). */
@Entity
@Table(name = "agente_run")
public class AgenteRun {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "conversa_id", nullable = false)
    private Long conversaId;
    /** Última mensagem do cliente tratada nesta execução. */
    @Column(name = "mensagem_id")
    private Long mensagemId;
    @Column(nullable = false)
    private String modo;
    @Column(name = "passo_antes")
    private String passoAntes;
    @Column(name = "passo_depois")
    private String passoDepois;
    private String entrada;
    private String extraido;
    private String acoes;
    private String baloes;
    @Column(nullable = false)
    private boolean handoff;
    @Column(name = "tokens_in", nullable = false)
    private long tokensIn;
    @Column(name = "tokens_out", nullable = false)
    private long tokensOut;
    @Column(name = "custo_usd", nullable = false)
    private BigDecimal custoUsd = BigDecimal.ZERO;
    @Column(name = "latencia_ms", nullable = false)
    private long latenciaMs;
    private String erro;
    @Column(name = "criado_em", nullable = false)
    private LocalDateTime criadoEm = LocalDateTime.now();

    public Long getId() { return id; }
    public Long getConversaId() { return conversaId; }
    public void setConversaId(Long v) { conversaId = v; }
    public Long getMensagemId() { return mensagemId; }
    public void setMensagemId(Long v) { mensagemId = v; }
    public String getModo() { return modo; }
    public void setModo(String v) { modo = v; }
    public String getPassoAntes() { return passoAntes; }
    public void setPassoAntes(String v) { passoAntes = v; }
    public String getPassoDepois() { return passoDepois; }
    public void setPassoDepois(String v) { passoDepois = v; }
    public String getEntrada() { return entrada; }
    public void setEntrada(String v) { entrada = limitar(v, 4000); }
    public String getExtraido() { return extraido; }
    public void setExtraido(String v) { extraido = limitar(v, 2000); }
    public String getAcoes() { return acoes; }
    public void setAcoes(String v) { acoes = limitar(v, 2000); }
    public String getBaloes() { return baloes; }
    public void setBaloes(String v) { baloes = limitar(v, 4000); }
    public boolean isHandoff() { return handoff; }
    public void setHandoff(boolean v) { handoff = v; }
    public long getTokensIn() { return tokensIn; }
    public void setTokensIn(long v) { tokensIn = v; }
    public long getTokensOut() { return tokensOut; }
    public void setTokensOut(long v) { tokensOut = v; }
    public BigDecimal getCustoUsd() { return custoUsd; }
    public void setCustoUsd(BigDecimal v) { custoUsd = v; }
    public long getLatenciaMs() { return latenciaMs; }
    public void setLatenciaMs(long v) { latenciaMs = v; }
    public String getErro() { return erro; }
    public void setErro(String v) { erro = limitar(v, 500); }
    public LocalDateTime getCriadoEm() { return criadoEm; }
    public void setCriadoEm(LocalDateTime v) { criadoEm = v; }

    private static String limitar(String s, int max) {
        return s == null || s.length() <= max ? s : s.substring(0, max);
    }
}
