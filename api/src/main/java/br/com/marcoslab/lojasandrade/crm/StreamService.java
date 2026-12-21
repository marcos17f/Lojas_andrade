package br.com.marcoslab.lojasandrade.crm;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.io.IOException;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

/** Tempo real do Kanban: quem tem a tela aberta recebe um aviso quando algo muda e recarrega o quadro. */
@Service
public class StreamService {

    private static final Logger log = LoggerFactory.getLogger(StreamService.class);
    /** Passado esse tempo a conexão cai e o navegador reconecta sozinho. */
    static final long VALIDADE_MS = 30 * 60 * 1000L;

    private final Set<SseEmitter> emissores = ConcurrentHashMap.newKeySet();

    public SseEmitter assinar() {
        SseEmitter e = new SseEmitter(VALIDADE_MS);
        registrar(e);
        try {
            e.send(SseEmitter.event().name("pronto").data("{}"));
        } catch (IOException ex) {
            emissores.remove(e);
        }
        return e;
    }

    void registrar(SseEmitter e) {
        emissores.add(e);
        e.onCompletion(() -> emissores.remove(e));
        e.onTimeout(() -> emissores.remove(e));
        e.onError(x -> emissores.remove(e));
    }

    int assinantes() {
        return emissores.size();
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT, fallbackExecution = true)
    public void aoMudar(QuadroMudou e) {
        for (SseEmitter em : emissores) {
            try {
                em.send(SseEmitter.event().name("quadro").data("{}"));
            } catch (IOException | IllegalStateException ex) {
                emissores.remove(em);
                log.debug("Assinante do tempo real saiu");
            }
        }
    }
}
