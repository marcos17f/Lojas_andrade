package br.com.marcoslab.lojasandrade.whatsapp;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.List;

/**
 * Rede de segurança do webhook: mensagem que deu erro ao gravar não se perde. Fica em webhook_pendente e o sistema
 * tenta de novo (2 min, 4 min, 8 min… até 30 min entre tentativas). Gravar é idempotente pelo wamid, então repetir não duplica.
 */
@Service
public class MensagensPendentes {

    private static final Logger log = LoggerFactory.getLogger(MensagensPendentes.class);
    static final String EVOLUTION = "EVOLUTION";
    static final String META = "META";

    @Entity
    @Table(name = "webhook_pendente")
    public static class Pendente {
        @Id
        @GeneratedValue(strategy = GenerationType.IDENTITY)
        Long id;
        @Column(nullable = false)
        String origem;
        @Column(nullable = false)
        String corpo;
        String erro;
        int tentativas;
        @Column(name = "criado_em", nullable = false)
        LocalDateTime criadoEm;
        @Column(name = "proxima_em", nullable = false)
        LocalDateTime proximaEm;

        public int getTentativas() { return tentativas; }
    }

    public interface PendenteRepository extends JpaRepository<Pendente, Long> {
        List<Pendente> findTop50ByProximaEmLessThanEqualOrderById(LocalDateTime agora);

        long countByCriadoEmBefore(LocalDateTime antes);
    }

    private final PendenteRepository repo;
    private final WebhookService webhook;
    private final Clock clock;

    public MensagensPendentes(PendenteRepository repo, WebhookService webhook, Clock clock) {
        this.repo = repo;
        this.webhook = webhook;
        this.clock = clock;
    }

    public void guardar(String origem, byte[] corpo, RuntimeException e) {
        Pendente p = new Pendente();
        p.origem = origem;
        p.corpo = new String(corpo, StandardCharsets.UTF_8);
        p.erro = motivo(e);
        p.criadoEm = LocalDateTime.now(clock);
        p.proximaEm = p.criadoEm.plusMinutes(2);
        repo.save(p);
        log.warn("Mensagem do WhatsApp guardada para tentar de novo ({})", p.erro);
    }

    @Scheduled(cron = "${app.pendentes.cron:0 */2 * * * *}")
    public void reprocessar() {
        LocalDateTime agora = LocalDateTime.now(clock);
        for (Pendente p : repo.findTop50ByProximaEmLessThanEqualOrderById(agora)) {
            try {
                byte[] corpo = p.corpo.getBytes(StandardCharsets.UTF_8);
                if (EVOLUTION.equals(p.origem)) webhook.processarEvolution(corpo);
                else webhook.processar(corpo);
                repo.delete(p);
                log.info("Mensagem do WhatsApp guardada foi gravada na tentativa {}", p.tentativas + 1);
            } catch (RuntimeException e) {
                p.tentativas++;
                p.erro = motivo(e);
                p.proximaEm = agora.plusMinutes(Math.min(30, 1L << Math.min(p.tentativas + 1, 5)));
                repo.save(p);
            }
        }
    }

    /** Mensagens que já deviam ter entrado e continuam presas (para a autoverificação avisar). */
    public long presasHaMais(Duration idade) {
        return repo.countByCriadoEmBefore(LocalDateTime.now(clock).minus(idade));
    }

    private static String motivo(RuntimeException e) {
        String m = e.getClass().getSimpleName() + (e.getMessage() == null ? "" : ": " + e.getMessage());
        return m.length() > 300 ? m.substring(0, 300) : m;
    }
}
