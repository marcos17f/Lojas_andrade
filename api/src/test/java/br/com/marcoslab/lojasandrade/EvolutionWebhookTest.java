package br.com.marcoslab.lojasandrade;

import br.com.marcoslab.lojasandrade.crm.CrmRepos.ConversaRepository;
import br.com.marcoslab.lojasandrade.crm.CrmRepos.MensagemRepository;
import br.com.marcoslab.lojasandrade.crm.Mensagem;
import br.com.marcoslab.lojasandrade.crm.Mensagem.Autor;
import br.com.marcoslab.lojasandrade.crm.Mensagem.Tipo;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.httpBasic;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Webhook da Evolution API: token na URL, só mensagens de cliente em conversa individual, sem duplicar. */
@SpringBootTest
@AutoConfigureMockMvc
class EvolutionWebhookTest {

    @Autowired
    MockMvc mvc;
    @Autowired
    ConversaRepository conversas;
    @Autowired
    MensagemRepository mensagens;

    static String evento(String jid, boolean fromMe, String id, String tipo, String mensagemJson) {
        return "{\"event\":\"messages.upsert\",\"instance\":\"loja\",\"data\":{\"key\":{\"remoteJid\":\"" + jid + "\",\"fromMe\":" + fromMe
                + ",\"id\":\"" + id + "\"},\"pushName\":\"Ana\",\"messageType\":\"" + tipo + "\",\"message\":" + mensagemJson + "}}";
    }

    private ResultActions enviar(String corpo, String token) throws Exception {
        return mvc.perform(post("/api/whatsapp/evolution").param("token", token).contentType(MediaType.APPLICATION_JSON).content(corpo));
    }

    private List<Mensagem> doNumero(String digitos) {
        return conversas.findFirstByWhatsappIn(List.of(digitos)).map(c -> mensagens.findByConversaIdOrderByCriadaEmAscIdAsc(c.getId())).orElse(List.of())
                .stream().filter(m -> m.getAutor() == Autor.CLIENTE).toList();
    }

    @Test
    void recusaTokenErrado() throws Exception {
        enviar(evento("5511900000001@s.whatsapp.net", false, "EVO1", "conversation", "{\"conversation\":\"oi\"}"), "errado")
                .andExpect(status().isUnauthorized());
        assertTrue(doNumero("5511900000001").isEmpty());
    }

    @Test
    void registraTextoDoClienteUmaVezSo() throws Exception {
        String corpo = evento("5511900000002@s.whatsapp.net", false, "EVO2", "conversation", "{\"conversation\":\"minha tela quebrou\"}");
        enviar(corpo, "token-evolution").andExpect(status().isOk());
        enviar(corpo, "token-evolution").andExpect(status().isOk());
        List<Mensagem> ms = doNumero("5511900000002");
        assertEquals(1, ms.size());
        assertEquals("minha tela quebrou", ms.get(0).getTexto());
        assertEquals("EVO2", ms.get(0).getWamid());
    }

    @Test
    void registraImagemComLegenda() throws Exception {
        enviar(evento("5511900000003@s.whatsapp.net", false, "EVO3", "imageMessage", "{\"imageMessage\":{\"caption\":\"assim\"}}"), "token-evolution")
                .andExpect(status().isOk());
        List<Mensagem> ms = doNumero("5511900000003");
        assertEquals(Tipo.IMAGEM, ms.get(0).getTipo());
        assertEquals("assim", ms.get(0).getTexto());
        assertEquals("evo:media:EVO3", ms.get(0).getMidiaUrl(), "guarda o id para a agente baixar a foto pela Evolution");
    }

    @Test
    void registraAudioComOIdParaBaixar() throws Exception {
        enviar(evento("5511900000006@s.whatsapp.net", false, "EVO6", "audioMessage", "{\"audioMessage\":{\"seconds\":5}}"), "token-evolution")
                .andExpect(status().isOk());
        List<Mensagem> ms = doNumero("5511900000006");
        assertEquals(Tipo.AUDIO, ms.get(0).getTipo());
        assertEquals("evo:media:EVO6", ms.get(0).getMidiaUrl());
    }

    @Test
    void ignoraMensagemDaPropriaLojaDeGrupoEOutrosEventos() throws Exception {
        enviar(evento("5511900000004@s.whatsapp.net", true, "EVO4", "conversation", "{\"conversation\":\"eco\"}"), "token-evolution").andExpect(status().isOk());
        enviar(evento("1203630@g.us", false, "EVO5", "conversation", "{\"conversation\":\"grupo\"}"), "token-evolution").andExpect(status().isOk());
        enviar("{\"event\":\"connection.update\",\"data\":{}}", "token-evolution").andExpect(status().isOk());
        assertTrue(doNumero("5511900000004").isEmpty());
        assertTrue(conversas.findFirstByWhatsappIn(List.of("1203630")).isEmpty());
    }

    @Test
    void conexaoSoParaODonoEAvisaQuandoNaoConfigurada() throws Exception {
        mvc.perform(get("/api/whatsapp/status")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/whatsapp/status").with(httpBasic("loja", "senha-teste")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.configurado").value(false));
        mvc.perform(get("/api/whatsapp/qr").with(httpBasic("loja", "senha-teste"))).andExpect(status().isConflict());
    }
}
