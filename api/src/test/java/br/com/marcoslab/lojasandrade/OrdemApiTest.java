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
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.httpBasic;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class OrdemApiTest {

    @Autowired
    MockMvc mvc;
    @Autowired
    ObjectMapper json;

    private ResultActions enviar(org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder req, String corpo) throws Exception {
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

    /** Abre uma ordem nova (cliente + aparelho novos) e devolve {ordemId, clienteId}. */
    private long[] novaOrdem() throws Exception {
        long c = criado("/api/clientes", "{\"nome\":\"Cliente OS\",\"whatsapp\":\"89977776666\",\"consentimento\":true}").get("id").asLong();
        long a = criado("/api/clientes/" + c + "/aparelhos", "{\"marca\":\"Motorola\",\"modelo\":\"G54\"}").get("id").asLong();
        long o = criado("/api/ordens", "{\"clienteId\":" + c + ",\"aparelhoId\":" + a + ",\"defeito\":\"Tela quebrada\"}").get("id").asLong();
        return new long[]{o, c};
    }

    private void avancar(long ordem, String s) throws Exception {
        enviar(put("/api/ordens/" + ordem + "/status"), "{\"status\":\"" + s + "\"}").andExpect(status().isOk());
    }

    private void percorrerAteEntregue(long ordem) throws Exception {
        for (String s : new String[]{"ORCAMENTO", "APROVADO", "PRONTO", "ENTREGUE"}) avancar(ordem, s);
    }

    private int quantasGarantias(long clienteId) throws Exception {
        String r = mvc.perform(get("/api/garantias").param("clienteId", String.valueOf(clienteId)).with(httpBasic("loja", "senha-teste")))
                .andReturn().getResponse().getContentAsString();
        return json.readTree(r).size();
    }

    @Test
    void entregaGeraGarantiaDoItem() throws Exception {
        long[] oc = novaOrdem();
        criado("/api/ordens/" + oc[0] + "/itens", "{\"descricao\":\"Troca de tela\",\"categoriaId\":" + categoria("Reparo") + ",\"valor\":250.00}");
        percorrerAteEntregue(oc[0]);
        assertEquals(1, quantasGarantias(oc[1]));
    }

    @Test
    void statusForaDeOrdemRetorna409() throws Exception {
        long[] oc = novaOrdem();
        enviar(put("/api/ordens/" + oc[0] + "/status"), "{\"status\":\"PRONTO\"}").andExpect(status().isConflict());
    }

    @Test
    void itemSemGarantiaNaoGeraNada() throws Exception {
        long[] oc = novaOrdem();
        criado("/api/ordens/" + oc[0] + "/itens", "{\"descricao\":\"Película\",\"categoriaId\":" + categoria("Película") + ",\"valor\":20.00}");
        percorrerAteEntregue(oc[0]);
        assertEquals(0, quantasGarantias(oc[1]));
    }

    @Test
    void ordemEntregueNaoPodeMudarItens() throws Exception {
        long[] oc = novaOrdem();
        percorrerAteEntregue(oc[0]);
        enviar(post("/api/ordens/" + oc[0] + "/itens"),
                "{\"descricao\":\"Tarde demais\",\"categoriaId\":" + categoria("Reparo") + ",\"valor\":10.00}").andExpect(status().isConflict());
    }

    @Test
    void aparelhoDeOutroClienteRetorna409() throws Exception {
        long[] a = novaOrdem();
        long outro = criado("/api/clientes", "{\"nome\":\"Outro\",\"consentimento\":false}").get("id").asLong();
        long aparelhoDoOutro = criado("/api/clientes/" + outro + "/aparelhos", "{\"marca\":\"LG\",\"modelo\":\"K10\"}").get("id").asLong();
        enviar(post("/api/ordens"), "{\"clienteId\":" + a[1] + ",\"aparelhoId\":" + aparelhoDoOutro + ",\"defeito\":\"x\"}")
                .andExpect(status().isConflict());
    }
}
