package br.com.marcoslab.lojasandrade.crm;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** Campo livre do card (ex.: Tipo de equipamento, Data de agendamento). */
@Entity
@Table(name = "campo_card")
public class CampoCard {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "card_id", nullable = false)
    private Long cardId;
    @Column(nullable = false)
    private String chave;
    private String valor;

    public CampoCard() {
    }

    public CampoCard(Long cardId, String chave, String valor) {
        this.cardId = cardId;
        this.chave = chave;
        setValor(valor);
    }

    public Long getId() { return id; }
    public Long getCardId() { return cardId; }
    public String getChave() { return chave; }
    public String getValor() { return valor; }
    public void setValor(String v) { valor = v == null || v.length() <= 300 ? v : v.substring(0, 300); }
}
