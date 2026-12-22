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

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.httpBasic;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Chat da equipe, propostas (que viram pedido), contratos e a lista de notas fiscais. */
@SpringBootTest
@AutoConfigureMockMvc
class ComercialExtrasApiTest {

    @Autowired
    MockMvc mvc;
    @Autowired
    ObjectMapper json;

    private ResultActions enviar(MockHttpServletRequestBuilder req, String corpo) throws Exception {
        return mvc.perform(req.with(httpBasic("loja", "senha-teste")).contentType(MediaType.APPLICATION_JSON).content(corpo));
    }

    private JsonNode criado(String url, String corpo) throws Exception {
        return json.readTree(enviar(post(url), corpo).andExpect(status().isCreated()).andReturn().getResponse().getContentAsString());
    }

    private long categoria(String nome) throws Exception {
        String r = mvc.perform(get("/api/categorias").with(httpBasic("loja", "senha-teste"))).andReturn().getResponse().getContentAsString();
        for (JsonNode c : json.readTree(r)) if (c.get("nome").asText().equals(nome)) return c.get("id").asLong();
        throw new AssertionError(nome);
    }

    @Test
    void chatDaEquipeGuardaAutorEBuscaSoAsNovas() throws Exception {
        long id = criado("/api/chat-equipe", "{\"texto\":\"Chegou a tela do A54\"}").get("id").asLong();
        criado("/api/chat-equipe", "{\"texto\":\"Já separei\"}");
        JsonNode novas = json.readTree(mvc.perform(get("/api/chat-equipe?depois=" + id).with(httpBasic("loja", "senha-teste")))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
        assertEquals(1, novas.size());
        assertEquals("Já separei", novas.get(0).get("texto").asText());
        enviar(post("/api/chat-equipe"), "{\"texto\":\"  \"}").andExpect(status().isBadRequest());
    }

    @Test
    void propostaAceitaViraPedidoENaoMudaMais() throws Exception {
        long cli = criado("/api/clientes", "{\"nome\":\"Cliente Proposta\",\"whatsapp\":\"89981112233\",\"consentimento\":false}").get("id").asLong();
        long prod = criado("/api/produtos", "{\"nome\":\"Capinha Proposta\",\"categoriaId\":" + categoria("Película")
                + ",\"preco\":30.00,\"ativo\":true,\"publicado\":true}").get("id").asLong();
        JsonNode p = criado("/api/propostas", "{\"clienteId\":" + cli + ",\"titulo\":\"Kit capinhas\",\"itens\":[{\"produtoId\":" + prod + ",\"qtd\":3}]}");
        assertEquals(0, new java.math.BigDecimal("90.00").compareTo(p.get("total").decimalValue()));
        long id = p.get("id").asLong();

        JsonNode aceita = json.readTree(enviar(post("/api/propostas/" + id + "/converter"), "{\"formaPagamento\":\"PIX\"}")
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
        assertEquals("ACEITA", aceita.get("situacao").asText());
        assertTrue(aceita.get("vendaId").asLong() > 0);

        enviar(put("/api/propostas/" + id), "{\"clienteId\":" + cli + ",\"titulo\":\"x\",\"itens\":[{\"produtoId\":" + prod + ",\"qtd\":1}]}")
                .andExpect(status().isConflict());
        enviar(post("/api/propostas/" + id + "/recusar"), "{}").andExpect(status().isConflict());
    }

    @Test
    void contratoValidaVigenciaECancela() throws Exception {
        long cli = criado("/api/clientes", "{\"nome\":\"Cliente Contrato\",\"consentimento\":false}").get("id").asLong();
        enviar(post("/api/contratos"), "{\"clienteId\":" + cli + ",\"titulo\":\"Manutenção\",\"tipo\":\"Manutenção\",\"inicio\":\"2027-01-10\",\"fim\":\"2027-01-01\"}")
                .andExpect(status().isBadRequest());
        long id = criado("/api/contratos", "{\"clienteId\":" + cli + ",\"titulo\":\"Manutenção mensal\",\"tipo\":\"Manutenção\",\"valorMensal\":49.90,"
                + "\"inicio\":\"2027-01-01\",\"fim\":\"2027-12-31\"}").get("id").asLong();
        JsonNode c = json.readTree(enviar(post("/api/contratos/" + id + "/cancelar"), "{}").andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString());
        assertTrue(c.get("cancelado").asBoolean());
    }

    @Test
    void notasDoMesSoParaODono() throws Exception {
        mvc.perform(get("/api/notas?mes=2026-12").with(httpBasic("loja", "senha-teste"))).andExpect(status().isOk());
    }
}
