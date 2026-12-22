package br.com.marcoslab.lojasandrade.whatsapp;

import br.com.marcoslab.lojasandrade.erro.Erros;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Conexão do WhatsApp pela Evolution: status da instância, QR para parear e desconectar. Só o dono (ver SegurancaConfig). */
@RestController
public class ConexaoController {

    public record Status(boolean configurado, String servidor, String instancia, String estado) {
    }

    public record Qr(String base64, boolean conectado) {
    }

    private final ObjectProvider<EvolutionEnviador> evolution;

    public ConexaoController(ObjectProvider<EvolutionEnviador> evolution) {
        this.evolution = evolution;
    }

    private EvolutionEnviador exigir() {
        EvolutionEnviador e = evolution.getIfAvailable();
        if (e == null) throw new Erros.Conflito("A Evolution não está configurada (EVOLUTION_URL).");
        return e;
    }

    @GetMapping("/api/whatsapp/status")
    public Status status() {
        EvolutionEnviador e = evolution.getIfAvailable();
        if (e == null) return new Status(false, null, null, null);
        return new Status(true, e.servidor(), e.instancia(), e.estado());
    }

    @GetMapping("/api/whatsapp/qr")
    public Qr qr() {
        EvolutionEnviador e = exigir();
        if ("open".equals(e.estado())) return new Qr(null, true);
        return new Qr(e.qrCodeBase64(), false);
    }

    @PostMapping("/api/whatsapp/desconectar")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void desconectar() {
        exigir().desconectar();
    }
}
