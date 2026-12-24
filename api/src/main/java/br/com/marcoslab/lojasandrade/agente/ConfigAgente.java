package br.com.marcoslab.lojasandrade.agente;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** Configuração da agente (uma linha só). Nasce desligada e em modo sombra. */
@Entity
@Table(name = "config_agente")
public class ConfigAgente {

    /** SOMBRA: a equipe aprova cada resposta. PILOTO: responde sozinha só fora do horário. AUTOMATICO: responde sempre. */
    public enum Modo { SOMBRA, PILOTO, AUTOMATICO }

    @Id
    private Long id = 1L;
    @Column(nullable = false)
    private boolean ativa;
    @Column(nullable = false)
    private String modo = Modo.SOMBRA.name();
    @Column(name = "nome_agente", nullable = false)
    private String nomeAgente = "Assistente da Lojas Andrade";
    @Column(name = "avisa_assistente_virtual", nullable = false)
    private boolean avisaAssistenteVirtual = true;
    @Column(name = "orcamento_direto", nullable = false)
    private boolean orcamentoDireto;
    @Column(name = "piloto_fora_do_horario", nullable = false)
    private boolean pilotoForaDoHorario = true;
    @Column(name = "envio_inicio", nullable = false)
    private java.time.LocalTime envioInicio = JanelaEnvio.PADRAO.abre();
    @Column(name = "envio_fim", nullable = false)
    private java.time.LocalTime envioFim = JanelaEnvio.PADRAO.fecha();
    @Column(name = "envio_domingo", nullable = false)
    private boolean envioDomingo;
    @Column(name = "max_auto_cliente_dia", nullable = false)
    private int maxAutoClienteDia = 2;
    @Column(name = "disparos_por_dia", nullable = false)
    private int disparosPorDia = 200;

    public Long getId() { return id; }
    public boolean isAtiva() { return ativa; }
    public void setAtiva(boolean v) { ativa = v; }
    public Modo getModo() { return Modo.valueOf(modo); }
    public void setModo(Modo v) { modo = v.name(); }
    public String getNomeAgente() { return nomeAgente; }
    public void setNomeAgente(String v) { nomeAgente = v; }
    public boolean isAvisaAssistenteVirtual() { return avisaAssistenteVirtual; }
    public void setAvisaAssistenteVirtual(boolean v) { avisaAssistenteVirtual = v; }
    public boolean isOrcamentoDireto() { return orcamentoDireto; }
    public void setOrcamentoDireto(boolean v) { orcamentoDireto = v; }
    public boolean isPilotoForaDoHorario() { return pilotoForaDoHorario; }
    public void setPilotoForaDoHorario(boolean v) { pilotoForaDoHorario = v; }
    public java.time.LocalTime getEnvioInicio() { return envioInicio; }
    public void setEnvioInicio(java.time.LocalTime v) { envioInicio = v; }
    public java.time.LocalTime getEnvioFim() { return envioFim; }
    public void setEnvioFim(java.time.LocalTime v) { envioFim = v; }
    public boolean isEnvioDomingo() { return envioDomingo; }
    public void setEnvioDomingo(boolean v) { envioDomingo = v; }
    public int getMaxAutoClienteDia() { return maxAutoClienteDia; }
    public void setMaxAutoClienteDia(int v) { maxAutoClienteDia = v; }
    public int getDisparosPorDia() { return disparosPorDia; }
    public void setDisparosPorDia(int v) { disparosPorDia = v; }

    public JanelaEnvio janela() {
        return new JanelaEnvio(envioInicio, envioFim, envioDomingo);
    }
}
