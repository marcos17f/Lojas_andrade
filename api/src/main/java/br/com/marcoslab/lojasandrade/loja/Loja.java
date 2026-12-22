package br.com.marcoslab.lojasandrade.loja;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** Dados da loja e configurações que o dono edita no painel. Existe uma única linha (id 1). */
@Entity
@Table(name = "loja")
public class Loja {
    @Id
    private Long id = 1L;
    @Column(nullable = false)
    private String nome;
    private String whatsapp;
    private String cidade;
    private String endereco;
    @Column(name = "horario_texto")
    private String horarioTexto;
    private String instagram;
    @Column(name = "dias_aviso_garantia", nullable = false)
    private int diasAvisoGarantia = 15;
    /** Condições impressas na OS e no link do cliente (retirada, o que a garantia não cobre). */
    @jakarta.persistence.Column(name = "condicoes_os", nullable = false)
    private String condicoesOs = "";

    public Long getId() { return id; }
    public String getNome() { return nome; }
    public void setNome(String v) { nome = v; }
    public String getWhatsapp() { return whatsapp; }
    public void setWhatsapp(String v) { whatsapp = v; }
    public String getCidade() { return cidade; }
    public void setCidade(String v) { cidade = v; }
    public String getEndereco() { return endereco; }
    public void setEndereco(String v) { endereco = v; }
    public String getHorarioTexto() { return horarioTexto; }
    public void setHorarioTexto(String v) { horarioTexto = v; }
    public String getInstagram() { return instagram; }
    public void setInstagram(String v) { instagram = v; }
    public int getDiasAvisoGarantia() { return diasAvisoGarantia; }
    public String getCondicoesOs() { return condicoesOs; }
    public void setCondicoesOs(String v) { condicoesOs = v; }
    public void setDiasAvisoGarantia(int v) { diasAvisoGarantia = v; }
}
