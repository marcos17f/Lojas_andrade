package br.com.marcoslab.lojasandrade;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.httpBasic;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Barra lateral: estado por usuário e configuração do menu. */
class UiApiTest extends UiApiBase {
}

@SpringBootTest
@AutoConfigureMockMvc
abstract class UiApiBase {

    @Autowired
    MockMvc mvc;
    @Autowired
    ObjectMapper json;

    ResultActions como(RequestPostProcessor quem, MockHttpServletRequestBuilder req, String corpo) throws Exception {
        return mvc.perform(req.with(quem).contentType(MediaType.APPLICATION_JSON).content(corpo));
    }

    private void criarUsuario(String login, String papel) throws Exception {
        String corpo = "{\"nome\":\"Fulano " + login + "\",\"login\":\"" + login + "\",\"papel\":\"" + papel + "\",\"ativo\":true,\"senha\":\"senha-12345\"}";
        int s = como(httpBasic("loja", "senha-teste"), post("/api/usuarios"), corpo).andReturn().getResponse().getStatus();
        assertTrue(s == 201 || s == 409);
    }

    @org.junit.jupiter.api.Test
    void cadaUsuarioTemOSeuEstadoDeInterface() throws Exception {
        criarUsuario("ui-atd", "ATENDENTE");
        var dono = httpBasic("loja", "senha-teste");
        var atd = httpBasic("ui-atd", "senha-12345");

        assertEquals("{}", json.readTree(como(dono, get("/api/ui/estado"), "").andReturn().getResponse().getContentAsString()).get("json").asText().equals("{}") ? "{}" : "x");

        como(dono, put("/api/ui/estado"), "{\"json\":\"{\\\"barraRecolhida\\\":true,\\\"secoes\\\":{\\\"LOJA\\\":false}}\"}").andExpect(status().isOk());
        como(atd, put("/api/ui/estado"), "{\"json\":\"{\\\"barraRecolhida\\\":false}\"}").andExpect(status().isOk());

        JsonNode doDono = json.readTree(json.readTree(como(dono, get("/api/ui/estado"), "").andReturn().getResponse().getContentAsString()).get("json").asText());
        JsonNode doAtd = json.readTree(json.readTree(como(atd, get("/api/ui/estado"), "").andReturn().getResponse().getContentAsString()).get("json").asText());
        assertTrue(doDono.get("barraRecolhida").asBoolean());
        assertEquals(false, doDono.get("secoes").get("LOJA").asBoolean());
        assertEquals(false, doAtd.get("barraRecolhida").asBoolean(), "o estado de um usuário não vaza para o outro");
        assertTrue(!doAtd.has("secoes"));
    }

    @org.junit.jupiter.api.Test
    void estadoInvalidoOuGrandeDemaisEhRecusado() throws Exception {
        var dono = httpBasic("loja", "senha-teste");
        como(dono, put("/api/ui/estado"), "{\"json\":\"isto não é json\"}").andExpect(status().isBadRequest());
        como(dono, put("/api/ui/estado"), "{\"json\":\"[1,2]\"}").andExpect(status().isBadRequest());
        como(dono, put("/api/ui/estado"), "{\"json\":\"" + "a".repeat(2100) + "\"}").andExpect(status().isBadRequest());
    }

    @org.junit.jupiter.api.Test
    void soODonoMudaOMenuMasTodosLeem() throws Exception {
        criarUsuario("ui-atd2", "ATENDENTE");
        var atd = httpBasic("ui-atd2", "senha-12345");
        como(atd, put("/api/ui/menu"), "[{\"chave\":\"compras\",\"ativo\":false,\"ordem\":3}]").andExpect(status().isForbidden());
        como(httpBasic("loja", "senha-teste"), put("/api/ui/menu"), "[{\"chave\":\"compras\",\"ativo\":false,\"ordem\":3}]").andExpect(status().isOk());
        JsonNode itens = json.readTree(como(atd, get("/api/ui/menu"), "").andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
        boolean achou = false;
        for (JsonNode i : itens) if (i.get("chave").asText().equals("compras") && !i.get("ativo").asBoolean()) achou = true;
        assertTrue(achou);
        como(httpBasic("loja", "senha-teste"), put("/api/ui/menu"), "[{\"chave\":\"compras\",\"ativo\":true,\"ordem\":3}]").andExpect(status().isOk());
    }
}
