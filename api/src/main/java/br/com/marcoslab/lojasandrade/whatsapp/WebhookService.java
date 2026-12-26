package br.com.marcoslab.lojasandrade.whatsapp;

import br.com.marcoslab.lojasandrade.crm.CrmService;
import br.com.marcoslab.lojasandrade.crm.CrmService.Entrada;
import br.com.marcoslab.lojasandrade.crm.Mensagem.Tipo;
import br.com.marcoslab.lojasandrade.erro.Erros;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.util.HashMap;
import java.util.HexFormat;
import java.util.Map;

/** Entrada do WhatsApp: confere a assinatura da Meta e transforma o pedido em mensagens da conversa. */
@Service
public class WebhookService {

    private static final Logger log = LoggerFactory.getLogger(WebhookService.class);

    /** Prefixo do endereço de mídia ainda não baixada: wa:media:{id}. O processador de mídia (E8) resolve. */
    public static final String PREFIXO_MIDIA = "wa:media:";
    /** Foto ou áudio da Evolution: o arquivo é baixado sob demanda pelo id da mensagem. */
    public static final String PREFIXO_MIDIA_EVOLUTION = "evo:media:";

    private final CrmService crm;
    private final ObjectMapper json;
    private final String appSecret;
    private final String verifyToken;
    private final String tokenEvolution;

    public WebhookService(CrmService crm, ObjectMapper json, @Value("${app.whatsapp.app-secret:}") String appSecret,
                          @Value("${app.whatsapp.verify-token:}") String verifyToken,
                          @Value("${app.whatsapp.evolution.webhook-token:}") String tokenEvolution) {
        this.crm = crm;
        this.json = json;
        this.appSecret = appSecret;
        this.verifyToken = verifyToken;
        this.tokenEvolution = tokenEvolution;
    }

    /** Token da URL do webhook da Evolution. Sem token configurado, nada é aceito. */
    public boolean tokenEvolutionConfere(String token) {
        boolean ok = !tokenEvolution.isEmpty() && token != null && MessageDigest.isEqual(token.getBytes(StandardCharsets.UTF_8), tokenEvolution.getBytes(StandardCharsets.UTF_8));
        if (!ok) log.warn("Evolution: webhook recusado ({})", tokenEvolution.isEmpty() ? "EVOLUTION_WEBHOOK_TOKEN vazio" : token == null ? "sem token na URL" : "token da URL não confere");
        return ok;
    }

    public boolean configurado() {
        return !appSecret.isEmpty();
    }

    /** Desafio de verificação do cadastro do webhook na Meta. */
    public boolean tokenDeVerificacaoConfere(String token) {
        return !verifyToken.isEmpty() && token != null && MessageDigest.isEqual(token.getBytes(StandardCharsets.UTF_8), verifyToken.getBytes(StandardCharsets.UTF_8));
    }

    /** Valida X-Hub-Signature-256 (HMAC-SHA256 do corpo cru com o segredo do app). Sem segredo, nada é aceito. */
    public boolean assinaturaValida(byte[] corpo, String cabecalho) {
        if (!configurado() || cabecalho == null || !cabecalho.startsWith("sha256=")) return false;
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(appSecret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            byte[] esperado = mac.doFinal(corpo);
            byte[] recebido = HexFormat.of().parseHex(cabecalho.substring(7));
            return MessageDigest.isEqual(esperado, recebido);
        } catch (GeneralSecurityException | IllegalArgumentException e) {
            return false;
        }
    }

    /** Registra as mensagens do pedido; devolve quantas eram novas. Notificações de status são ignoradas. */
    public int processar(byte[] corpo) {
        JsonNode raiz = ler(corpo);
        int novas = 0;
        for (JsonNode entrada : raiz.path("entry")) {
            for (JsonNode mudanca : entrada.path("changes")) {
                JsonNode valor = mudanca.path("value");
                Map<String, String> nomes = new HashMap<>();
                for (JsonNode c : valor.path("contacts")) nomes.put(c.path("wa_id").asText(), c.path("profile").path("name").asText(null));
                for (JsonNode m : valor.path("messages")) {
                    if (registrar(m, nomes.get(m.path("from").asText()))) novas++;
                }
            }
        }
        return novas;
    }

    private boolean registrar(JsonNode m, String nome) {
        String tipoMeta = m.path("type").asText("");
        Tipo tipo = Tipo.TEXTO;
        String texto = null;
        String midia = null;
        switch (tipoMeta) {
            case "text" -> texto = m.path("text").path("body").asText(null);
            case "image", "video", "document", "audio" -> {
                tipo = Tipo.valueOf(switch (tipoMeta) { case "image" -> "IMAGEM"; case "video" -> "VIDEO"; case "document" -> "DOCUMENTO"; default -> "AUDIO"; });
                midia = PREFIXO_MIDIA + m.path(tipoMeta).path("id").asText();
                texto = m.path(tipoMeta).path("caption").asText(null);
            }
            case "button" -> texto = m.path("button").path("text").asText(null);
            case "interactive" -> texto = m.path("interactive").path("button_reply").path("title")
                    .asText(m.path("interactive").path("list_reply").path("title").asText(null));
            default -> texto = "[tipo de mensagem não suportado]";
        }
        JsonNode ref = m.path("referral");
        return salvar(new Entrada(m.path("from").asText(), nome, m.path("id").asText(null), tipo, texto, midia,
                m.path("context").path("id").asText(null), ref.isMissingNode() ? null : ref.toString()));
    }

    /**
     * Evento da Evolution: só messages.upsert de cliente em conversa individual vira mensagem. Devolve se era nova.
     * Foto e áudio chegam sem o arquivo: guarda o id e a agente baixa pela Evolution quando for ler ({@link MidiaDoWhatsApp}).
     */
    public boolean processarEvolution(byte[] corpo) {
        JsonNode raiz = ler(corpo);
        String evento = raiz.path("event").asText("");
        if (!"messages.upsert".equals(evento)) {
            log.info("Evolution: evento {} ignorado", evento);
            return false;
        }
        JsonNode d = raiz.path("data");
        JsonNode key = d.path("key");
        String jid = key.path("remoteJid").asText("");
        String tipoJid = jid.contains("@") ? jid.substring(jid.indexOf('@')) : "(vazio)";
        // a Evolution troca o @lid pelo número quando sabe; se ainda vier @lid, tenta o alternativo (remoteJidAlt ou senderPn)
        if (jid.endsWith("@lid")) jid = key.path("remoteJidAlt").asText(key.path("senderPn").asText(d.path("senderPn").asText("")));
        // só o motivo e o tipo do endereço no log, nunca o número nem o texto
        if (key.path("fromMe").asBoolean(false)) {
            log.info("Evolution: mensagem enviada pelo próprio número ignorada");
            return false;
        }
        if (!jid.endsWith("@s.whatsapp.net")) {
            log.info("Evolution: mensagem ignorada (endereço {}, não é conversa individual com número)", tipoJid);
            return false;
        }
        log.info("Evolution: mensagem recebida ({} {})", tipoJid, d.path("messageType").asText(""));
        JsonNode msg = d.path("message");
        Tipo tipo = Tipo.TEXTO;
        String texto;
        switch (d.path("messageType").asText("")) {
            case "conversation" -> texto = msg.path("conversation").asText(null);
            case "extendedTextMessage" -> texto = msg.path("extendedTextMessage").path("text").asText(null);
            case "imageMessage" -> { tipo = Tipo.IMAGEM; texto = msg.path("imageMessage").path("caption").asText(null); }
            case "videoMessage" -> { tipo = Tipo.VIDEO; texto = msg.path("videoMessage").path("caption").asText(null); }
            case "documentMessage" -> { tipo = Tipo.DOCUMENTO; texto = msg.path("documentMessage").path("caption").asText(null); }
            case "audioMessage" -> { tipo = Tipo.AUDIO; texto = null; }
            case "buttonsResponseMessage" -> texto = msg.path("buttonsResponseMessage").path("selectedDisplayText").asText(null);
            case "listResponseMessage" -> texto = msg.path("listResponseMessage").path("title").asText(null);
            default -> texto = "[tipo de mensagem não suportado]";
        }
        String contexto = d.path("contextInfo").path("stanzaId").asText(null);
        String midia = (tipo == Tipo.IMAGEM || tipo == Tipo.AUDIO) && !key.path("id").asText("").isBlank() ? PREFIXO_MIDIA_EVOLUTION + key.path("id").asText() : null;
        return salvar(new Entrada(jid.substring(0, jid.indexOf('@')), d.path("pushName").asText(null), key.path("id").asText(null),
                tipo, texto, midia, contexto, null));
    }

    private JsonNode ler(byte[] corpo) {
        try {
            return json.readTree(corpo);
        } catch (java.io.IOException e) {
            throw new Erros.Validacao(Map.of("corpo", "JSON inválido."));
        }
    }

    private boolean salvar(Entrada e) {
        try {
            return crm.registrarEntrada(e).nova();
        } catch (DataIntegrityViolationException dup) {
            if (crm.jaRegistrada(e.wamid())) {
                // a Meta reenviou o mesmo wamid ao mesmo tempo que outra entrega: já foi registrado
                log.info("Mensagem repetida ignorada (corrida)");
                return false;
            }
            throw dup;
        }
    }

    /** Só para os testes montarem pedidos: serializa um mapa em JSON. */
    String paraJson(Object o) throws JsonProcessingException {
        return json.writeValueAsString(o);
    }
}
