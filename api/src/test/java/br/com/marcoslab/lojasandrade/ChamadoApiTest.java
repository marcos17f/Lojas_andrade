package br.com.marcoslab.lojasandrade;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.httpBasic;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class ChamadoApiTest {

    @Autowired
    MockMvc mvc;
    @Autowired
    ObjectMapper json;

    @Test
    void abreRespondeResolveEReabreComNovaResposta() throws Exception {
        var dono = httpBasic("loja", "senha-teste");
        JsonNode c = json.readTree(mvc.perform(post("/api/chamados").with(dono).contentType(MediaType.APPLICATION_JSON)
                .content("{\"assunto\":\"Algo não funciona\",\"descricao\":\"O recibo não abre\"}")).andExpect(status().isCreated()).andReturn().getResponse().getContentAsString());
        long id = c.get("id").asLong();
        assertEquals("ABERTO", c.get("situacao").asText());
        assertEquals("loja", c.get("abertoPor").asText());
        mvc.perform(put("/api/chamados/" + id + "/situacao").with(dono).contentType(MediaType.APPLICATION_JSON).content("{\"situacao\":\"RESOLVIDO\"}")).andExpect(status().isOk());
        JsonNode r = json.readTree(mvc.perform(post("/api/chamados/" + id + "/mensagens").with(dono).contentType(MediaType.APPLICATION_JSON)
                .content("{\"texto\":\"Voltou a acontecer\"}")).andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
        assertEquals("EM_ANDAMENTO", r.get("situacao").asText());
        assertEquals(1, r.get("mensagens").size());
        mvc.perform(post("/api/chamados").with(dono).contentType(MediaType.APPLICATION_JSON).content("{\"assunto\":\"x\",\"descricao\":\" \"}")).andExpect(status().isBadRequest());
    }
}
