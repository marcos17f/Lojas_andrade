package br.com.marcoslab.lojasandrade.crm;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "card_tag")
public class CardTag {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "card_id", nullable = false)
    private Long cardId;
    @Column(name = "tag_id", nullable = false)
    private Long tagId;

    public CardTag() {
    }

    public CardTag(Long cardId, Long tagId) {
        this.cardId = cardId;
        this.tagId = tagId;
    }

    public Long getId() { return id; }
    public Long getCardId() { return cardId; }
    public Long getTagId() { return tagId; }
}
