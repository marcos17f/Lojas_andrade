package br.com.marcoslab.lojasandrade;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import java.time.LocalDate;
import java.time.ZoneId;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.httpBasic;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class LembreteGarantiaTest {

    @Autowired
    MockMvc mvc;
    @Autowired
    ObjectMapper json;
    @Autowired
    JdbcTemplate jdbc;

    private ResultActions enviar(MockHttpServletRequestBuilder req, String corpo) throws Exception {
        return mvc.perform(req.with(httpBasic("loja", "senha-teste")).contentType(MediaType.APPLICATION_JSON).content(corpo));
    }

    private JsonNode criado(String url, String corpo) throws Exception {
        return json.readTree(enviar(post(url), corpo).andExpect(status().isCreated()).andReturn().getResponse().getContentAsString());
    }

    @BeforeEach
    void avisoPadrao() throws Exception {
        avisoDe(15);
    }

    private void avisoDe(int dias) throws Exception {
        enviar(put("/api/loja"), "{\"nome\":\"Lojas Andrade\",\"whatsapp\":\"5589981379610\",\"diasAvisoGarantia\":" + dias + "}").andExpect(status().isOk());
    }

    private long categoria(String nome) throws Exception {
        String r = mvc.perform(get("/api/categorias").with(httpBasic("loja", "senha-teste"))).andReturn().getResponse().getContentAsString();
        for (JsonNode c : json.readTree(r)) if (c.get("nome").asText().equals(nome)) return c.get("id").asLong();
        throw new AssertionError(nome);
    }

    /** Vende uma caixinha para um cliente novo, com garantia de {@code dias}; devolve {garantiaId, clienteId}. */
    private long[] vendaComGarantia(String whatsapp, int dias) throws Exception {
        String zap = whatsapp == null ? "" : ",\"whatsapp\":\"" + whatsapp + "\"";
        long cli = criado("/api/clientes", "{\"nome\":\"Cliente Lembrete\"" + zap + ",\"consentimento\":true}").get("id").asLong();
        long prod = criado("/api/produtos", "{\"nome\":\"Caixa Teste\",\"categoriaId\":" + categoria("Caixinha de som")
                + ",\"preco\":80.00,\"ativo\":true,\"publicado\":true}").get("id").asLong();
        criado("/api/vendas", "{\"clienteId\":" + cli + ",\"formaPagamento\":\"PIX\",\"itens\":[{\"produtoId\":" + prod + ",\"qtd\":1,\"diasGarantia\":" + dias + "}]}");
        String r = mvc.perform(get("/api/garantias").param("clienteId", String.valueOf(cli)).with(httpBasic("loja", "senha-teste")))
                .andReturn().getResponse().getContentAsString();
        return new long[]{json.readTree(r).get(0).get("id").asLong(), cli};
    }

    private JsonNode doCliente(long clienteId) throws Exception {
        String r = mvc.perform(get("/api/lembretes").with(httpBasic("loja", "senha-teste"))).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        for (JsonNode l : json.readTree(r)) if (l.get("clienteId").asLong() == clienteId) return l;
        return null;
    }

    @Test
    void listaGarantiaVencendoEm15Dias() throws Exception {
        long[] g = vendaComGarantia("89912345678", 10);
        JsonNode l = doCliente(g[1]);
        assertNotNull(l);
        assertTrue(l.get("mensagem").asText().startsWith("Olá, Cliente Lembrete! A garantia do seu Caixa Teste vence em "));
        assertTrue(l.get("link").asText().startsWith("https://wa.me/5589912345678?text="));
    }

    @Test
    void naoRepeteDepoisDeEnviado() throws Exception {
        long[] g = vendaComGarantia("89912345678", 10);
        enviar(post("/api/lembretes/enviados"), "{\"garantiaId\":" + g[0] + ",\"canal\":\"SIMULADO\"}").andExpect(status().isCreated());
        assertNull(doCliente(g[1]));
        enviar(post("/api/lembretes/enviados"), "{\"garantiaId\":" + g[0] + ",\"canal\":\"SIMULADO\"}").andExpect(status().isConflict());
    }

    @Test
    void garantiaVencidaNaoEntra() throws Exception {
        long[] g = vendaComGarantia("89912345678", 10);
        LocalDate ontem = LocalDate.now(ZoneId.of("America/Sao_Paulo")).minusDays(1);
        jdbc.update("update garantia set fim = ? where id = ?", ontem, g[0]);
        assertNull(doCliente(g[1]));
    }

    @Test
    void clienteSemWhatsappApareceComoSemTelefone() throws Exception {
        long[] g = vendaComGarantia(null, 10);
        JsonNode l = doCliente(g[1]);
        assertNotNull(l);
        assertEquals(true, l.get("semTelefone").asBoolean());
        assertTrue(l.get("link").isNull());
    }

    @Test
    void diasDeAvisoEditavelMudaALista() throws Exception {
        long[] g = vendaComGarantia("89912345678", 20);
        assertNull(doCliente(g[1]));
        avisoDe(30);
        assertNotNull(doCliente(g[1]));
    }
}
