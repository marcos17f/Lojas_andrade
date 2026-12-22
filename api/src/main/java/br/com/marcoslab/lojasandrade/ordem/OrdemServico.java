package br.com.marcoslab.lojasandrade.ordem;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "ordem_servico")
public class OrdemServico {

    /** Situações da OS (spec 006). A tabela {@link #PODE_IR} diz para onde cada uma pode ir. */
    public enum Status { RECEBIDO, ORCAMENTO, AGUARDANDO_APROVACAO, APROVADO, RECUSADO, EM_CONSERTO, PRONTO, ENTREGUE }

    public static final java.util.Map<Status, java.util.Set<Status>> PODE_IR = java.util.Map.of(
            Status.RECEBIDO, java.util.Set.of(Status.ORCAMENTO),
            Status.ORCAMENTO, java.util.Set.of(Status.AGUARDANDO_APROVACAO, Status.APROVADO),
            Status.AGUARDANDO_APROVACAO, java.util.Set.of(Status.APROVADO, Status.RECUSADO, Status.ORCAMENTO),
            Status.RECUSADO, java.util.Set.of(Status.ORCAMENTO),
            Status.APROVADO, java.util.Set.of(Status.EM_CONSERTO, Status.PRONTO),
            Status.EM_CONSERTO, java.util.Set.of(Status.PRONTO),
            Status.PRONTO, java.util.Set.of(Status.ENTREGUE),
            Status.ENTREGUE, java.util.Set.of());

    public static boolean podeIr(Status de, Status para) {
        return PODE_IR.get(de).contains(para);
    }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "cliente_id", nullable = false)
    private Long clienteId;
    @Column(name = "aparelho_id", nullable = false)
    private Long aparelhoId;
    @Column(nullable = false)
    private String defeito;
    @Column(nullable = false)
    private String status = Status.RECEBIDO.name();
    @Column(name = "aberta_em", nullable = false)
    private LocalDateTime abertaEm = LocalDateTime.now();
    @Column(name = "entregue_em")
    private LocalDate entregueEm;
    /** Criada por um agendamento: a equipe completa na loja. */
    @Column(nullable = false)
    private boolean rascunho;
    @Column(nullable = false)
    private String origem = "BALCAO";
    @Column(name = "prazo_garantia_dias")
    private Integer prazoGarantiaDias;
    @Column(name = "unidade_id")
    private Long unidadeId;
    @Column(name = "codigo_publico")
    private String codigoPublico;
    @Column(name = "situacao_desde")
    private LocalDateTime situacaoDesde = LocalDateTime.now();
    @Column(name = "opcao_aprovada_id")
    private Long opcaoAprovadaId;
    @Column(name = "decidida_em")
    private LocalDateTime decididaEm;
    @Column(name = "forma_pagamento")
    private String formaPagamento;
    @Column(name = "codigo_recibo")
    private String codigoRecibo;
    private String tecnico;
    @Column(name = "numero_serie")
    private String numeroSerie;
    private String observacoes;
    @Column(name = "data_termino")
    private LocalDateTime dataTermino;
    @Column(name = "data_prevista")
    private java.time.LocalDate dataPrevista;

    public java.time.LocalDate getDataPrevista() { return dataPrevista; }
    public void setDataPrevista(java.time.LocalDate v) { dataPrevista = v; }

    public LocalDateTime getAbertaEm() { return abertaEm; }
    public String getTecnico() { return tecnico; }
    public void setTecnico(String v) { tecnico = v; }
    public String getNumeroSerie() { return numeroSerie; }
    public void setNumeroSerie(String v) { numeroSerie = v; }
    public String getObservacoes() { return observacoes; }
    public void setObservacoes(String v) { observacoes = v; }
    public LocalDateTime getDataTermino() { return dataTermino; }
    public void setDataTermino(LocalDateTime v) { dataTermino = v; }

    /** Soma {@code dias} dias úteis (sábado e domingo não contam) a uma data. */
    public static java.time.LocalDate somarDiasUteis(java.time.LocalDate de, int dias) {
        java.time.LocalDate d = de;
        int faltam = dias;
        while (faltam > 0) {
            d = d.plusDays(1);
            if (d.getDayOfWeek() != java.time.DayOfWeek.SATURDAY && d.getDayOfWeek() != java.time.DayOfWeek.SUNDAY) faltam--;
        }
        return d;
    }

    public Long getUnidadeId() { return unidadeId; }
    public void setUnidadeId(Long v) { unidadeId = v; }
    public String getCodigoPublico() { return codigoPublico; }
    public void setCodigoPublico(String v) { codigoPublico = v; }
    public LocalDateTime getSituacaoDesde() { return situacaoDesde; }
    public Long getOpcaoAprovadaId() { return opcaoAprovadaId; }
    public void setOpcaoAprovadaId(Long v) { opcaoAprovadaId = v; }
    public LocalDateTime getDecididaEm() { return decididaEm; }
    public void setDecididaEm(LocalDateTime v) { decididaEm = v; }
    public String getFormaPagamento() { return formaPagamento; }
    public void setFormaPagamento(String v) { formaPagamento = v; }
    public String getCodigoRecibo() { return codigoRecibo; }
    public void setCodigoRecibo(String v) { codigoRecibo = v; }

    /** Número que o cliente e a equipe veem: OS-00042. */
    public String getNumero() { return String.format("OS-%05d", id); }
    public boolean isRascunho() { return rascunho; }
    public void setRascunho(boolean v) { rascunho = v; }
    public String getOrigem() { return origem; }
    public void setOrigem(String v) { origem = v; }
    public Integer getPrazoGarantiaDias() { return prazoGarantiaDias; }
    public void setPrazoGarantiaDias(Integer v) { prazoGarantiaDias = v; }

    public Long getId() { return id; }
    public Long getClienteId() { return clienteId; }
    public void setClienteId(Long v) { clienteId = v; }
    public Long getAparelhoId() { return aparelhoId; }
    public void setAparelhoId(Long v) { aparelhoId = v; }
    public String getDefeito() { return defeito; }
    public void setDefeito(String v) { defeito = v; }
    public Status getStatus() { return Status.valueOf(status); }
    /** Muda a situação e reinicia a contagem de "dias na situação". */
    public void setStatus(Status v) {
        if (!v.name().equals(status)) situacaoDesde = LocalDateTime.now();
        status = v.name();
    }
    public LocalDate getEntregueEm() { return entregueEm; }
    public void setEntregueEm(LocalDate v) { entregueEm = v; }
}
