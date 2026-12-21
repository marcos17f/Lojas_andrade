package br.com.marcoslab.lojasandrade.crm;

import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

/** Canal de avisos em tempo real. O navegador abre com o login da sessão e recarrega o quadro a cada aviso. */
@RestController
public class StreamController {

    private final StreamService stream;

    public StreamController(StreamService stream) {
        this.stream = stream;
    }

    @GetMapping(value = "/api/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter assinar() {
        return stream.assinar();
    }
}
