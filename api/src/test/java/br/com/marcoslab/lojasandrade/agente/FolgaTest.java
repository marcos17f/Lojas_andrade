package br.com.marcoslab.lojasandrade.agente;

import org.junit.jupiter.api.Test;

import java.time.LocalDate;

import static org.assertj.core.api.Assertions.assertThat;

class FolgaTest {

    @Test
    void iaFolgaSoNoDomingo() {
        LocalDate segunda = LocalDate.of(2026, 12, 21);
        for (int i = 0; i < 6; i++) assertThat(AgenteService.deFolga(segunda.plusDays(i))).as(segunda.plusDays(i).getDayOfWeek().name()).isFalse();
        assertThat(AgenteService.deFolga(LocalDate.of(2026, 12, 27))).as("domingo").isTrue();
    }
}
