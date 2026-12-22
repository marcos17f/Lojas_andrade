package br.com.marcoslab.lojasandrade.ordem;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** Uma opção do orçamento da OS (ex.: "Tela original"), com prazo e garantia; o total é a soma dos itens. */
@Entity
@Table(name = "opcao_orcamento")
public class OpcaoOrcamento {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "ordem_id", nullable = false)
    private Long ordemId;
    @Column(nullable = false)
    private String nome;
    @Column(name = "prazo_dias", nullable = false)
    private int prazoDias;
    @Column(name = "garantia_dias", nullable = false)
    private int garantiaDias;
    @Column(nullable = false)
    private int posicao;
    /** Frase curta que o cliente vê (ex.: "mantém a peça original; garantia de 180 dias"). */
    private String explicacao;

    public OpcaoOrcamento() {
    }

    public OpcaoOrcamento(Long ordemId, String nome, int prazoDias, int garantiaDias, int posicao) {
        this.ordemId = ordemId;
        this.nome = nome;
        this.prazoDias = prazoDias;
        this.garantiaDias = garantiaDias;
        this.posicao = posicao;
    }

    public Long getId() { return id; }
    public Long getOrdemId() { return ordemId; }
    public String getNome() { return nome; }
    public int getPrazoDias() { return prazoDias; }
    public int getGarantiaDias() { return garantiaDias; }
    public int getPosicao() { return posicao; }
    public String getExplicacao() { return explicacao; }
    public void setExplicacao(String v) { explicacao = v; }
}
