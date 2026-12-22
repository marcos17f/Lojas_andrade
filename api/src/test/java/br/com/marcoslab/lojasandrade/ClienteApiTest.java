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
class ClienteApiTest {

    @Autowired
    MockMvc mvc;
    @Autowired
    ObjectMapper json;

    private JsonNode criarCliente(String corpo) throws Exception {
        String r = mvc.perform(post("/api/clientes").with(httpBasic("loja", "senha-teste")).contentType(MediaType.APPLICATION_JSON)
                .content(corpo)).andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        return json.readTree(r);
    }

    private JsonNode buscar(String q) throws Exception {
        String r = mvc.perform(get("/api/clientes").param("q", q).with(httpBasic("loja", "senha-teste")))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        return json.readTree(r);
    }

    @Test
    void criaClienteComAparelho() throws Exception {
        JsonNode c = criarCliente("{\"nome\":\"Maria Souza\",\"whatsapp\":\"(89) 99999-1111\",\"consentimento\":true}");
        assertEquals("89999991111", c.get("whatsapp").asText());
        mvc.perform(post("/api/clientes/" + c.get("id").asLong() + "/aparelhos").with(httpBasic("loja", "senha-teste"))
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"marca\":\"Samsung\",\"modelo\":\"A15\"}")).andExpect(status().isCreated());
        String r = mvc.perform(get("/api/clientes/" + c.get("id").asLong() + "/aparelhos").with(httpBasic("loja", "senha-teste")))
                .andReturn().getResponse().getContentAsString();
        assertEquals("A15", json.readTree(r).get(0).get("modelo").asText());
    }

    @Test
    void buscaPorTelefoneIgnoraMascara() throws Exception {
        criarCliente("{\"nome\":\"Joao Telefone\",\"whatsapp\":\"89981379610\",\"consentimento\":true}");
        JsonNode achados = buscar("(89) 98137-9610");
        assertTrue(achados.size() >= 1);
        assertEquals("Joao Telefone", achados.get(0).get("nome").asText());
    }

    @Test
    void clienteSemWhatsappEPermitido() throws Exception {
        JsonNode c = criarCliente("{\"nome\":\"Sem Zap\",\"consentimento\":false}");
        assertTrue(c.get("whatsapp").isNull());
    }

    @Test
    void aparelhoDeClienteInexistenteRetorna404() throws Exception {
        mvc.perform(post("/api/clientes/999999/aparelhos").with(httpBasic("loja", "senha-teste"))
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"marca\":\"X\",\"modelo\":\"Y\"}")).andExpect(status().isNotFound());
    }

    @Test
    void cadastroCompletoDeFornecedorEEdicao() throws Exception {
        JsonNode c = criarCliente("{\"nome\":\"Distribuidora Peças\",\"whatsapp\":\"89911112222\",\"consentimento\":false,\"tipo\":\"FORNECEDOR\","
                + "\"documento\":\"11.222.333/0001-81\",\"email\":\"vendas@pecas.test\",\"cidade\":\"Bom Jesus\",\"uf\":\"pi\",\"nascimento\":\"1990-12-05\"}");
        assertEquals("FORNECEDOR", c.get("tipo").asText());
        assertEquals("PI", c.get("uf").asText());
        assertEquals("1990-12-05", c.get("nascimento").asText());
        String r = mvc.perform(put("/api/clientes/" + c.get("id").asLong()).with(httpBasic("loja", "senha-teste")).contentType(org.springframework.http.MediaType.APPLICATION_JSON)
                .content("{\"nome\":\"Distribuidora Peças Ltda\",\"whatsapp\":\"89911112222\",\"consentimento\":false,\"tipo\":\"AMBOS\",\"liberado\":true,"
                        + "\"proximoContato\":\"2026-12-30\"}")).andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        JsonNode editado = json.readTree(r);
        assertEquals("Distribuidora Peças Ltda", editado.get("nome").asText());
        assertTrue(editado.get("liberado").asBoolean());
        assertEquals("2026-12-30", editado.get("proximoContato").asText());
        mvc.perform(put("/api/clientes/" + c.get("id").asLong()).with(httpBasic("loja", "senha-teste")).contentType(org.springframework.http.MediaType.APPLICATION_JSON)
                .content("{\"nome\":\"X\",\"consentimento\":false,\"tipo\":\"OUTRO\"}")).andExpect(status().isBadRequest());
    }
}
