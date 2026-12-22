package br.com.marcoslab.lojasandrade.whatsapp;

import br.com.marcoslab.lojasandrade.erro.Erros;
import com.fasterxml.jackson.databind.JsonNode;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import java.net.http.HttpClient;
import java.time.Duration;
import java.util.List;
import java.util.Map;

/** Envio pela Cloud API da Meta. Só existe quando há WHATSAPP_ACCESS_TOKEN (e não há EVOLUTION_URL, que tem prioridade). */
@Component
@ConditionalOnExpression("!'${app.whatsapp.access-token:}'.isEmpty() and '${app.whatsapp.evolution.url:}'.isEmpty()")
public class MetaEnviador implements EnviadorWhatsApp {

    private final RestClient http;
    private final String phoneNumberId;

    public MetaEnviador(@Value("${app.whatsapp.api-base:https://graph.facebook.com/v21.0}") String base, @Value("${app.whatsapp.access-token}") String token,
                        @Value("${app.whatsapp.phone-number-id:}") String phoneNumberId) {
        JdkClientHttpRequestFactory reqFactory = new JdkClientHttpRequestFactory(
                HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build());
        reqFactory.setReadTimeout(Duration.ofSeconds(20));
        this.http = RestClient.builder().requestFactory(reqFactory).baseUrl(base).defaultHeader("Authorization", "Bearer " + token).build();
        this.phoneNumberId = phoneNumberId;
    }

    private String enviar(Map<String, Object> corpo) {
        try {
            JsonNode r = http.post().uri("/{id}/messages", phoneNumberId).contentType(MediaType.APPLICATION_JSON).body(corpo)
                    .retrieve().body(JsonNode.class);
            String wamid = r == null ? "" : r.path("messages").path(0).path("id").asText("");
            if (wamid.isEmpty()) throw new Erros.Indisponivel("O WhatsApp não confirmou o envio.");
            return wamid;
        } catch (RestClientException e) {
            // o corpo da mensagem não vai para o log (privacidade do cliente)
            throw new Erros.Indisponivel("Não foi possível enviar pelo WhatsApp agora. Tente de novo em instantes.");
        }
    }

    @Override
    public String enviarTexto(String para, String texto) {
        return enviar(Map.of("messaging_product", "whatsapp", "to", para, "type", "text", "text", Map.of("body", texto)));
    }

    @Override
    public String enviarImagem(String para, String url, String legenda) {
        Map<String, Object> imagem = legenda == null ? Map.of("link", url) : Map.of("link", url, "caption", legenda);
        return enviar(Map.of("messaging_product", "whatsapp", "to", para, "type", "image", "image", imagem));
    }

    @Override
    public String enviarModelo(String para, String nomeModelo, List<String> parametros, String textoRenderizado) {
        List<Map<String, String>> params = parametros.stream().map(p -> Map.of("type", "text", "text", p)).toList();
        Map<String, Object> modelo = Map.of("name", nomeModelo, "language", Map.of("code", "pt_BR"),
                "components", List.of(Map.of("type", "body", "parameters", params)));
        return enviar(Map.of("messaging_product", "whatsapp", "to", para, "type", "template", "template", modelo));
    }
}
