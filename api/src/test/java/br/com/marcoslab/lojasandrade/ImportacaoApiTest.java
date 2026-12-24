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
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.httpBasic;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Importar planilha: clientes sem duplicar WhatsApp e sem consentimento; produtos criam ou atualizam pelo nome. */
@SpringBootTest
@AutoConfigureMockMvc
class ImportacaoApiTest {

    @Autowired
    MockMvc mvc;
    @Autowired
    ObjectMapper json;

    private JsonNode importar(String tipo, String corpo) throws Exception {
        return json.readTree(mvc.perform(post("/api/importar/" + tipo).with(httpBasic("loja", "senha-teste")).contentType(MediaType.APPLICATION_JSON).content(corpo))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
    }

    @Test
    void clientesNaoDuplicamOWhatsappEEntramSemConsentimento() throws Exception {
        JsonNode r = importar("clientes", """
                [{"nome":"Importada Um","whatsapp":"(89) 99911-0001","cidade":"Bom Jesus","nascimento":"15/03/1990"},
                 {"nome":"Repetida","whatsapp":"5589999110001"},
                 {"nome":"","whatsapp":"89999110002"},
                 {"nome":"Telefone Ruim","whatsapp":"123"},
                 {"nome":"Fornecedor X","tipo":"Fornecedor"}]""");
        assertEquals(3, r.get("criados").asInt(), r.toString());
        assertEquals(1, r.get("ignorados").asInt(), "o mesmo número com 55 é o mesmo cliente");
        assertEquals(2, r.get("erros").size());
        assertEquals(4, r.get("erros").get(0).get("linha").asInt(), "linha da planilha: cabeçalho é a 1");

        JsonNode achado = json.readTree(mvc.perform(get("/api/clientes").param("q", "Importada Um").with(httpBasic("loja", "senha-teste"))).andReturn().getResponse().getContentAsString());
        assertEquals("1990-03-15", achado.get(0).get("nascimento").asText());
        assertFalse(achado.get(0).get("consentimento").asBoolean(), "LGPD: importado não recebe disparo");
        assertEquals(0, importar("clientes", "[{\"nome\":\"Importada Um\",\"whatsapp\":\"89999110001\"}]").get("criados").asInt(), "importar de novo não duplica");
    }

    @Test
    void produtosCriamComCategoriaNovaEAtualizamPeloNome() throws Exception {
        JsonNode r = importar("produtos", """
                [{"nome":"Fone Importado","preco":"R$ 39,90","custo":"12,50","categoria":"Fones Importados","estoqueMinimo":"2"},
                 {"nome":"Sem Preço"},
                 {"nome":"Preço Torto","preco":"abc"}]""");
        assertEquals(1, r.get("criados").asInt(), r.toString());
        assertEquals(2, r.get("erros").size());
        JsonNode r2 = importar("produtos", "[{\"nome\":\"fone importado\",\"preco\":\"44.90\"}]");
        assertEquals(1, r2.get("atualizados").asInt(), "mesmo nome (sem diferenciar maiúscula) atualiza");

        JsonNode lista = json.readTree(mvc.perform(get("/api/produtos").with(httpBasic("loja", "senha-teste"))).andReturn().getResponse().getContentAsString());
        boolean achou = false;
        for (JsonNode p : lista) if (p.get("nome").asText().equals("Fone Importado")) {
            achou = true;
            assertEquals(0, new java.math.BigDecimal("44.90").compareTo(p.get("preco").decimalValue()));
            assertEquals(0, new java.math.BigDecimal("12.50").compareTo(p.get("custo").decimalValue()));
            assertEquals(2, p.get("estoqueMinimo").asInt());
        }
        assertTrue(achou);
        String cats = mvc.perform(get("/api/categorias").with(httpBasic("loja", "senha-teste"))).andReturn().getResponse().getContentAsString();
        assertTrue(cats.contains("Fones Importados"), "categoria nova criada");
    }

    @Test
    void valoresComSeparadorDeMilharEDecimalSaoConvertidosCerto() throws Exception {
        JsonNode r = importar("produtos", """
                [{"nome":"Celular Milhar","preco":"1.500"},
                 {"nome":"Lote Grande","preco":"12.345.678"},
                 {"nome":"Decimal Ponto","preco":"1234.56"},
                 {"nome":"Decimal Brasil","preco":"1.234,56"},
                 {"nome":"Com Cifrao","preco":"R$ 19,90"}]""");
        assertEquals(5, r.get("criados").asInt(), r.toString());
        assertEquals(0, r.get("erros").size());

        JsonNode lista = json.readTree(mvc.perform(get("/api/produtos").with(httpBasic("loja", "senha-teste"))).andReturn().getResponse().getContentAsString());
        java.util.Map<String, java.math.BigDecimal> precos = new java.util.HashMap<>();
        for (JsonNode p : lista) precos.put(p.get("nome").asText(), p.get("preco").decimalValue());
        assertEquals(0, new java.math.BigDecimal("1500.00").compareTo(precos.get("Celular Milhar")));
        assertEquals(0, new java.math.BigDecimal("12345678.00").compareTo(precos.get("Lote Grande")));
        assertEquals(0, new java.math.BigDecimal("1234.56").compareTo(precos.get("Decimal Ponto")));
        assertEquals(0, new java.math.BigDecimal("1234.56").compareTo(precos.get("Decimal Brasil")));
        assertEquals(0, new java.math.BigDecimal("19.90").compareTo(precos.get("Com Cifrao")));
    }
}
