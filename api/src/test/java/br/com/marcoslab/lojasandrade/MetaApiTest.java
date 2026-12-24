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
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class MetaApiTest {

    @Autowired
    MockMvc mvc;
    @Autowired
    ObjectMapper json;

    private JsonNode definir(String corpo) throws Exception {
        return json.readTree(mvc.perform(put("/api/metas").with(httpBasic("loja", "senha-teste")).contentType(MediaType.APPLICATION_JSON).content(corpo))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
    }

    @Test
    void definirDeNovoTrocaOAlvoSemDuplicarEExcluiTira() throws Exception {
        long id = definir("{\"mes\":\"2031-05\",\"indicador\":\"FATURAMENTO\",\"alvo\":10000}").get("id").asLong();
        JsonNode outra = definir("{\"mes\":\"2031-05\",\"indicador\":\"FATURAMENTO\",\"alvo\":15000}");
        assertEquals(id, outra.get("id").asLong());
        JsonNode lista = json.readTree(mvc.perform(get("/api/metas?mes=2031-05").with(httpBasic("loja", "senha-teste")))
                .andReturn().getResponse().getContentAsString());
        assertEquals(1, lista.size());
        assertEquals(0, new java.math.BigDecimal("15000").compareTo(lista.get(0).get("alvo").decimalValue()));
        mvc.perform(delete("/api/metas/" + id).with(httpBasic("loja", "senha-teste"))).andExpect(status().isNoContent());
    }

    @Test
    void metaPorPessoaConviveComADaLojaEValeSoParaVendasEOs() throws Exception {
        long loja = definir("{\"mes\":\"2031-06\",\"indicador\":\"VENDAS_VALOR\",\"alvo\":9000}").get("id").asLong();
        JsonNode ana = definir("{\"mes\":\"2031-06\",\"indicador\":\"VENDAS_VALOR\",\"alvo\":3000,\"responsavel\":\"Ana\"}");
        org.junit.jupiter.api.Assertions.assertNotEquals(loja, ana.get("id").asLong());
        assertEquals("Ana", ana.get("responsavel").asText());
        assertEquals(ana.get("id").asLong(), definir("{\"mes\":\"2031-06\",\"indicador\":\"VENDAS_VALOR\",\"alvo\":3500,\"responsavel\":\"Ana\"}").get("id").asLong());
        mvc.perform(put("/api/metas").with(httpBasic("loja", "senha-teste")).contentType(MediaType.APPLICATION_JSON)
                .content("{\"mes\":\"2031-06\",\"indicador\":\"FATURAMENTO\",\"alvo\":1,\"responsavel\":\"Ana\"}")).andExpect(status().isBadRequest());
    }

    @Test
    void recusaMesInvalidoAlvoZeroEAprovacaoAcimaDe100() throws Exception {
        var dono = httpBasic("loja", "senha-teste");
        mvc.perform(put("/api/metas").with(dono).contentType(MediaType.APPLICATION_JSON).content("{\"mes\":\"2031-13\",\"indicador\":\"FATURAMENTO\",\"alvo\":1}"))
                .andExpect(status().isBadRequest());
        mvc.perform(put("/api/metas").with(dono).contentType(MediaType.APPLICATION_JSON).content("{\"mes\":\"2031-05\",\"indicador\":\"VENDAS_QTD\",\"alvo\":0}"))
                .andExpect(status().isBadRequest());
        mvc.perform(put("/api/metas").with(dono).contentType(MediaType.APPLICATION_JSON).content("{\"mes\":\"2031-05\",\"indicador\":\"APROVACAO\",\"alvo\":120}"))
                .andExpect(status().isBadRequest());
    }
}
