package br.com.marcoslab.lojasandrade.agente;

import br.com.marcoslab.lojasandrade.crm.CrmRepos.MensagemRepository;
import br.com.marcoslab.lojasandrade.crm.Mensagem;
import br.com.marcoslab.lojasandrade.whatsapp.MidiaDoWhatsApp;
import br.com.marcoslab.lojasandrade.whatsapp.WebhookService;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Optional;
import java.util.UUID;

/**
 * Baixa a mídia na Meta e transcreve o áudio (serviço compatível com a API de transcrição da OpenAI) ou descreve a foto (modelo de IA).
 * Sem as credenciais, devolve vazio e a agente passa o atendimento para a equipe. O texto obtido fica guardado na mensagem.
 */
@Component
public class ProcessadorPadrao implements ProcessadorDeMidia {

    /** Limite de 10 MB por mídia baixada da Meta para evitar esgotar a memória da JVM. */
    private static final int MAX_MIDIA_BYTES = 10 * 1024 * 1024;

    private final Llm llm;
    private final MensagemRepository mensagens;
    private final ObjectMapper json;
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build();
    private final String apiMeta;
    private final String tokenMeta;
    private final String transcricaoUrl;
    private final String transcricaoChave;
    private final String transcricaoModelo;
    private final Optional<MidiaDoWhatsApp> evolution;

    public ProcessadorPadrao(Llm llm, MensagemRepository mensagens, ObjectMapper json, Optional<MidiaDoWhatsApp> evolution,
                             @Value("${app.whatsapp.api-base:https://graph.facebook.com/v21.0}") String apiMeta, @Value("${app.whatsapp.access-token:}") String tokenMeta,
                             @Value("${app.agente.transcricao-url:https://api.openai.com}") String transcricaoUrl,
                             @Value("${app.agente.transcricao-api-key:}") String transcricaoChave,
                             @Value("${app.agente.transcricao-modelo:whisper-1}") String transcricaoModelo) {
        this.llm = llm;
        this.mensagens = mensagens;
        this.json = json;
        this.apiMeta = apiMeta;
        this.tokenMeta = tokenMeta;
        this.transcricaoUrl = transcricaoUrl;
        this.transcricaoChave = transcricaoChave;
        this.transcricaoModelo = transcricaoModelo;
        this.evolution = evolution;
    }

    private record Arquivo(byte[] bytes, String tipoMime) {
    }

    @Override
    public Optional<String> textoDe(Mensagem m) {
        String texto = m.getTexto() == null ? "" : m.getTexto().strip();
        switch (m.getTipo()) {
            case TEXTO:
                return texto.isEmpty() ? Optional.empty() : Optional.of(texto);
            case AUDIO:
                if (!texto.isEmpty()) return Optional.of(texto); // já transcrito antes
                return guardar(m, transcrever(m));
            case IMAGEM:
                if (texto.contains("[foto:")) return Optional.of(texto);
                // sem conseguir ver a foto, vale ao menos a legenda
                return guardar(m, descrever(m).map(d -> (texto.isEmpty() ? "" : texto + " ") + "[foto: " + d + "]"))
                        .or(() -> texto.isEmpty() ? Optional.empty() : Optional.of(texto));
            default:
                return texto.isEmpty() ? Optional.empty() : Optional.of(texto);
        }
    }

    private Optional<String> guardar(Mensagem m, Optional<String> texto) {
        texto.ifPresent(t -> {
            m.setTexto(t);
            mensagens.save(m);
        });
        return texto;
    }

    private Optional<Arquivo> baixar(Mensagem m) {
        if (m.getMidiaUrl() != null && m.getMidiaUrl().startsWith(WebhookService.PREFIXO_MIDIA_EVOLUTION)) {
            String id = m.getMidiaUrl().substring(WebhookService.PREFIXO_MIDIA_EVOLUTION.length());
            return evolution.flatMap(e -> e.baixarMidia(id)).map(a -> new Arquivo(a.dados(), a.tipoMime()));
        }
        if (tokenMeta.isEmpty() || m.getMidiaUrl() == null || !m.getMidiaUrl().startsWith(WebhookService.PREFIXO_MIDIA)) return Optional.empty();
        String id = m.getMidiaUrl().substring(WebhookService.PREFIXO_MIDIA.length());
        try {
            HttpResponse<String> meta = http.send(HttpRequest.newBuilder(URI.create(apiMeta + "/" + id)).timeout(Duration.ofSeconds(20))
                    .header("Authorization", "Bearer " + tokenMeta).GET().build(), HttpResponse.BodyHandlers.ofString());
            if (meta.statusCode() / 100 != 2) return Optional.empty();
            JsonNode n = json.readTree(meta.body());
            HttpResponse<InputStream> arq = http.send(HttpRequest.newBuilder(URI.create(n.path("url").asText())).timeout(Duration.ofSeconds(30))
                    .header("Authorization", "Bearer " + tokenMeta).GET().build(), HttpResponse.BodyHandlers.ofInputStream());
            if (arq.statusCode() / 100 != 2) return Optional.empty();
            long declarado = arq.headers().firstValueAsLong("content-length").orElse(-1L);
            if (declarado > MAX_MIDIA_BYTES) return Optional.empty();
            byte[] dados;
            try (InputStream in = arq.body()) {
                dados = lerLimitado(in, MAX_MIDIA_BYTES);
            }
            if (dados == null) return Optional.empty();
            return Optional.of(new Arquivo(dados, n.path("mime_type").asText("application/octet-stream")));
        } catch (IOException e) {
            return Optional.empty();
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return Optional.empty();
        }
    }

    private Optional<String> descrever(Mensagem m) {
        return baixar(m).map(a -> llm.descreverImagem(a.bytes(), a.tipoMime())).filter(d -> !d.isBlank());
    }

    private Optional<String> transcrever(Mensagem m) {
        // sem serviço de transcrição próprio, o modelo da agente ouve o áudio (o Gemini entende; os outros devolvem vazio)
        if (transcricaoChave.isEmpty()) return baixar(m).flatMap(a -> llm.transcreverAudio(a.bytes(), a.tipoMime()));
        return baixar(m).flatMap(a -> {
            try {
                String limite = "----agente" + UUID.randomUUID();
                ByteArrayOutputStream corpo = new ByteArrayOutputStream();
                campo(corpo, limite, "model", transcricaoModelo);
                campo(corpo, limite, "language", "pt");
                String ext = extensaoAudio(a.tipoMime());
                corpo.write(("--" + limite + "\r\nContent-Disposition: form-data; name=\"file\"; filename=\"audio." + ext + "\"\r\nContent-Type: " + a.tipoMime() + "\r\n\r\n")
                        .getBytes(StandardCharsets.UTF_8));
                corpo.write(a.bytes());
                corpo.write(("\r\n--" + limite + "--\r\n").getBytes(StandardCharsets.UTF_8));
                HttpResponse<String> r = http.send(HttpRequest.newBuilder(URI.create(transcricaoUrl + "/v1/audio/transcriptions")).timeout(Duration.ofSeconds(60))
                        .header("Authorization", "Bearer " + transcricaoChave).header("Content-Type", "multipart/form-data; boundary=" + limite)
                        .POST(HttpRequest.BodyPublishers.ofByteArray(corpo.toByteArray())).build(), HttpResponse.BodyHandlers.ofString());
                if (r.statusCode() / 100 != 2) return Optional.<String>empty();
                String t = json.readTree(r.body()).path("text").asText("").strip();
                return t.isEmpty() ? Optional.<String>empty() : Optional.of(t);
            } catch (IOException e) {
                return Optional.<String>empty();
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                return Optional.<String>empty();
            }
        });
    }

    private static byte[] lerLimitado(InputStream in, int max) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buf = new byte[8192];
        int total = 0;
        int n;
        while ((n = in.read(buf)) >= 0) {
            total += n;
            if (total > max) return null;
            out.write(buf, 0, n);
        }
        return out.toByteArray();
    }

    private static String extensaoAudio(String mime) {
        if (mime == null) return "ogg";
        String m = mime.toLowerCase();
        if (m.contains("mp4") || m.contains("m4a")) return "m4a";
        if (m.contains("mpeg") || m.contains("mp3")) return "mp3";
        if (m.contains("wav")) return "wav";
        if (m.contains("webm")) return "webm";
        return "ogg";
    }

    private static void campo(ByteArrayOutputStream o, String limite, String nome, String valor) throws IOException {
        o.write(("--" + limite + "\r\nContent-Disposition: form-data; name=\"" + nome + "\"\r\n\r\n" + valor + "\r\n").getBytes(StandardCharsets.UTF_8));
    }
}
