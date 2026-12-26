package br.com.marcoslab.lojasandrade.whatsapp;

import br.com.marcoslab.lojasandrade.agente.AgenteRepos.RunRepository;
import br.com.marcoslab.lojasandrade.crm.CrmRepos.ColunaRepository;
import br.com.marcoslab.lojasandrade.crm.CrmService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Clock;
import java.time.Duration;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Autoverificação: a cada 15 min confere o que faz a loja perder cliente sem ninguém ver (funil sem etapas, WhatsApp
 * desconectado, mensagens presas, IA dando erro). Problema novo vai para o WhatsApp de ALERTA_WHATSAPP (das 7h às 22h)
 * e aparece no sino do painel do dono (/api/sistema/saude, só DONO em SegurancaConfig).
 */
@RestController
public class Vigia {

    private static final Logger log = LoggerFactory.getLogger(Vigia.class);
    static final int ERROS_DA_IA = 3;

    private final CrmService crm;
    private final ColunaRepository colunas;
    private final ObjectProvider<EvolutionEnviador> evolution;
    private final MensagensPendentes pendentes;
    private final RunRepository runs;
    private final ObjectProvider<EnviadorWhatsApp> enviador;
    private final String numeroAlerta;
    private final Clock clock;
    private volatile Set<String> jaAvisados = Set.of();

    public Vigia(CrmService crm, ColunaRepository colunas, ObjectProvider<EvolutionEnviador> evolution, MensagensPendentes pendentes, RunRepository runs,
                 ObjectProvider<EnviadorWhatsApp> enviador, @Value("${app.alerta.whatsapp:}") String numeroAlerta, Clock clock) {
        this.crm = crm;
        this.colunas = colunas;
        this.evolution = evolution;
        this.pendentes = pendentes;
        this.runs = runs;
        this.enviador = enviador;
        this.numeroAlerta = numeroAlerta.replaceAll("\\D", "");
        this.clock = clock;
    }

    /** O que está errado agora; vazio = tudo certo. */
    public List<String> problemas() {
        List<String> p = new ArrayList<>();
        if (colunas.findByFunilIdOrderByPosicao(crm.funilPadrao().getId()).isEmpty()) {
            p.add("O funil de atendimento está sem etapas: as conversas novas não têm onde entrar.");
        }
        EvolutionEnviador evo = evolution.getIfAvailable();
        if (evo != null) {
            String estado;
            try {
                estado = evo.estado();
            } catch (RuntimeException e) {
                estado = "desconhecido";
            }
            if ("desconhecido".equals(estado)) p.add("Não foi possível falar com o servidor do WhatsApp (Evolution).");
            else if (!"open".equals(estado)) p.add("WhatsApp desconectado: leia o QR code de novo na tela WhatsApp do painel.");
        }
        long presas = pendentes.presasHaMais(Duration.ofMinutes(10));
        if (presas > 0) p.add(presas + " mensagem(ns) de cliente no WhatsApp ainda não entraram no sistema (o sistema segue tentando).");
        long erros = runs.findByCriadoEmAfter(LocalDateTime.now(clock).minusMinutes(30)).stream().filter(r -> r.getErro() != null).count();
        if (erros >= ERROS_DA_IA) p.add("A IA deu erro em " + erros + " respostas nos últimos 30 minutos.");
        return p;
    }

    @GetMapping("/api/sistema/saude")
    public Map<String, List<String>> saude() {
        return Map.of("problemas", problemas());
    }

    @Scheduled(cron = "${app.vigia.cron:0 */15 * * * *}")
    public void verificar() {
        List<String> agora = problemas();
        agora.forEach(x -> log.warn("Autoverificação: {}", x));
        Set<String> novos = new LinkedHashSet<>(agora);
        novos.removeAll(jaAvisados);
        if (!novos.isEmpty() && avisar(novos)) jaAvisados = Set.copyOf(agora);
        else if (agora.isEmpty()) jaAvisados = Set.of(); // resolvido: se voltar, avisa de novo
    }

    /** Manda o aviso no WhatsApp do responsável; false se não deu (sem número, de madrugada ou WhatsApp fora). */
    boolean avisar(Set<String> novos) {
        LocalTime hora = LocalTime.now(clock);
        EnviadorWhatsApp e = enviador.getIfAvailable();
        if (numeroAlerta.isEmpty() || e == null || hora.isBefore(LocalTime.of(7, 0)) || !hora.isBefore(LocalTime.of(22, 0))) return false;
        try {
            e.enviarTexto(numeroAlerta, "⚠️ Sistema da loja precisa de atenção:\n- " + String.join("\n- ", novos));
            return true;
        } catch (RuntimeException ex) {
            log.warn("Autoverificação: não consegui mandar o aviso no WhatsApp ({})", ex.getClass().getSimpleName());
            return false;
        }
    }
}
