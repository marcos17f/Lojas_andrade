package br.com.marcoslab.lojasandrade.crm;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.LocalDateTime;

/** Item da linha do tempo da conversa: mensagem de alguém ou evento de sistema (tipo EVENTO). */
@Entity
@Table(name = "mensagem")
public class Mensagem {

    public enum Direcao { ENTRADA, SAIDA, SISTEMA }

    public enum Autor { CLIENTE, IA, EQUIPE, SISTEMA }

    public enum Tipo { TEXTO, IMAGEM, AUDIO, VIDEO, DOCUMENTO, EVENTO }

    /** RASCUNHO: resposta da agente no modo sombra, esperando aprovação; ENVIANDO: reservado para envio (evita duplicidade). */
    public enum Status { ENVIADA, RASCUNHO, DESCARTADA, ENVIANDO }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "conversa_id", nullable = false)
    private Long conversaId;
    /** Id da mensagem no WhatsApp; único, então o reenvio não duplica. */
    private String wamid;
    @Column(nullable = false)
    private String direcao;
    @Column(nullable = false)
    private String autor;
    @Column(nullable = false)
    private String tipo;
    private String texto;
    @Column(name = "midia_url")
    private String midiaUrl;
    /** Id da mensagem citada (reply). */
    @Column(name = "contexto_wamid")
    private String contextoWamid;
    @Column(name = "criada_em", nullable = false)
    private LocalDateTime criadaEm = LocalDateTime.now();
    @Column(nullable = false)
    private String status = Status.ENVIADA.name();

    public Long getId() { return id; }
    public Long getConversaId() { return conversaId; }
    public void setConversaId(Long v) { conversaId = v; }
    public String getWamid() { return wamid; }
    public void setWamid(String v) { wamid = v; }
    public Direcao getDirecao() { return Direcao.valueOf(direcao); }
    public void setDirecao(Direcao v) { direcao = v.name(); }
    public Autor getAutor() { return Autor.valueOf(autor); }
    public void setAutor(Autor v) { autor = v.name(); }
    public Tipo getTipo() { return Tipo.valueOf(tipo); }
    public void setTipo(Tipo v) { tipo = v.name(); }
    public String getTexto() { return texto; }
    public void setTexto(String v) { texto = v == null || v.length() <= 4000 ? v : v.substring(0, 4000); }
    public String getMidiaUrl() { return midiaUrl; }
    public void setMidiaUrl(String v) { midiaUrl = v; }
    public String getContextoWamid() { return contextoWamid; }
    public void setContextoWamid(String v) { contextoWamid = v; }
    public Status getStatus() { return Status.valueOf(status); }
    public void setStatus(Status v) { status = v.name(); }
    public LocalDateTime getCriadaEm() { return criadaEm; }
    public void setCriadaEm(LocalDateTime v) { criadaEm = v; }
}
