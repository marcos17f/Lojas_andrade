package br.com.marcoslab.lojasandrade.agente;

import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class ConferemTest {

    @Test
    void recusaReescritaQueDizQueJaFoiFeitoOQueSoSeraFeito() {
        List<String> base = List.of("Perfeito! Vou reservar uma vaga pra você 😊");
        assertFalse(AgenteService.conferem(base, List.of("Combinado, reserva feita pra você!")));
        assertFalse(AgenteService.conferem(base, List.of("Já deixei tudo agendado pra você!")));
        assertFalse(AgenteService.conferem(base, List.of("Pronto, já reservei sua vaga!")));
        assertTrue(AgenteService.conferem(base, List.of("Beleza! Já vou reservar uma vaga pra você 😊")));
    }

    @Test
    void aceitaConclusaoQueOTextoBaseJaDiz() {
        List<String> base = List.of("Agendado, Maria! Amanhã às 09:00. Sua OS já está aberta: OS-00001.");
        assertTrue(AgenteService.conferem(base, List.of("Agendado, Maria! 😊 Amanhã às 09:00, e sua OS já tá aberta: OS-00001.")));
    }
}
