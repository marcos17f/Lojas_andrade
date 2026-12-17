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
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.httpBasic;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class CategoriaApiTest {

    @Autowired
    MockMvc mvc;
    @Autowired
    ObjectMapper json;

    private JsonNode lista() throws Exception {
        String r = mvc.perform(get("/api/categorias").with(httpBasic("loja", "senha-teste")))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        return json.readTree(r);
    }

    private JsonNode porNome(String nome) throws Exception {
        for (JsonNode c : lista()) {
            if (c.get("nome").asText().equals(nome)) return c;
        }
        throw new AssertionError("categoria não encontrada: " + nome);
    }

    @Test
    void listaCategoriasPadrao() throws Exception {
        assertTrue(lista().size() >= 6);
        assertEquals(0, porNome("Película").get("garantiaDias").asInt());
        assertEquals(90, porNome("Reparo").get("garantiaDias").asInt());
    }

    @Test
    void editaPrazo() throws Exception {
        long id = porNome("Relógio").get("id").asLong();
        mvc.perform(put("/api/categorias/" + id).with(httpBasic("loja", "senha-teste")).contentType(MediaType.APPLICATION_JSON)
                .content("{\"nome\":\"Relógio\",\"garantiaDias\":120}")).andExpect(status().isOk());
        assertEquals(120, porNome("Relógio").get("garantiaDias").asInt());
    }

    @Test
    void rejeitaPrazoNegativo() throws Exception {
        mvc.perform(post("/api/categorias").with(httpBasic("loja", "senha-teste")).contentType(MediaType.APPLICATION_JSON)
                .content("{\"nome\":\"Teste\",\"garantiaDias\":-5}")).andExpect(status().isBadRequest());
    }

    @Test
    void semLoginRetorna401() throws Exception {
        mvc.perform(get("/api/categorias")).andExpect(status().isUnauthorized());
    }

    @Test
    void categoriasPublicasSemLogin() throws Exception {
        mvc.perform(get("/api/publico/categorias")).andExpect(status().isOk());
    }
}
