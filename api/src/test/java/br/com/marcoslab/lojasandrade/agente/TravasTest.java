package br.com.marcoslab.lojasandrade.agente;

import br.com.marcoslab.lojasandrade.crm.CrmService;
import br.com.marcoslab.lojasandrade.crm.Mensagem.Tipo;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import static org.assertj.core.api.Assertions.assertThat;

/** A trava de cada conversa sai do mapa quando a execução termina: a memória não cresce uma trava por conversa para sempre. */
@SpringBootTest
class TravasTest {

    @Autowired
    AgenteService agente;
    @Autowired
    CrmService crm;

    @Test
    void travaSaiDoMapaDepoisDeProcessarMesmoComChamadasSimultaneas() throws Exception {
        List<Long> conversas = new ArrayList<>();
        for (int i = 0; i < 5; i++) {
            conversas.add(crm.registrarEntrada(new CrmService.Entrada("551190000070" + i, "C" + i, "wamid." + UUID.randomUUID(), Tipo.TEXTO, "oi", null, null, null)).conversa().getId());
        }
        assertThat(agente.aguardarOcioso(Duration.ofSeconds(15))).isTrue();

        ExecutorService pool = Executors.newFixedThreadPool(8);
        CountDownLatch largada = new CountDownLatch(1);
        List<Future<?>> tarefas = new ArrayList<>();
        for (int rodada = 0; rodada < 4; rodada++) {
            for (Long id : conversas) {
                tarefas.add(pool.submit(() -> {
                    largada.await();
                    agente.processar(id);
                    return null;
                }));
            }
        }
        largada.countDown();
        for (Future<?> f : tarefas) f.get(); // nenhuma exceção (unlock de trava alheia, etc.)
        pool.shutdown();

        assertThat(agente.aguardarOcioso(Duration.ofSeconds(15))).isTrue();
        assertThat(agente.travasGuardadas()).isZero();
    }
}
