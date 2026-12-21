package br.com.marcoslab.lojasandrade;

import br.com.marcoslab.lojasandrade.crm.CrmRepos.MensagemRepository;
import br.com.marcoslab.lojasandrade.crm.CrmRepos.ConversaRepository;
import br.com.marcoslab.lojasandrade.crm.CrmService;
import br.com.marcoslab.lojasandrade.crm.CrmService.Entrada;
import br.com.marcoslab.lojasandrade.crm.Mensagem;
import br.com.marcoslab.lojasandrade.crm.Mensagem.Tipo;
import br.com.marcoslab.lojasandrade.whatsapp.EnviadorSimulado;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.util.HexFormat;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.httpBasic;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Webhook da Meta (spec 004, E4): assinatura, idempotência, tipos de mensagem e janela de 24 h. */
@SpringBootTest
@AutoConfigureMockMvc
class WebhookApiTest {

    static final String SEGREDO = "segredo-teste";

    @Autowired
    MockMvc mvc;
    @Autowired
    CrmService crm;
    @Autowired
    ConversaRepository conversas;
    @Autowired
    MensagemRepository mensagens;
    @Autowired
    EnviadorSimulado enviador;

    static String assinar(String corpo, String segredo) throws Exception {
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(segredo.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
        return "sha256=" + HexFormat.of().formatHex(mac.doFinal(corpo.getBytes(StandardCharsets.UTF_8)));
    }

    static String pedido(String de, String nome, String mensagemJson) {
        return "{\"object\":\"whatsapp_business_account\",\"entry\":[{\"id\":\"1\",\"changes\":[{\"field\":\"messages\",\"value\":{"
                + "\"messaging_product\":\"whatsapp\",\"contacts\":[{\"profile\":{\"name\":\"" + nome + "\"},\"wa_id\":\"" + de + "\"}],"
                + "\"messages\":[" + mensagemJson + "]}}]}]}";
    }

    static String texto(String de, String wamid, String corpo) {
        return "{\"from\":\"" + de + "\",\"id\":\"" + wamid + "\",\"timestamp\":\"1700000000\",\"type\":\"text\",\"text\":{\"body\":\"" + corpo + "\"}}";
    }

    private ResultActions enviarAssinado(String corpo) throws Exception {
        return mvc.perform(post("/api/whatsapp/webhook").contentType(MediaType.APPLICATION_JSON)
                .header("X-Hub-Signature-256", assinar(corpo, SEGREDO)).content(corpo));
    }

    private List<Mensagem> doNumero(String digitos) {
        return conversas.findFirstByWhatsappIn(List.of(digitos)).map(c -> mensagens.findByConversaIdOrderByCriadaEmAscIdAsc(c.getId())).orElse(List.of());
    }

    @Test
    void verificacaoDoWebhookDevolveODesafioSoComOTokenCerto() throws Exception {
        mvc.perform(get("/api/whatsapp/webhook").param("hub.mode", "subscribe").param("hub.verify_token", "token-teste").param("hub.challenge", "12345"))
                .andExpect(status().isOk()).andExpect(content().string("12345"));
        mvc.perform(get("/api/whatsapp/webhook").param("hub.mode", "subscribe").param("hub.verify_token", "errado").param("hub.challenge", "12345"))
                .andExpect(status().isForbidden());
        mvc.perform(get("/api/whatsapp/webhook").param("hub.mode", "subscribe").param("hub.challenge", "12345")).andExpect(status().isForbidden());
    }

    @Test
    void semAssinaturaOuComAssinaturaErradaNadaEhGravado() throws Exception {
        String corpo = pedido("5589977000001", "Teste", texto("5589977000001", "wamid.ws-1", "Oi"));
        mvc.perform(post("/api/whatsapp/webhook").contentType(MediaType.APPLICATION_JSON).content(corpo)).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/whatsapp/webhook").contentType(MediaType.APPLICATION_JSON).header("X-Hub-Signature-256", assinar(corpo, "outro-segredo")).content(corpo))
                .andExpect(status().isUnauthorized());
        mvc.perform(post("/api/whatsapp/webhook").contentType(MediaType.APPLICATION_JSON).header("X-Hub-Signature-256", "sha256=zzzz").content(corpo))
                .andExpect(status().isUnauthorized());
        assertTrue(doNumero("5589977000001").isEmpty());
    }

    @Test
    void corpoAdulteradoDepoisDeAssinarEhRecusado() throws Exception {
        String corpo = pedido("5589977000002", "Teste", texto("5589977000002", "wamid.ws-2", "Oi"));
        mvc.perform(post("/api/whatsapp/webhook").contentType(MediaType.APPLICATION_JSON).header("X-Hub-Signature-256", assinar(corpo, SEGREDO))
                .content(corpo.replace("Oi", "Oi!"))).andExpect(status().isUnauthorized());
    }

    @Test
    void pedidoAssinadoViraMensagemENomeDoPerfilEntraNaConversa() throws Exception {
        enviarAssinado(pedido("5589977000003", "Maria Perfil", texto("5589977000003", "wamid.ws-3", "Bom dia"))).andExpect(status().isOk());
        List<Mensagem> m = doNumero("5589977000003");
        assertEquals(1, m.stream().filter(x -> x.getTipo() == Tipo.TEXTO).count());
        assertEquals("Maria Perfil", conversas.findFirstByWhatsappIn(List.of("5589977000003")).orElseThrow().getNome());
    }

    @Test
    void mesmoPedidoReenviadoNaoDuplica() throws Exception {
        String corpo = pedido("5589977000004", "Rep", texto("5589977000004", "wamid.ws-4", "Oi"));
        for (int i = 0; i < 10; i++) enviarAssinado(corpo).andExpect(status().isOk());
        assertEquals(1, doNumero("5589977000004").stream().filter(x -> x.getTipo() == Tipo.TEXTO).count());
    }

    @Test
    void audioImagemECitacaoSaoGuardados() throws Exception {
        enviarAssinado(pedido("5589977000005", "Midia", "{\"from\":\"5589977000005\",\"id\":\"wamid.ws-5a\",\"type\":\"audio\",\"audio\":{\"id\":\"MID-1\"},"
                + "\"context\":{\"id\":\"wamid.antiga\"}}")).andExpect(status().isOk());
        enviarAssinado(pedido("5589977000005", "Midia", "{\"from\":\"5589977000005\",\"id\":\"wamid.ws-5b\",\"type\":\"image\",\"image\":{\"id\":\"MID-2\",\"caption\":\"minha tela\"}}"))
                .andExpect(status().isOk());
        List<Mensagem> m = doNumero("5589977000005");
        Mensagem audio = m.stream().filter(x -> x.getTipo() == Tipo.AUDIO).findFirst().orElseThrow();
        assertEquals("wa:media:MID-1", audio.getMidiaUrl());
        assertEquals("wamid.antiga", audio.getContextoWamid());
        Mensagem img = m.stream().filter(x -> x.getTipo() == Tipo.IMAGEM).findFirst().orElseThrow();
        assertEquals("minha tela", img.getTexto());
    }

    @Test
    void notificacaoDeStatusEhIgnoradaEAnuncioFicaNaConversa() throws Exception {
        String status = "{\"object\":\"whatsapp_business_account\",\"entry\":[{\"changes\":[{\"value\":{\"statuses\":[{\"id\":\"wamid.x\",\"status\":\"delivered\"}]}}]}]}";
        enviarAssinado(status).andExpect(status().isOk());

        String anuncio = "{\"from\":\"5589977000006\",\"id\":\"wamid.ws-6\",\"type\":\"text\",\"text\":{\"body\":\"Vi o anuncio\"},\"referral\":{\"headline\":\"Promo tela\",\"source_url\":\"https://fb.me/x\"}}";
        enviarAssinado(pedido("5589977000006", "Ad", anuncio)).andExpect(status().isOk());
        assertTrue(conversas.findFirstByWhatsappIn(List.of("5589977000006")).orElseThrow().getReferral().contains("Promo tela"));
    }

    @Test
    void jsonInvalidoComAssinaturaValidaDa400() throws Exception {
        enviarAssinado("isto nao e json").andExpect(status().isBadRequest());
    }

    @Test
    void respostaDaEquipeSaiPeloWhatsAppDentroDaJanelaEEhRecusadaFora() throws Exception {
        enviador.limpar();
        long dentro = crm.registrarEntrada(new Entrada("5589977000007", "Janela", "wamid.ws-7", Tipo.TEXTO, "Oi", null, null, null)).conversa().getId();
        mvc.perform(post("/api/conversas/" + dentro + "/mensagens").with(httpBasic("loja", "senha-teste")).contentType(MediaType.APPLICATION_JSON)
                .content("{\"texto\":\"Olá, já te atendo!\"}")).andExpect(status().isCreated());
        assertEquals(1, enviador.enviados().stream().filter(e -> e.para().equals("5589977000007") && e.conteudo().equals("Olá, já te atendo!")).count());

        // card manual: o cliente nunca escreveu, então não há janela aberta
        long manual = crm.obterConversa("5589977000008", "Sem janela", null).getId();
        mvc.perform(post("/api/conversas/" + manual + "/mensagens").with(httpBasic("loja", "senha-teste")).contentType(MediaType.APPLICATION_JSON)
                .content("{\"texto\":\"Oi\"}")).andExpect(status().isConflict());
        assertFalse(enviador.enviados().stream().anyMatch(e -> e.para().equals("5589977000008")));
        mvc.perform(put("/api/conversas/" + manual + "/aceitar").with(httpBasic("loja", "senha-teste"))).andExpect(status().isOk());
    }
}
