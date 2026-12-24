package br.com.marcoslab.lojasandrade.agente;

import br.com.marcoslab.lojasandrade.agente.AgenteRepos.ConfigRepository;
import br.com.marcoslab.lojasandrade.agente.AgenteRepos.RunRepository;
import br.com.marcoslab.lojasandrade.agente.ConfigAgente.Modo;
import br.com.marcoslab.lojasandrade.crm.Conversa;
import br.com.marcoslab.lojasandrade.crm.CrmRepos.ConversaRepository;
import br.com.marcoslab.lojasandrade.crm.CrmRepos.MensagemRepository;
import br.com.marcoslab.lojasandrade.crm.Mensagem;
import br.com.marcoslab.lojasandrade.crm.Mensagem.Autor;
import br.com.marcoslab.lojasandrade.crm.Mensagem.Direcao;
import br.com.marcoslab.lojasandrade.crm.Mensagem.Status;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** Configuração, replay das execuções e indicadores da agente. Só o dono (ver SegurancaConfig). */
@RestController
public class AgenteController {

    /** Os campos de horário e limites são opcionais no PUT: ausentes, ficam como estão. */
    public record ConfigDto(boolean ativa, @NotNull Modo modo, @NotBlank @Size(max = 60) String nomeAgente, boolean avisaAssistenteVirtual,
                            boolean orcamentoDireto, boolean pilotoForaDoHorario, java.time.LocalTime envioInicio, java.time.LocalTime envioFim,
                            Boolean envioDomingo, @jakarta.validation.constraints.Min(1) @jakarta.validation.constraints.Max(10) Integer maxAutoClienteDia,
                            @jakarta.validation.constraints.Min(1) @jakarta.validation.constraints.Max(1000) Integer disparosPorDia) {
        static ConfigDto de(ConfigAgente c) {
            return new ConfigDto(c.isAtiva(), c.getModo(), c.getNomeAgente(), c.isAvisaAssistenteVirtual(), c.isOrcamentoDireto(), c.isPilotoForaDoHorario(),
                    c.getEnvioInicio(), c.getEnvioFim(), c.isEnvioDomingo(), c.getMaxAutoClienteDia(), c.getDisparosPorDia());
        }
    }

    public record RunDto(Long id, LocalDateTime criadoEm, String modo, String passoAntes, String passoDepois, String entrada, String extraido,
                         String acoes, String baloes, boolean handoff, long tokensIn, long tokensOut, BigDecimal custoUsd, long latenciaMs, String erro) {
        static RunDto de(AgenteRun r) {
            return new RunDto(r.getId(), r.getCriadoEm(), r.getModo(), r.getPassoAntes(), r.getPassoDepois(), r.getEntrada(), r.getExtraido(), r.getAcoes(),
                    r.getBaloes(), r.isHandoff(), r.getTokensIn(), r.getTokensOut(), r.getCustoUsd(), r.getLatenciaMs(), r.getErro());
        }
    }

    public record MetricasDto(int dias, int conversas, int respondidas, long tempoMedioPrimeiraRespostaSeg, int agendamentos, double percentualAgendamento,
                              BigDecimal custoTotalUsd, BigDecimal custoPorConversaUsd, int passagensParaEquipe, double taxaPassagem, int execucoes,
                              int execucoesComErro) {
    }

    private final ConfigRepository config;
    private final RunRepository runs;
    private final ConversaRepository conversas;
    private final MensagemRepository mensagens;
    private final ObjectMapper json;
    private final Clock clock;

    public AgenteController(ConfigRepository config, RunRepository runs, ConversaRepository conversas, MensagemRepository mensagens, ObjectMapper json, Clock clock) {
        this.config = config;
        this.runs = runs;
        this.conversas = conversas;
        this.mensagens = mensagens;
        this.json = json;
        this.clock = clock;
    }

    @GetMapping("/api/agente/config")
    public ConfigDto ver() {
        return ConfigDto.de(config.findById(1L).orElseGet(ConfigAgente::new));
    }

    @PutMapping("/api/agente/config")
    public ConfigDto salvar(@Valid @RequestBody ConfigDto d) {
        ConfigAgente c = config.findById(1L).orElseGet(ConfigAgente::new);
        c.setAtiva(d.ativa());
        c.setModo(d.modo());
        c.setNomeAgente(d.nomeAgente().trim());
        c.setAvisaAssistenteVirtual(d.avisaAssistenteVirtual());
        c.setOrcamentoDireto(d.orcamentoDireto());
        c.setPilotoForaDoHorario(d.pilotoForaDoHorario());
        java.time.LocalTime ini = d.envioInicio() != null ? d.envioInicio() : c.getEnvioInicio();
        java.time.LocalTime fim = d.envioFim() != null ? d.envioFim() : c.getEnvioFim();
        if (!ini.isBefore(fim)) throw new br.com.marcoslab.lojasandrade.erro.Erros.Validacao(java.util.Map.of("envioFim", "O fim precisa ser depois do início."));
        c.setEnvioInicio(ini);
        c.setEnvioFim(fim);
        if (d.envioDomingo() != null) c.setEnvioDomingo(d.envioDomingo());
        if (d.maxAutoClienteDia() != null) c.setMaxAutoClienteDia(d.maxAutoClienteDia());
        if (d.disparosPorDia() != null) c.setDisparosPorDia(d.disparosPorDia());
        return ConfigDto.de(config.save(c));
    }

    /** Replay: as últimas 50 execuções de uma conversa, da mais nova para a mais antiga. */
    @GetMapping("/api/agente/runs")
    public List<RunDto> replay(@RequestParam Long conversaId) {
        return runs.findTop50ByConversaIdOrderByIdDesc(conversaId).stream().map(RunDto::de).toList();
    }

    @GetMapping("/api/agente/metricas")
    public MetricasDto metricas(@RequestParam(defaultValue = "30") int dias) {
        int d = Math.max(1, Math.min(dias, 365));
        LocalDateTime desde = LocalDateTime.now(clock).minusDays(d);
        List<Mensagem> doPeriodo = mensagens.findByCriadaEmAfter(desde);

        // conversas em que o cliente escreveu no período; primeira entrada e primeira resposta enviada depois dela
        Map<Long, LocalDateTime> primeiraEntrada = new HashMap<>();
        for (Mensagem m : doPeriodo) {
            if (m.getDirecao() == Direcao.ENTRADA) primeiraEntrada.merge(m.getConversaId(), m.getCriadaEm(), (a, b) -> a.isBefore(b) ? a : b);
        }
        Map<Long, LocalDateTime> primeiraResposta = new HashMap<>();
        for (Mensagem m : doPeriodo) {
            LocalDateTime e = primeiraEntrada.get(m.getConversaId());
            if (m.getDirecao() == Direcao.SAIDA && m.getStatus() == Status.ENVIADA && (m.getAutor() == Autor.IA || m.getAutor() == Autor.EQUIPE)
                    && e != null && !m.getCriadaEm().isBefore(e)) {
                primeiraResposta.merge(m.getConversaId(), m.getCriadaEm(), (a, b) -> a.isBefore(b) ? a : b);
            }
        }
        long somaSeg = 0;
        for (var en : primeiraResposta.entrySet()) somaSeg += Duration.between(primeiraEntrada.get(en.getKey()), en.getValue()).toSeconds();
        long tempoMedio = primeiraResposta.isEmpty() ? 0 : somaSeg / primeiraResposta.size();

        int agendaram = 0;
        for (Conversa c : conversas.findAllById(primeiraEntrada.keySet())) {
            if (c.getEstadoIa() != null && agendou(c.getEstadoIa())) agendaram++;
        }

        List<AgenteRun> execucoes = runs.findByCriadoEmAfter(desde);
        Set<Long> comRun = new HashSet<>();
        Set<Long> comPassagem = new HashSet<>();
        BigDecimal custo = BigDecimal.ZERO;
        int erros = 0;
        for (AgenteRun r : execucoes) {
            comRun.add(r.getConversaId());
            if (r.isHandoff()) comPassagem.add(r.getConversaId());
            custo = custo.add(r.getCustoUsd());
            if (r.getErro() != null) erros++;
        }
        int total = primeiraEntrada.size();
        BigDecimal porConversa = comRun.isEmpty() ? BigDecimal.ZERO : custo.divide(BigDecimal.valueOf(comRun.size()), 6, RoundingMode.HALF_UP);
        return new MetricasDto(d, total, primeiraResposta.size(), tempoMedio, agendaram, total == 0 ? 0 : arredondar(100.0 * agendaram / total), custo, porConversa,
                comPassagem.size(), comRun.isEmpty() ? 0 : arredondar(100.0 * comPassagem.size() / comRun.size()), execucoes.size(), erros);
    }

    private boolean agendou(String estadoJson) {
        try {
            return json.readTree(estadoJson).path("agendamentoId").isNumber();
        } catch (JsonProcessingException e) {
            return false;
        }
    }

    private static double arredondar(double v) {
        return Math.round(v * 10) / 10.0;
    }
}
