package br.com.marcoslab.lojasandrade.crm;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.LocalDateTime;

/** Um cliente por número de WhatsApp. */
@Entity
@Table(name = "conversa")
public class Conversa {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    /** Só dígitos, com DDD (e 55 se vier). */
    @Column(nullable = false)
    private String whatsapp;
    private String nome;
    @Column(name = "cliente_id")
    private Long clienteId;
    /** Anúncio de origem (click-to-WhatsApp), quando houver. */
    private String referral;
    @Column(name = "ia_pausada", nullable = false)
    private boolean iaPausada;
    @Column(name = "aguardando_humano", nullable = false)
    private boolean aguardandoHumano;
    @Column(name = "janela_expira_em")
    private LocalDateTime janelaExpiraEm;
    /** Estado do roteiro do agente (E5). */
    @Column(name = "estado_ia")
    private String estadoIa;
    /** Mensagem do cliente que a equipe ainda não abriu (ponto verde no card). */
    @Column(name = "nao_lida", nullable = false)
    private boolean naoLida;
    @Column(nullable = false)
    private boolean favorita;
    @Column(nullable = false)
    private boolean arquivada;
    @Column(name = "ultima_mensagem_em", nullable = false)
    private LocalDateTime ultimaMensagemEm = LocalDateTime.now();
    @Column(name = "criada_em", nullable = false)
    private LocalDateTime criadaEm = LocalDateTime.now();

    public Long getId() { return id; }
    public String getWhatsapp() { return whatsapp; }
    public void setWhatsapp(String v) { whatsapp = v; }
    public String getNome() { return nome; }
    public void setNome(String v) { nome = v == null || v.length() <= 120 ? v : v.substring(0, 120); }
    public Long getClienteId() { return clienteId; }
    public void setClienteId(Long v) { clienteId = v; }
    public String getReferral() { return referral; }
    public void setReferral(String v) { referral = v == null || v.length() <= 1000 ? v : v.substring(0, 1000); }
    public boolean isIaPausada() { return iaPausada; }
    public void setIaPausada(boolean v) { iaPausada = v; }
    public boolean isAguardandoHumano() { return aguardandoHumano; }
    public void setAguardandoHumano(boolean v) { aguardandoHumano = v; }
    public LocalDateTime getJanelaExpiraEm() { return janelaExpiraEm; }
    public void setJanelaExpiraEm(LocalDateTime v) { janelaExpiraEm = v; }
    public boolean isFavorita() { return favorita; }
    public void setFavorita(boolean v) { favorita = v; }
    public boolean isArquivada() { return arquivada; }
    public void setArquivada(boolean v) { arquivada = v; }
    public String getEstadoIa() { return estadoIa; }
    public void setEstadoIa(String v) { estadoIa = v; }
    public boolean isNaoLida() { return naoLida; }
    public void setNaoLida(boolean v) { naoLida = v; }
    public LocalDateTime getUltimaMensagemEm() { return ultimaMensagemEm; }
    public void setUltimaMensagemEm(LocalDateTime v) { ultimaMensagemEm = v; }
}
