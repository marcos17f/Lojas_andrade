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
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** Envio pela Evolution API (WhatsApp conectado por QR code). Só existe quando há EVOLUTION_URL; tem prioridade sobre a Meta. */
@Component
@ConditionalOnExpression("!'${app.whatsapp.evolution.url:}'.isEmpty()")
public class EvolutionEnviador implements EnviadorWhatsApp, MidiaDoWhatsApp {

    private static final org.slf4j.Logger log = org.slf4j.LoggerFactory.getLogger(EvolutionEnviador.class);

    private final RestClient http;
    private final String servidor;
    private final String instancia;

    public EvolutionEnviador(@Value("${app.whatsapp.evolution.url}") String base, @Value("${app.whatsapp.evolution.api-key:}") String chave,
                             @Value("${app.whatsapp.evolution.instancia:}") String instancia) {
        JdkClientHttpRequestFactory reqFactory = new JdkClientHttpRequestFactory(
                HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build());
        reqFactory.setReadTimeout(Duration.ofSeconds(20));
        this.http = RestClient.builder().requestFactory(reqFactory).baseUrl(base).defaultHeader("apikey", chave).build();
        this.servidor = base;
        this.instancia = instancia;
    }

    public String servidor() {
        return servidor;
    }

    public String instancia() {
        return instancia;
    }

    /** Estado da conexão do aparelho: "open" (conectado), "connecting", "close" ou "desconhecido". */
    public String estado() {
        return consultar("/instance/connectionState/{instancia}").path("instance").path("state").asText("desconhecido");
    }

    /** QR em base64 (data URL) para parear o WhatsApp da loja; null quando a Evolution não devolve um. */
    public String qrCodeBase64() {
        JsonNode n = consultar("/instance/connect/{instancia}");
        String b64 = n.path("base64").asText(null);
        return b64 != null ? b64 : n.path("qrcode").path("base64").asText(null);
    }

    /** Desconecta o aparelho (logout): depois dá para parear outro número pelo QR. */
    public void desconectar() {
        try {
            http.delete().uri("/instance/logout/{instancia}", instancia).retrieve().toBodilessEntity();
        } catch (RestClientException e) {
            throw new Erros.Indisponivel("Não foi possível falar com a Evolution agora. Tente de novo em instantes.");
        }
    }

    /** POST /chat/getBase64FromMediaMessage/{instancia}: devolve base64 e mimetype da mensagem. */
    @Override
    public java.util.Optional<Arquivo> baixarMidia(String idMensagem) {
        try {
            JsonNode r = http.post().uri("/chat/getBase64FromMediaMessage/{instancia}", instancia).contentType(MediaType.APPLICATION_JSON)
                    .body(Map.of("message", Map.of("key", Map.of("id", idMensagem)), "convertToMp4", false)).retrieve().body(JsonNode.class);
            String b64 = r == null ? "" : r.path("base64").asText("");
            // base64 ocupa 4/3 do arquivo: confere o tamanho antes de decodificar
            if (b64.isBlank() || b64.length() > MAX_BYTES / 3L * 4 + 4) return java.util.Optional.empty();
            return java.util.Optional.of(new Arquivo(java.util.Base64.getMimeDecoder().decode(b64), r.path("mimetype").asText("application/octet-stream")));
        } catch (RestClientException | IllegalArgumentException e) {
            log.warn("Não foi possível baixar a mídia da Evolution: {}", e.getClass().getSimpleName());
            return java.util.Optional.empty();
        }
    }

    private JsonNode consultar(String rota) {
        try {
            JsonNode r = http.get().uri(rota, instancia).retrieve().body(JsonNode.class);
            return r == null ? com.fasterxml.jackson.databind.node.MissingNode.getInstance() : r;
        } catch (RestClientException e) {
            log.warn("Evolution não respondeu em {}: {}", rota, e.toString());
            throw new Erros.Indisponivel("Não foi possível falar com a Evolution agora. Tente de novo em instantes.");
        }
    }

    private String enviar(String rota, Map<String, Object> corpo) {
        try {
            JsonNode r = http.post().uri("/message/{rota}/{instancia}", rota, instancia).contentType(MediaType.APPLICATION_JSON).body(corpo)
                    .retrieve().body(JsonNode.class);
            String id = r == null ? "" : r.path("key").path("id").asText("");
            if (id.isEmpty()) throw new Erros.Indisponivel("O WhatsApp não confirmou o envio.");
            return id;
        } catch (RestClientException e) {
            // o corpo da mensagem não vai para o log (privacidade do cliente)
            throw new Erros.Indisponivel("Não foi possível enviar pelo WhatsApp agora. Tente de novo em instantes.");
        }
    }

    @Override
    public String enviarTexto(String para, String texto) {
        return enviar("sendText", Map.of("number", para, "text", texto));
    }

    @Override
    public String enviarImagem(String para, String url, String legenda) {
        Map<String, Object> corpo = new HashMap<>(Map.of("number", para, "mediatype", "image", "media", url));
        if (legenda != null) corpo.put("caption", legenda);
        return enviar("sendMedia", corpo);
    }

    @Override
    public boolean temJanela24h() {
        return false;
    }

    /** A Evolution não tem modelos da Meta nem janela de 24 h: o texto já renderizado sai como mensagem comum. */
    @Override
    public String enviarModelo(String para, String nomeModelo, List<String> parametros, String textoRenderizado) {
        return enviarTexto(para, textoRenderizado);
    }
}
