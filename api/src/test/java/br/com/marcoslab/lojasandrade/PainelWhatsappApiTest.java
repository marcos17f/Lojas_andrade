package br.com.marcoslab.lojasandrade;

import br.com.marcoslab.lojasandrade.crm.CrmService;
import br.com.marcoslab.lojasandrade.crm.Mensagem;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.MockMvc;

import java.time.LocalDate;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.httpBasic;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Painel do WhatsApp no dashboard: recebidas, enviadas e respondidas no período, sem o simulador. */
@SpringBootTest
@AutoConfigureMockMvc
class PainelWhatsappApiTest {

    @Autowired
    MockMvc mvc;
    @Autowired
    ObjectMapper json;
    @Autowired
    CrmService crm;

    @Test
    void contaRecebidasEnviadasERespondidasForaDoSimulador() throws Exception {
        String hoje = LocalDate.now().toString();
        JsonNode antes = painel(hoje);
        var c = crm.registrarEntrada(new CrmService.Entrada("5589990070001", "Cliente Painel", "wamid." + UUID.randomUUID(), Mensagem.Tipo.TEXTO, "oi", null, null, null)).conversa();
        crm.enviarTexto(c, Mensagem.Autor.EQUIPE, "Olá! Como posso ajudar?");
        crm.registrarEntrada(new CrmService.Entrada("5500000000077", "Simulador", "wamid." + UUID.randomUUID(), Mensagem.Tipo.TEXTO, "teste", null, null, null));

        JsonNode p = painel(hoje);
        assertEquals(antes.get("recebidas").asInt() + 1, p.get("recebidas").asInt(), "a do simulador não conta");
        assertEquals(antes.get("enviadas").asInt() + 1, p.get("enviadas").asInt());
        assertTrue(p.get("respondidas").asInt() >= 1);
        assertEquals(1, p.get("porDia").size());
        mvc.perform(get("/api/painel/whatsapp").param("de", hoje).param("ate", "2000-01-01").with(httpBasic("loja", "senha-teste"))).andExpect(status().isBadRequest());
    }

    private JsonNode painel(String dia) throws Exception {
        return json.readTree(mvc.perform(get("/api/painel/whatsapp").param("de", dia).param("ate", dia).with(httpBasic("loja", "senha-teste")))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
    }
}
