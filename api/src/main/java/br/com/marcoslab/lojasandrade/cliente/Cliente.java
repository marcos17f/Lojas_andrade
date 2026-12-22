package br.com.marcoslab.lojasandrade.cliente;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.LocalDateTime;

@Entity
@Table(name = "cliente")
public class Cliente {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(nullable = false)
    private String nome;
    /** Só dígitos, com DDD (e 55 se vier). */
    private String whatsapp;
    @Column(nullable = false)
    private boolean consentimento;
    @Column(name = "criado_em", nullable = false)
    private LocalDateTime criadoEm = LocalDateTime.now();
    @jakarta.persistence.Column(name = "tipo", nullable = false)
    private String tipo = "CLIENTE";
    @jakarta.persistence.Column(name = "documento")
    private String documento;
    @jakarta.persistence.Column(name = "email")
    private String email;
    @jakarta.persistence.Column(name = "nascimento")
    private java.time.LocalDate nascimento;
    @jakarta.persistence.Column(name = "cep")
    private String cep;
    @jakarta.persistence.Column(name = "endereco")
    private String endereco;
    @jakarta.persistence.Column(name = "numero")
    private String numero;
    @jakarta.persistence.Column(name = "bairro")
    private String bairro;
    @jakarta.persistence.Column(name = "cidade")
    private String cidade;
    @jakarta.persistence.Column(name = "uf")
    private String uf;
    @jakarta.persistence.Column(name = "origem")
    private String origem;
    @jakarta.persistence.Column(name = "proximo_contato")
    private java.time.LocalDate proximoContato;
    @jakarta.persistence.Column(name = "liberado", nullable = false)
    private boolean liberado;
    @jakarta.persistence.Column(name = "observacoes")
    private String observacoes;

    public Long getId() { return id; }
    public String getNome() { return nome; }
    public void setNome(String v) { nome = v; }
    public String getWhatsapp() { return whatsapp; }
    public void setWhatsapp(String v) { whatsapp = v; }
    public boolean isConsentimento() { return consentimento; }
    public void setConsentimento(boolean v) { consentimento = v; }
    public LocalDateTime getCriadoEm() { return criadoEm; }
    public String getTipo() { return tipo; }
    public void setTipo(String v) { tipo = v; }
    public String getDocumento() { return documento; }
    public void setDocumento(String v) { documento = v; }
    public String getEmail() { return email; }
    public void setEmail(String v) { email = v; }
    public java.time.LocalDate getNascimento() { return nascimento; }
    public void setNascimento(java.time.LocalDate v) { nascimento = v; }
    public String getCep() { return cep; }
    public void setCep(String v) { cep = v; }
    public String getEndereco() { return endereco; }
    public void setEndereco(String v) { endereco = v; }
    public String getNumero() { return numero; }
    public void setNumero(String v) { numero = v; }
    public String getBairro() { return bairro; }
    public void setBairro(String v) { bairro = v; }
    public String getCidade() { return cidade; }
    public void setCidade(String v) { cidade = v; }
    public String getUf() { return uf; }
    public void setUf(String v) { uf = v; }
    public String getOrigem() { return origem; }
    public void setOrigem(String v) { origem = v; }
    public java.time.LocalDate getProximoContato() { return proximoContato; }
    public void setProximoContato(java.time.LocalDate v) { proximoContato = v; }
    public boolean isLiberado() { return liberado; }
    public void setLiberado(boolean v) { liberado = v; }
    public String getObservacoes() { return observacoes; }
    public void setObservacoes(String v) { observacoes = v; }
}
