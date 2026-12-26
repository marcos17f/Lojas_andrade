package br.com.marcoslab.lojasandrade.config;

import br.com.marcoslab.lojasandrade.agente.AgenteRepos.RunRepository;
import br.com.marcoslab.lojasandrade.agente.AgenteRun;
import br.com.marcoslab.lojasandrade.crm.CrmService;
import br.com.marcoslab.lojasandrade.crm.Mensagem.Tipo;
import br.com.marcoslab.lojasandrade.followup.FollowupJob;
import br.com.marcoslab.lojasandrade.followup.FollowupRepos.JobRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

/** Limpeza diária: apaga o que é velho e encerrado, preserva o que a agente e os relatórios ainda usam. Banco próprio. */
@SpringBootTest(properties = "spring.datasource.url=jdbc:h2:mem:limpeza;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DEFAULT_NULL_ORDERING=HIGH")
class LimpezaTest {

    @Autowired
    Limpeza limpeza;
    @Autowired
    CrmService crm;
    @Autowired
    RunRepository runs;
    @Autowired
    JobRepository jobs;

    private final LocalDateTime agora = LocalDateTime.now(ZoneId.of("America/Sao_Paulo"));

    private AgenteRun run(Long conversa, Long mensagemId, int diasAtras) {
        AgenteRun r = new AgenteRun();
        r.setConversaId(conversa);
        r.setModo("AUTOMATICO");
        r.setMensagemId(mensagemId);
        r.setCriadoEm(agora.minusDays(diasAtras));
        return runs.save(r);
    }

    private FollowupJob job(Long conversa, FollowupJob.Tipo tipo, FollowupJob.Status status, int diasAtras) {
        FollowupJob j = new FollowupJob();
        j.setConversaId(conversa);
        j.setTipo(tipo);
        j.setStatus(status);
        j.setExecutarEm(agora.minusDays(diasAtras));
        j.setCriadoEm(agora.minusDays(diasAtras));
        if (status != FollowupJob.Status.PENDENTE) j.setExecutadoEm(agora.minusDays(diasAtras));
        return jobs.save(j);
    }

    @Test
    void apagaOVelhoEncerradoEPreservaOQueAindaEhUsado() {
        Long conversa = crm.registrarEntrada(new CrmService.Entrada("5511900000555", "Cliente", "wamid." + UUID.randomUUID(), Tipo.TEXTO, "oi", null, null, null)).conversa().getId();
        AgenteRun velhoSemMarco = run(conversa, null, 200);
        AgenteRun velhoAntigoMarco = run(conversa, 1L, 150);
        AgenteRun ultimoMarco = run(conversa, 2L, 120); // velho, mas é a última resposta registrada: fica
        AgenteRun recente = run(conversa, null, 5);

        FollowupJob enviadoVelho = job(conversa, FollowupJob.Tipo.REENGAJAMENTO_1, FollowupJob.Status.ENVIADO, 100);
        FollowupJob pendenteVelho = job(conversa, FollowupJob.Tipo.LEMBRETE_1H, FollowupJob.Status.PENDENTE, 100);
        FollowupJob disparoVelho = job(conversa, FollowupJob.Tipo.DISPARO, FollowupJob.Status.ENVIADO, 100);
        FollowupJob enviadoRecente = job(conversa, FollowupJob.Tipo.REENGAJAMENTO_2, FollowupJob.Status.ENVIADO, 10);

        int[] apagados = limpeza.limpar();

        assertThat(apagados).containsExactly(2, 1);
        assertThat(runs.existsById(velhoSemMarco.getId())).isFalse();
        assertThat(runs.existsById(velhoAntigoMarco.getId())).isFalse();
        assertThat(runs.existsById(ultimoMarco.getId())).as("a agente sabe até onde respondeu por esta execução").isTrue();
        assertThat(runs.existsById(recente.getId())).isTrue();
        assertThat(runs.findFirstByConversaIdAndMensagemIdIsNotNullOrderByIdDesc(conversa)).get().extracting(AgenteRun::getMensagemId).isEqualTo(2L);

        assertThat(jobs.existsById(enviadoVelho.getId())).isFalse();
        assertThat(jobs.existsById(pendenteVelho.getId())).as("pendente nunca é apagado").isTrue();
        assertThat(jobs.existsById(disparoVelho.getId())).as("disparo entra no relatório da campanha").isTrue();
        assertThat(jobs.existsById(enviadoRecente.getId())).isTrue();
    }
}
