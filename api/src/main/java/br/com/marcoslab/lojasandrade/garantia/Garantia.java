package br.com.marcoslab.lojasandrade.garantia;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.LocalDate;

/** Garantia de um item de venda ou de serviço. O vencimento é início + prazo da categoria (ou o prazo ajustado na hora). */
@Entity
@Table(name = "garantia")
public class Garantia {

    public enum Origem { VENDA, ORDEM }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Origem origem;
    @Column(name = "origem_id", nullable = false)
    private Long origemId;
    @Column(name = "cliente_id")
    private Long clienteId;
    @Column(nullable = false)
    private String descricao;
    @Column(nullable = false)
    private LocalDate inicio;
    @Column(nullable = false)
    private LocalDate fim;
    @Column(nullable = false, unique = true)
    private String codigo;

    public Long getId() { return id; }
    public Origem getOrigem() { return origem; }
    public void setOrigem(Origem v) { origem = v; }
    public Long getOrigemId() { return origemId; }
    public void setOrigemId(Long v) { origemId = v; }
    public Long getClienteId() { return clienteId; }
    public void setClienteId(Long v) { clienteId = v; }
    public String getDescricao() { return descricao; }
    public void setDescricao(String v) { descricao = v; }
    public LocalDate getInicio() { return inicio; }
    public void setInicio(LocalDate v) { inicio = v; }
    public LocalDate getFim() { return fim; }
    public void setFim(LocalDate v) { fim = v; }
    public String getCodigo() { return codigo; }
    public void setCodigo(String v) { codigo = v; }
}
