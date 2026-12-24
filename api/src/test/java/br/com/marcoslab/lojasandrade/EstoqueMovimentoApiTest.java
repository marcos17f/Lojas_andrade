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

import java.time.LocalDate;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.httpBasic;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Histórico do estoque: lançamentos manuais e venda ficam registrados com o saldo; saída maior que o saldo é recusada. */
@SpringBootTest
@AutoConfigureMockMvc
class EstoqueMovimentoApiTest {

    @Autowired
    MockMvc mvc;
    @Autowired
    ObjectMapper json;

    private ResultActions enviar(MockHttpServletRequestBuilder req, String corpo) throws Exception {
        return mvc.perform(req.with(httpBasic("loja", "senha-teste")).contentType(MediaType.APPLICATION_JSON).content(corpo));
    }

    private JsonNode ler(ResultActions r) throws Exception {
        return json.readTree(r.andReturn().getResponse().getContentAsString());
    }

    @Test
    void lancamentosEVendaFicamNoHistoricoComOSaldo() throws Exception {
        long unidade = ler(enviar(post("/api/unidades"), "{\"nome\":\"Loja Estoque\",\"endereco\":\"Rua F, 6\",\"ativa\":true}").andExpect(status().isCreated())).get("id").asLong();
        long categoria = ler(mvc.perform(get("/api/categorias").with(httpBasic("loja", "senha-teste")))).get(0).get("id").asLong();
        long produto = ler(enviar(post("/api/produtos"), "{\"nome\":\"Cabo Movimento\",\"categoriaId\":" + categoria + ",\"preco\":20.00,\"ativo\":true,\"publicado\":false,\"estoqueMinimo\":3}")
                .andExpect(status().isCreated())).get("id").asLong();
        String mov = "{\"produtoId\":" + produto + ",\"unidadeId\":" + unidade + ",\"tipo\":\"%s\",\"quantidade\":%d,\"motivo\":\"%s\"}";

        assertEquals(10, ler(enviar(post("/api/estoque/movimentos"), String.format(mov, "ENTRADA", 10, "Compra do fornecedor")).andExpect(status().isCreated())).get("quantidade").asInt());
        assertEquals(8, ler(enviar(post("/api/estoque/movimentos"), String.format(mov, "SAIDA", 2, "Quebrou na vitrine")).andExpect(status().isCreated())).get("quantidade").asInt());
        enviar(post("/api/estoque/movimentos"), String.format(mov, "SAIDA", 99, "x")).andExpect(status().isConflict());
        enviar(post("/api/estoque/movimentos"), String.format(mov, "VENDA", 1, "x")).andExpect(status().isBadRequest());
        enviar(post("/api/vendas"), "{\"unidadeId\":" + unidade + ",\"formaPagamento\":\"DINHEIRO\",\"itens\":[{\"produtoId\":" + produto + ",\"qtd\":3}]}")
                .andExpect(status().isCreated());
        assertEquals(2, ler(enviar(post("/api/estoque/movimentos"), String.format(mov, "BALANCO", 2, "Contagem do mês")).andExpect(status().isCreated())).get("quantidade").asInt());

        String hoje = LocalDate.now().toString();
        JsonNode h = ler(mvc.perform(get("/api/estoque/movimentos").param("produtoId", String.valueOf(produto)).param("de", hoje).param("ate", hoje)
                .with(httpBasic("loja", "senha-teste"))).andExpect(status().isOk()));
        assertEquals(4, h.size(), "entrada, saída, venda e balanço: " + h);
        assertEquals("BALANCO", h.get(0).get("tipo").asText());
        assertEquals(-3, h.get(0).get("quantidade").asInt(), "o balanço registra a diferença (5 → 2)");
        assertEquals("VENDA", h.get(1).get("tipo").asText());
        assertEquals(5, h.get(1).get("saldo").asInt());
        assertEquals("loja", h.get(3).get("usuario").asText(), "quem lançou");
        assertEquals("Cabo Movimento", h.get(3).get("produto").asText());

        JsonNode p = ler(mvc.perform(get("/api/produtos").with(httpBasic("loja", "senha-teste"))));
        for (JsonNode x : p) if (x.get("id").asLong() == produto) assertEquals(3, x.get("estoqueMinimo").asInt());
    }
}
