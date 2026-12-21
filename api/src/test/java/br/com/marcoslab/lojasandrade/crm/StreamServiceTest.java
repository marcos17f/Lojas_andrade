package br.com.marcoslab.lojasandrade.crm;

import org.junit.jupiter.api.Test;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.io.IOException;
import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;

class StreamServiceTest {

    @Test
    void avisaTodosOsAssinantesEDescartaOsQueCairam() {
        StreamService s = new StreamService();
        List<String> recebidos = new ArrayList<>();
        SseEmitter ok = new SseEmitter() {
            @Override
            public void send(SseEventBuilder b) {
                recebidos.add("ok");
            }
        };
        SseEmitter caiu = new SseEmitter() {
            @Override
            public void send(SseEventBuilder b) throws IOException {
                throw new IOException("conexão fechada");
            }
        };
        s.registrar(ok);
        s.registrar(caiu);
        assertEquals(2, s.assinantes());

        s.aoMudar(new QuadroMudou());
        assertEquals(1, recebidos.size());
        assertEquals(1, s.assinantes(), "quem caiu sai da lista");

        s.aoMudar(new QuadroMudou());
        assertEquals(2, recebidos.size());
    }
}
