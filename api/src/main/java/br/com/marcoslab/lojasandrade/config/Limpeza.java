package br.com.marcoslab.lojasandrade.config;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.LocalDateTime;

/**
 * Limpeza diária do que só cresce e ninguém consulta depois de meses (o banco grátis tem 1 GB):
 * execuções da agente e follow-ups já encerrados, com mais de {@code app.limpeza.dias} dias.
 * Preserva a última execução bem-sucedida de cada conversa (é dela que a agente sabe até onde já respondeu)
 * e os disparos de campanha (entram nos relatórios das campanhas).
 */
@Component
public class Limpeza {

    private static final Logger log = LoggerFactory.getLogger(Limpeza.class);

    private final JdbcTemplate jdbc;
    private final Clock clock;
    private final int dias;

    public Limpeza(JdbcTemplate jdbc, Clock clock, @Value("${app.limpeza.dias:90}") int dias) {
        this.jdbc = jdbc;
        this.clock = clock;
        this.dias = dias;
    }

    @Scheduled(cron = "${app.limpeza.cron:0 30 3 * * *}")
    @Transactional
    public int[] limpar() {
        LocalDateTime corte = LocalDateTime.now(clock).minusDays(dias);
        int runs = jdbc.update("""
                DELETE FROM agente_run WHERE criado_em < ?
                  AND id NOT IN (SELECT MAX(id) FROM agente_run WHERE mensagem_id IS NOT NULL GROUP BY conversa_id)""", corte);
        int jobs = jdbc.update("""
                DELETE FROM followup_job WHERE status <> 'PENDENTE' AND tipo <> 'DISPARO'
                  AND COALESCE(executado_em, criado_em) < ?""", corte);
        if (runs + jobs > 0) log.info("Limpeza: {} execuções da agente e {} follow-ups com mais de {} dias", runs, jobs, dias);
        return new int[] {runs, jobs};
    }
}
