package br.com.marcoslab.lojasandrade.whatsapp;

import br.com.marcoslab.lojasandrade.erro.Erros;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Endereço que a Meta chama. Público na cadeia de segurança, protegido pela assinatura do corpo. */
@RestController
public class WebhookController {

    private final WebhookService webhook;
    private final MensagensPendentes pendentes;

    public WebhookController(WebhookService webhook, MensagensPendentes pendentes) {
        this.webhook = webhook;
        this.pendentes = pendentes;
    }

    /** A Meta confere o endereço uma vez, ao cadastrar o webhook. */
    @GetMapping("/api/whatsapp/webhook")
    public ResponseEntity<String> verificar(@RequestParam(name = "hub.mode", required = false) String modo,
                                            @RequestParam(name = "hub.verify_token", required = false) String token,
                                            @RequestParam(name = "hub.challenge", required = false) String desafio) {
        if ("subscribe".equals(modo) && desafio != null && webhook.tokenDeVerificacaoConfere(token)) {
            return ResponseEntity.ok().contentType(MediaType.TEXT_PLAIN).body(desafio);
        }
        return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
    }

    @PostMapping("/api/whatsapp/webhook")
    public ResponseEntity<Void> receber(@RequestBody byte[] corpo, @RequestHeader(name = "X-Hub-Signature-256", required = false) String assinatura) {
        if (!webhook.configurado()) return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE).build();
        if (!webhook.assinaturaValida(corpo, assinatura)) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        try {
            webhook.processar(corpo);
        } catch (Erros.Validacao e) {
            throw e; // corpo inválido: tentar de novo não adianta
        } catch (RuntimeException e) {
            pendentes.guardar(MensagensPendentes.META, corpo, e);
        }
        return ResponseEntity.ok().build();
    }

    /** Endereço que a Evolution chama (evento MESSAGES_UPSERT), com ?token= igual a EVOLUTION_WEBHOOK_TOKEN. */
    @PostMapping("/api/whatsapp/evolution")
    public ResponseEntity<Void> receberEvolution(@RequestBody byte[] corpo, @RequestParam(name = "token", required = false) String token) {
        if (!webhook.tokenEvolutionConfere(token)) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        try {
            webhook.processarEvolution(corpo);
        } catch (Erros.Validacao e) {
            throw e;
        } catch (RuntimeException e) {
            // qualquer outro erro (banco fora, funil quebrado…): a mensagem do cliente fica guardada e entra depois
            pendentes.guardar(MensagensPendentes.EVOLUTION, corpo, e);
        }
        return ResponseEntity.ok().build();
    }
}
