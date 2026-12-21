package br.com.marcoslab.lojasandrade.followup;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.util.List;

/** Modelo de mensagem aprovado pela Meta. {@code corpo} usa {{1}}, {{2}}… para os parâmetros; sem {@code nomeMeta} ele ainda não foi aprovado. */
@Entity
@Table(name = "modelo_whatsapp")
public class ModeloWhatsapp {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(nullable = false)
    private String chave;
    @Column(nullable = false)
    private String descricao;
    @Column(nullable = false)
    private String corpo;
    @Column(name = "nome_meta")
    private String nomeMeta;
    private String botoes;

    public Long getId() { return id; }
    public String getChave() { return chave; }
    public String getDescricao() { return descricao; }
    public String getCorpo() { return corpo; }
    public String getNomeMeta() { return nomeMeta; }
    public void setNomeMeta(String v) { nomeMeta = v; }
    public String getBotoes() { return botoes; }

    public boolean aprovado() {
        return nomeMeta != null && !nomeMeta.isBlank();
    }

    /** O texto que o cliente vê, com os parâmetros no lugar. */
    public String renderizar(List<String> parametros) {
        String t = corpo;
        for (int i = 0; i < parametros.size(); i++) t = t.replace("{{" + (i + 1) + "}}", parametros.get(i));
        return t;
    }
}
