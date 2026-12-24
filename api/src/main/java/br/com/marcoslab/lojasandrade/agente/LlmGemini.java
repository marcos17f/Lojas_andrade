package br.com.marcoslab.lojasandrade.agente;

import br.com.marcoslab.lojasandrade.erro.Erros;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.math.BigDecimal;
import java.net.URI;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.Base64;

/**
 * Gemini pela API generateContent (HTTP do JDK). Só existe com app.agente.provedor=gemini e GEMINI_API_KEY.
 * Herda do LlmClaude os prompts, a leitura do JSON e a conferência; troca só a chamada HTTP e a contagem de tokens.
 * Chave no cabeçalho x-goog-api-key (nunca na URL, que vai parar em log). Camada gratuita do Google pode usar o conteúdo para treino: só com dados fictícios.
 */
@Component
@ConditionalOnExpression("'${app.agente.provedor:claude}' == 'gemini' and !'${app.agente.gemini-api-key:}'.isEmpty()")
public class LlmGemini extends LlmClaude {

    private final String chave;
    private final String modelo;
    private final String base;

    public LlmGemini(ObjectMapper json, @Value("${app.agente.gemini-api-key}") String chave,
                     @Value("${app.agente.gemini-modelo:gemini-3.5-flash-lite}") String modelo,
                     @Value("${app.agente.gemini-url:https://generativelanguage.googleapis.com}") String base,
                     @Value("${app.agente.gemini-preco-entrada-usd-por-mtok:0.10}") BigDecimal precoEntrada,
                     @Value("${app.agente.gemini-preco-saida-usd-por-mtok:0.40}") BigDecimal precoSaida) {
        super(json, "", modelo, "", precoEntrada, precoSaida);
        this.chave = chave;
        this.modelo = modelo;
        this.base = base;
    }

    @Override
    Resposta chamarTexto(String sistema, String texto, int maxTokens) {
        ArrayNode partes = json.createArrayNode();
        partes.addObject().put("text", texto);
        return chamar(sistema, partes, maxTokens);
    }

    @Override
    public java.util.Optional<String> transcreverAudio(byte[] dados, String tipoMime) {
        // WhatsApp manda "audio/ogg; codecs=opus": o Gemini quer só o tipo
        String tipo = tipoMime == null ? "audio/ogg" : tipoMime.split(";")[0].trim();
        String t = chamarImagem("Você transcreve áudios de clientes de uma assistência técnica de celulares. Não invente nada.", dados, tipo,
                "Transcreva este áudio em português, exatamente o que a pessoa disse, sem comentários. Se não der para entender, responda só: ???", 400).texto().strip();
        return t.isBlank() || t.contains("???") ? java.util.Optional.empty() : java.util.Optional.of(t);
    }

    @Override
    Resposta chamarImagem(String sistema, byte[] dados, String tipoMime, String pergunta, int maxTokens) {
        ArrayNode partes = json.createArrayNode();
        partes.addObject().putObject("inline_data").put("mime_type", tipoMime).put("data", Base64.getEncoder().encodeToString(dados));
        partes.addObject().put("text", pergunta);
        return chamar(sistema, partes, maxTokens);
    }

    private Resposta chamar(String sistema, ArrayNode partes, int maxTokens) {
        ObjectNode corpo = json.createObjectNode();
        corpo.putObject("system_instruction").putArray("parts").addObject().put("text", sistema);
        corpo.putArray("contents").addObject().put("role", "user").set("parts", partes);
        // o "pensar" do Gemini também gasta tokens de saída: folga para ele não cortar a resposta
        corpo.putObject("generationConfig").put("maxOutputTokens", maxTokens + 1000);
        try {
            HttpRequest req = HttpRequest.newBuilder(URI.create(base + "/v1beta/models/" + modelo + ":generateContent")).timeout(Duration.ofSeconds(40))
                    .header("x-goog-api-key", chave).header("content-type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(json.writeValueAsString(corpo))).build();
            HttpResponse<String> r = http.send(req, HttpResponse.BodyHandlers.ofString());
            // 429 e 5xx do Google são picos passageiros: até 3 tentativas com espera curta antes de entregar para a equipe
            for (int tentativa = 1; tentativa < 3 && (r.statusCode() == 429 || r.statusCode() / 100 == 5); tentativa++) {
                Thread.sleep(1500L * tentativa);
                r = http.send(req, HttpResponse.BodyHandlers.ofString());
            }
            if (r.statusCode() / 100 != 2) {
                String motivo = "";
                try {
                    motivo = json.readTree(r.body()).path("error").path("message").asText("");
                } catch (IOException ignora) {
                    // corpo sem JSON: fica só o código
                }
                throw new Erros.Indisponivel("A IA não respondeu agora (HTTP " + r.statusCode() + (motivo.isBlank() ? "" : ": " + motivo.substring(0, Math.min(motivo.length(), 160))) + ").");
            }
            JsonNode resp = json.readTree(r.body());
            StringBuilder texto = new StringBuilder();
            for (JsonNode p : resp.path("candidates").path(0).path("content").path("parts")) {
                if (!p.path("thought").asBoolean(false)) texto.append(p.path("text").asText(""));
            }
            JsonNode uso = resp.path("usageMetadata");
            long in = uso.path("promptTokenCount").asLong();
            long out = uso.path("candidatesTokenCount").asLong() + uso.path("thoughtsTokenCount").asLong();
            return new Resposta(texto.toString(), new Llm.Uso(in, out, custo(in, out)));
        } catch (IOException e) {
            throw new Erros.Indisponivel("A IA não respondeu agora.");
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new Erros.Indisponivel("A IA não respondeu agora.");
        }
    }
}
