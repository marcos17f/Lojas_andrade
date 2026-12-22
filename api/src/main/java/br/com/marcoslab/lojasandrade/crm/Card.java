package br.com.marcoslab.lojasandrade.crm;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/** Negócio de uma conversa numa coluna do funil. O número do ticket é o id. */
@Entity
@Table(name = "card")
public class Card {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "conversa_id", nullable = false)
    private Long conversaId;
    @Column(name = "coluna_id", nullable = false)
    private Long colunaId;
    /** Vazio na entrada do lead; preenchido no fim do ciclo. */
    private BigDecimal valor;
    private String resumo;
    /** Ordem manual dentro da coluna (só vale quando o quadro está em "Manual"). */
    private Double posicao;
    /** Login de quem atende. */
    private String responsavel;
    @Column(name = "atualizado_em", nullable = false)
    private LocalDateTime atualizadoEm = LocalDateTime.now();

    public Long getId() { return id; }
    public Long getConversaId() { return conversaId; }
    public void setConversaId(Long v) { conversaId = v; }
    public Long getColunaId() { return colunaId; }
    public void setColunaId(Long v) { colunaId = v; }
    public BigDecimal getValor() { return valor; }
    public void setValor(BigDecimal v) { valor = v; }
    public String getResumo() { return resumo; }
    public void setResumo(String v) { resumo = v == null || v.length() <= 2000 ? v : v.substring(0, 2000); }
    public Double getPosicao() { return posicao; }
    public void setPosicao(Double v) { posicao = v; }
    public String getResponsavel() { return responsavel; }
    public void setResponsavel(String v) { responsavel = v; }
    public LocalDateTime getAtualizadoEm() { return atualizadoEm; }
    public void setAtualizadoEm(LocalDateTime v) { atualizadoEm = v; }
}
