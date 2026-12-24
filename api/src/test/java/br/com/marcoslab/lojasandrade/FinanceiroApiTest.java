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

import java.math.BigDecimal;
import java.time.YearMonth;
import java.time.ZoneId;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.httpBasic;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class FinanceiroApiTest {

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

    private JsonNode lancamentosDoMes() throws Exception {
        String mes = YearMonth.now(ZoneId.of("America/Sao_Paulo")).toString();
        return json.readTree(mvc.perform(get("/api/financeiro/lancamentos").param("mes", mes).with(httpBasic("loja", "senha-teste")))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
    }

    private boolean temEntrada(String origem, long origemId) throws Exception {
        for (JsonNode l : lancamentosDoMes()) {
            if (l.get("origem").asText().equals(origem) && l.get("origemId").asLong() == origemId) return true;
        }
        return false;
    }

    @Test
    void contaAPagarFicaEmAbertoAteSerPagaESoEntaoContaNoSaldo() throws Exception {
        String mes = YearMonth.now(ZoneId.of("America/Sao_Paulo")).toString();
        java.util.function.Supplier<JsonNode> resumo = () -> {
            try {
                return json.readTree(mvc.perform(get("/api/financeiro/resumo").param("mes", mes).with(httpBasic("loja", "senha-teste")))
                        .andReturn().getResponse().getContentAsString());
            } catch (Exception e) {
                throw new RuntimeException(e);
            }
        };
        JsonNode antes = resumo.get();
        String dia = java.time.LocalDate.now(ZoneId.of("America/Sao_Paulo")).toString();
        long id = criado("/api/financeiro/lancamentos", "{\"tipo\":\"SAIDA\",\"descricao\":\"Aluguel\",\"valor\":1000.00,\"data\":\"" + dia
                + "\",\"pago\":false,\"categoria\":\"Aluguel\"}").get("id").asLong();
        JsonNode aberto = resumo.get();
        assertEquals(0, antes.get("saidas").decimalValue().compareTo(aberto.get("saidas").decimalValue()));
        assertEquals(0, antes.get("aPagar").decimalValue().add(new java.math.BigDecimal("1000")).compareTo(aberto.get("aPagar").decimalValue()));

        enviar(post("/api/financeiro/lancamentos/" + id + "/pagar"), "{}").andExpect(status().isOk());
        JsonNode pago = resumo.get();
        assertEquals(0, antes.get("saidas").decimalValue().add(new java.math.BigDecimal("1000")).compareTo(pago.get("saidas").decimalValue()));
        assertEquals(0, antes.get("aPagar").decimalValue().compareTo(pago.get("aPagar").decimalValue()));

        mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete("/api/financeiro/lancamentos/" + id)
                .with(httpBasic("loja", "senha-teste"))).andExpect(status().isNoContent());
    }

    @Test
    void lancamentoDeVendaNaoSeEditaNemExclui() throws Exception {
        long prod = criado("/api/produtos", "{\"nome\":\"Película Trava\",\"categoriaId\":" + categoria("Película")
                + ",\"preco\":20.00,\"ativo\":true,\"publicado\":true}").get("id").asLong();
        long venda = criado("/api/vendas", "{\"formaPagamento\":\"PIX\",\"itens\":[{\"produtoId\":" + prod + ",\"qtd\":1}]}").get("id").asLong();
        long lanc = -1;
        for (JsonNode l : lancamentosDoMes()) if (l.get("origem").asText().equals("VENDA") && l.get("origemId").asLong() == venda) lanc = l.get("id").asLong();
        mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete("/api/financeiro/lancamentos/" + lanc)
                .with(httpBasic("loja", "senha-teste"))).andExpect(status().isConflict());
        enviar(post("/api/financeiro/lancamentos/" + lanc + "/pagar").param("pago", "false"), "{}")
                .andExpect(status().isConflict());
    }

    @Test
    void peliculaSemClienteEntraNoFinanceiro() throws Exception {
        long prod = criado("/api/produtos", "{\"nome\":\"Película Fin\",\"categoriaId\":" + categoria("Película")
                + ",\"preco\":20.00,\"ativo\":true,\"publicado\":true}").get("id").asLong();
        long venda = criado("/api/vendas", "{\"formaPagamento\":\"DINHEIRO\",\"itens\":[{\"produtoId\":" + prod + ",\"qtd\":2}]}").get("id").asLong();
        assertTrue(temEntrada("VENDA", venda));
    }

    @Test
    void entregaDeOrdemCriaEntrada() throws Exception {
        long cli = criado("/api/clientes", "{\"nome\":\"Cliente Fin\",\"consentimento\":true}").get("id").asLong();
        long ap = criado("/api/clientes/" + cli + "/aparelhos", "{\"marca\":\"Xiaomi\",\"modelo\":\"Redmi 12\"}").get("id").asLong();
        long os = criado("/api/ordens", "{\"clienteId\":" + cli + ",\"aparelhoId\":" + ap + ",\"defeito\":\"Bateria\"}").get("id").asLong();
        criado("/api/ordens/" + os + "/itens", "{\"descricao\":\"Bateria\",\"categoriaId\":" + categoria("Reparo") + ",\"valor\":120.00}");
        for (String s : new String[]{"ORCAMENTO", "APROVADO", "PRONTO", "ENTREGUE"}) {
            enviar(put("/api/ordens/" + os + "/status"), "{\"status\":\"" + s + "\"}").andExpect(status().isOk());
        }
        assertTrue(temEntrada("ORDEM", os));
    }

    @Test
    void resumoDoMesSomaCerto() throws Exception {
        criado("/api/financeiro/lancamentos", "{\"tipo\":\"ENTRADA\",\"descricao\":\"Ajuste\",\"valor\":100.00,\"data\":\"2020-01-15\"}");
        criado("/api/financeiro/lancamentos", "{\"tipo\":\"SAIDA\",\"descricao\":\"Peças\",\"valor\":30.00,\"data\":\"2020-01-20\"}");
        JsonNode r = json.readTree(mvc.perform(get("/api/financeiro/resumo").param("mes", "2020-01").with(httpBasic("loja", "senha-teste")))
                .andReturn().getResponse().getContentAsString());
        assertEquals(0, new BigDecimal("100.00").compareTo(r.get("entradas").decimalValue()));
        assertEquals(0, new BigDecimal("30.00").compareTo(r.get("saidas").decimalValue()));
        assertEquals(0, new BigDecimal("70.00").compareTo(r.get("saldo").decimalValue()));
    }

    @Test
    void resumoPorPeriodoLivreParaOFiltroDoDashboard() throws Exception {
        criado("/api/financeiro/lancamentos", "{\"tipo\":\"ENTRADA\",\"descricao\":\"Venda\",\"valor\":50.00,\"data\":\"2019-03-10\"}");
        criado("/api/financeiro/lancamentos", "{\"tipo\":\"ENTRADA\",\"descricao\":\"Fora\",\"valor\":999.00,\"data\":\"2019-03-20\"}");
        JsonNode r = json.readTree(mvc.perform(get("/api/financeiro/resumo").param("de", "2019-03-01").param("ate", "2019-03-15").with(httpBasic("loja", "senha-teste")))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
        assertEquals(0, new BigDecimal("50.00").compareTo(r.get("entradas").decimalValue()), "só o que cai entre as datas");
        mvc.perform(get("/api/financeiro/lancamentos").param("de", "2019-03-15").param("ate", "2019-03-01").with(httpBasic("loja", "senha-teste")))
                .andExpect(status().isBadRequest());
    }

    @Test
    void valorNegativoRetorna400() throws Exception {
        enviar(post("/api/financeiro/lancamentos"), "{\"tipo\":\"SAIDA\",\"descricao\":\"x\",\"valor\":-1,\"data\":\"2020-01-15\"}")
                .andExpect(status().isBadRequest());
    }
}
