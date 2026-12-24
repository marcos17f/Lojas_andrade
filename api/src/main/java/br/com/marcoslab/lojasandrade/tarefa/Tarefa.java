package br.com.marcoslab.lojasandrade.tarefa;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "tarefa")
public class Tarefa {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(nullable = false)
    private String titulo;
    private String descricao;
    @Column(nullable = false)
    private String tipo = "Outro";
    @Column(nullable = false)
    private String prioridade = "Média";
    private String responsavel;
    private LocalDate prazo;
    @Column(name = "cliente_id")
    private Long clienteId;
    @Column(nullable = false)
    private boolean concluida;
    @Column(name = "concluida_em")
    private LocalDateTime concluidaEm;
    @Column(name = "criada_por")
    private String criadaPor;
    @Column(name = "criada_em", nullable = false)
    private LocalDateTime criadaEm = LocalDateTime.now();

    public Long getId() { return id; }
    public String getTitulo() { return titulo; }
    public void setTitulo(String v) { titulo = v; }
    public String getDescricao() { return descricao; }
    public void setDescricao(String v) { descricao = v; }
    public String getTipo() { return tipo; }
    public void setTipo(String v) { tipo = v; }
    public String getPrioridade() { return prioridade; }
    public void setPrioridade(String v) { prioridade = v; }
    public String getResponsavel() { return responsavel; }
    public void setResponsavel(String v) { responsavel = v; }
    public LocalDate getPrazo() { return prazo; }
    public void setPrazo(LocalDate v) { prazo = v; }
    public Long getClienteId() { return clienteId; }
    public void setClienteId(Long v) { clienteId = v; }
    public boolean isConcluida() { return concluida; }
    public void setConcluida(boolean v) { concluida = v; }
    public LocalDateTime getConcluidaEm() { return concluidaEm; }
    public void setConcluidaEm(LocalDateTime v) { concluidaEm = v; }
    public String getCriadaPor() { return criadaPor; }
    public void setCriadaPor(String v) { criadaPor = v; }
    public LocalDateTime getCriadaEm() { return criadaEm; }
}
