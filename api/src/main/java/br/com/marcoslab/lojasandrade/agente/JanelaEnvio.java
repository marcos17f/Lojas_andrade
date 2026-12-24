package br.com.marcoslab.lojasandrade.agente;

import java.time.DayOfWeek;
import java.time.LocalDateTime;
import java.time.LocalTime;

/** Quando as mensagens automáticas comerciais podem sair: de {@code abre} até antes de {@code fecha}, de segunda a sábado (e domingo, se ligado). */
public record JanelaEnvio(LocalTime abre, LocalTime fecha, boolean domingo) {

    /** O padrão histórico dos disparos: segunda a sábado, 8h às 18h. */
    public static final JanelaEnvio PADRAO = new JanelaEnvio(LocalTime.of(8, 0), LocalTime.of(18, 0), false);

    public boolean dentro(LocalDateTime t) {
        return (domingo || t.getDayOfWeek() != DayOfWeek.SUNDAY) && !t.toLocalTime().isBefore(abre) && t.toLocalTime().isBefore(fecha);
    }

    /** O horário permitido mais próximo a partir de t (o próprio t, se já pode). */
    public LocalDateTime proximo(LocalDateTime t) {
        for (int i = 0; i < 10; i++) {
            if (dentro(t)) return t;
            t = t.toLocalTime().isBefore(abre) && (domingo || t.getDayOfWeek() != DayOfWeek.SUNDAY) ? t.toLocalDate().atTime(abre) : t.toLocalDate().plusDays(1).atTime(abre);
        }
        return t;
    }
}
