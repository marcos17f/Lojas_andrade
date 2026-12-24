package br.com.marcoslab.lojasandrade.agente;

import br.com.marcoslab.lojasandrade.followup.FollowupJob;
import br.com.marcoslab.lojasandrade.followup.FollowupRunner;
import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;
import java.time.LocalTime;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** Horário e limites: a janela empurra a mensagem para o próximo horário permitido, sem perder. */
class JanelaEnvioTest {

    final JanelaEnvio j = new JanelaEnvio(LocalTime.of(9, 0), LocalTime.of(20, 0), false);

    @Test
    void dentroFicaForaVaiParaOProximoHorario() {
        LocalDateTime terca10h = LocalDateTime.of(2026, 12, 22, 10, 0);
        assertEquals(terca10h, j.proximo(terca10h));
        assertEquals(LocalDateTime.of(2026, 12, 22, 9, 0), j.proximo(LocalDateTime.of(2026, 12, 22, 7, 30)), "cedo: hoje às 9h");
        assertEquals(LocalDateTime.of(2026, 12, 23, 9, 0), j.proximo(LocalDateTime.of(2026, 12, 22, 20, 0)), "o fim não entra: amanhã às 9h");
        assertEquals(LocalDateTime.of(2026, 12, 28, 9, 0), j.proximo(LocalDateTime.of(2026, 12, 26, 21, 0)), "sábado à noite pula o domingo");
        assertEquals(LocalDateTime.of(2026, 12, 28, 9, 0), j.proximo(LocalDateTime.of(2026, 12, 27, 8, 0)), "domingo cedo também pula");
        JanelaEnvio comDomingo = new JanelaEnvio(LocalTime.of(9, 0), LocalTime.of(20, 0), true);
        assertEquals(LocalDateTime.of(2026, 12, 27, 9, 0), comDomingo.proximo(LocalDateTime.of(2026, 12, 26, 21, 0)));
    }

    @Test
    void soAsComerciaisSeguemAJanela() {
        assertTrue(FollowupRunner.comercialPublico(FollowupJob.Tipo.REENGAJAMENTO_2));
        assertTrue(FollowupRunner.comercialPublico(FollowupJob.Tipo.POS_VENDA));
        assertTrue(FollowupRunner.comercialPublico(FollowupJob.Tipo.ESQUECIDO_7D));
        assertFalse(FollowupRunner.comercialPublico(FollowupJob.Tipo.LEMBRETE_1H), "lembrete do horário marcado sai na hora");
        assertFalse(FollowupRunner.comercialPublico(FollowupJob.Tipo.OS_PRONTA));
    }
}
