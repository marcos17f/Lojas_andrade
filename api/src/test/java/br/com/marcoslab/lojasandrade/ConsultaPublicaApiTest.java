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

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.httpBasic;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class ConsultaPublicaApiTest {

    @Autowired
    MockMvc mvc;
    @Autowired
    ObjectMapper json;

    private JsonNode criado(String url, String corpo) throws Exception {
        return json.readTree(mvc.perform(post(url).with(httpBasic("loja", "senha-teste")).contentType(MediaType.APPLICATION_JSON).content(corpo))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString());
    }

    /** Cria uma venda com garantia e devolve o código público. */
    private String codigoDeGarantia() throws Exception {
        String r = mvc.perform(get("/api/categorias").with(httpBasic("loja", "senha-teste"))).andReturn().getResponse().getContentAsString();
        long cat = 0;
        for (JsonNode c : json.readTree(r)) if (c.get("nome").asText().equals("Relógio")) cat = c.get("id").asLong();
        long cli = criado("/api/clientes", "{\"nome\":\"Cliente Consulta\",\"whatsapp\":\"89955554444\",\"consentimento\":true}").get("id").asLong();
        long prod = criado("/api/produtos", "{\"nome\":\"Relógio Consulta\",\"categoriaId\":" + cat + ",\"preco\":150.00,\"ativo\":true,\"publicado\":true}").get("id").asLong();
        JsonNode v = criado("/api/vendas", "{\"clienteId\":" + cli + ",\"formaPagamento\":\"PIX\",\"itens\":[{\"produtoId\":" + prod + ",\"qtd\":1}]}");
        return v.get("garantias").get(0).get("codigo").asText();
    }

    private ResultActions consultar(String codigo, String ultimos4, String ip) throws Exception {
        return mvc.perform(post("/api/publico/garantia").contentType(MediaType.APPLICATION_JSON)
                .content("{\"codigo\":\"" + codigo + "\",\"ultimos4\":\"" + ultimos4 + "\"}")
                .with(req -> {
                    req.setRemoteAddr(ip);
                    return req;
                }));
    }

    @Test
    void codigoEDigitosCertosRetornamStatusSemLogin() throws Exception {
        String codigo = codigoDeGarantia();
        String r = consultar(codigo, "4444", "10.0.0.1").andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        JsonNode j = json.readTree(r);
        assertEquals("Relógio Consulta", j.get("item").asText());
        assertEquals("VIGENTE", j.get("status").asText());
    }

    @Test
    void respostaNaoTrazNomeNemTelefone() throws Exception {
        String codigo = codigoDeGarantia();
        String r = consultar(codigo, "4444", "10.0.0.2").andReturn().getResponse().getContentAsString();
        assertFalse(r.contains("Cliente Consulta"));
        assertFalse(r.contains("5555"));
    }

    @Test
    void digitosErradosEcodigoInexistenteDaoAMesma404() throws Exception {
        String codigo = codigoDeGarantia();
        String errados = consultar(codigo, "0000", "10.0.0.3").andExpect(status().isNotFound()).andReturn().getResponse().getContentAsString();
        String inexistente = consultar("ZZZZZZZZ", "4444", "10.0.0.3").andExpect(status().isNotFound()).andReturn().getResponse().getContentAsString();
        assertEquals(errados, inexistente);
    }

    @Test
    void excedeLimiteRetorna429() throws Exception {
        for (int i = 0; i < 20; i++) consultar("ZZZZZZZZ", "0000", "10.0.0.9").andExpect(status().isNotFound());
        consultar("ZZZZZZZZ", "0000", "10.0.0.9").andExpect(status().isTooManyRequests());
    }

    @Test
    void ultimos4InvalidosRetornam400() throws Exception {
        consultar("ABCDEFGH", "12", "10.0.0.4").andExpect(status().isBadRequest());
    }
}
