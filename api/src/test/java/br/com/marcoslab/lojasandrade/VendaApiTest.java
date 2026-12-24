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

import java.time.LocalDate;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.httpBasic;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class VendaApiTest {

    @Autowired
    MockMvc mvc;
    @Autowired
    ObjectMapper json;

    private ResultActions postar(String url, String corpo) throws Exception {
        return mvc.perform(post(url).with(httpBasic("loja", "senha-teste")).contentType(MediaType.APPLICATION_JSON).content(corpo));
    }

    private JsonNode criado(String url, String corpo) throws Exception {
        return json.readTree(postar(url, corpo).andExpect(status().isCreated()).andReturn().getResponse().getContentAsString());
    }

    private long categoria(String nome) throws Exception {
        String r = mvc.perform(get("/api/categorias").with(httpBasic("loja", "senha-teste"))).andReturn().getResponse().getContentAsString();
        for (JsonNode c : json.readTree(r)) if (c.get("nome").asText().equals(nome)) return c.get("id").asLong();
        throw new AssertionError(nome);
    }

    private long produto(String nome, String categoria) throws Exception {
        return criado("/api/produtos", String.format("{\"nome\":\"%s\",\"categoriaId\":%d,\"preco\":100.00,\"ativo\":true,\"publicado\":true}",
                nome, categoria(categoria))).get("id").asLong();
    }

    private long cliente() throws Exception {
        return criado("/api/clientes", "{\"nome\":\"Cliente Venda\",\"whatsapp\":\"89988887777\",\"consentimento\":true}").get("id").asLong();
    }

    @Test
    void peliculaSemClienteRegistraSemGarantia() throws Exception {
        long p = produto("Película 3D", "Película");
        String r = postar("/api/vendas", "{\"formaPagamento\":\"PIX\",\"itens\":[{\"produtoId\":" + p + ",\"qtd\":2}]}")
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        JsonNode v = json.readTree(r);
        assertEquals(0, v.get("garantias").size());
        assertEquals(0, new java.math.BigDecimal("200.00").compareTo(v.get("total").decimalValue()));
    }

    @Test
    void celularGeraGarantiaDe365Dias() throws Exception {
        long p = produto("Galaxy A15", "Celular");
        JsonNode v = criado("/api/vendas", "{\"clienteId\":" + cliente() + ",\"formaPagamento\":\"PIX\",\"itens\":[{\"produtoId\":" + p + ",\"qtd\":1}]}");
        assertEquals(1, v.get("garantias").size());
        assertEquals(LocalDate.now(java.time.ZoneId.of("America/Sao_Paulo")).plusDays(365).toString(), v.get("garantias").get(0).get("fim").asText());
    }

    @Test
    void ajusteDeDiasValeSoNaquelaVenda() throws Exception {
        long p = produto("Caixa JBL", "Caixinha de som");
        long c = cliente();
        JsonNode v = criado("/api/vendas", "{\"clienteId\":" + c + ",\"formaPagamento\":\"PIX\",\"itens\":[{\"produtoId\":" + p + ",\"qtd\":1,\"diasGarantia\":30}]}");
        assertEquals(LocalDate.now(java.time.ZoneId.of("America/Sao_Paulo")).plusDays(30).toString(), v.get("garantias").get(0).get("fim").asText());
        JsonNode v2 = criado("/api/vendas", "{\"clienteId\":" + c + ",\"formaPagamento\":\"PIX\",\"itens\":[{\"produtoId\":" + p + ",\"qtd\":1}]}");
        assertEquals(LocalDate.now(java.time.ZoneId.of("America/Sao_Paulo")).plusDays(180).toString(), v2.get("garantias").get(0).get("fim").asText());
    }

    @Test
    void listaTrazAVendaComClienteEItens() throws Exception {
        long p = produto("Fone Lista", "Celular");
        long c = cliente();
        long id = criado("/api/vendas", "{\"clienteId\":" + c + ",\"formaPagamento\":\"PIX\",\"itens\":[{\"produtoId\":" + p + ",\"qtd\":2}]}").get("id").asLong();
        JsonNode lista = json.readTree(mvc.perform(get("/api/vendas").with(httpBasic("loja", "senha-teste")))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
        JsonNode v = null;
        for (JsonNode x : lista) if (x.get("id").asLong() == id) v = x;
        assertEquals("Cliente Venda", v.get("clienteNome").asText());
        assertEquals("Fone Lista", v.get("itens").get(0).get("nome").asText());
        assertEquals(2, v.get("itens").get(0).get("qtd").asInt());
        assertEquals(0, new java.math.BigDecimal("200.00").compareTo(v.get("total").decimalValue()));
    }

    @Test
    void quantidadeZeroRetorna400() throws Exception {
        long p = produto("Película X", "Película");
        postar("/api/vendas", "{\"formaPagamento\":\"PIX\",\"itens\":[{\"produtoId\":" + p + ",\"qtd\":0}]}").andExpect(status().isBadRequest());
    }

    @Test
    void clienteInexistenteRetorna404() throws Exception {
        long p = produto("Película Y", "Película");
        postar("/api/vendas", "{\"clienteId\":999999,\"formaPagamento\":\"PIX\",\"itens\":[{\"produtoId\":" + p + ",\"qtd\":1}]}")
                .andExpect(status().isNotFound());
    }

    @Test
    void itemComGarantiaSemClienteRetorna400() throws Exception {
        long p = produto("Relógio Smart", "Relógio");
        postar("/api/vendas", "{\"formaPagamento\":\"PIX\",\"itens\":[{\"produtoId\":" + p + ",\"qtd\":1}]}").andExpect(status().isBadRequest());
    }

    @Test
    void vendaComUnidadeBaixaEstoqueERecusaSemSaldo() throws Exception {
        long u = criado("/api/unidades", "{\"nome\":\"Loja Venda Estoque\",\"endereco\":\"Rua E, 5\",\"ativa\":true}").get("id").asLong();
        long p = produto("Cabo USB-C", "Película");
        mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put("/api/estoque")
                        .with(httpBasic("loja", "senha-teste")).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"produtoId\":" + p + ",\"unidadeId\":" + u + ",\"quantidade\":5}"))
                .andExpect(status().isOk());

        postar("/api/vendas", "{\"unidadeId\":" + u + ",\"formaPagamento\":\"PIX\",\"itens\":[{\"produtoId\":" + p + ",\"qtd\":2}]}")
                .andExpect(status().isCreated());

        JsonNode est = json.readTree(mvc.perform(get("/api/estoque?unidadeId=" + u).with(httpBasic("loja", "senha-teste")))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
        assertEquals(3, est.get(0).get("quantidade").asInt());

        postar("/api/vendas", "{\"unidadeId\":" + u + ",\"formaPagamento\":\"PIX\",\"itens\":[{\"produtoId\":" + p + ",\"qtd\":4}]}")
                .andExpect(status().isConflict());
    }

    @Test
    void cancelarDuasVezesDa409ENaoDuplicaEstoqueNemCaixa() throws Exception {
        long u = criado("/api/unidades", "{\"nome\":\"Loja Cancela Duplo\",\"endereco\":\"Rua C, 9\",\"ativa\":true}").get("id").asLong();
        long p1 = produto("Película Ordem 1", "Película");
        long p2 = produto("Película Ordem 2", "Película");
        mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put("/api/estoque")
                        .with(httpBasic("loja", "senha-teste")).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"produtoId\":" + p1 + ",\"unidadeId\":" + u + ",\"quantidade\":10}"))
                .andExpect(status().isOk());
        mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put("/api/estoque")
                        .with(httpBasic("loja", "senha-teste")).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"produtoId\":" + p2 + ",\"unidadeId\":" + u + ",\"quantidade\":8}"))
                .andExpect(status().isOk());

        // envia itens em ordem inversa de produtoId para exercitar a ordenação anti-deadlock
        long vendaId = criado("/api/vendas", "{\"unidadeId\":" + u + ",\"formaPagamento\":\"PIX\",\"itens\":[{\"produtoId\":" + p2
                + ",\"qtd\":3},{\"produtoId\":" + p1 + ",\"qtd\":2}]}").get("id").asLong();

        postar("/api/vendas/" + vendaId + "/cancelar", "{\"motivo\":\"Desistência\"}").andExpect(status().isOk());
        postar("/api/vendas/" + vendaId + "/cancelar", "{\"motivo\":\"Desistência\"}").andExpect(status().isConflict());

        JsonNode est = json.readTree(mvc.perform(get("/api/estoque?unidadeId=" + u).with(httpBasic("loja", "senha-teste")))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
        for (JsonNode item : est) {
            if (item.get("produtoId").asLong() == p1) assertEquals(10, item.get("quantidade").asInt(), "estoque do p1 não pode dobrar");
            if (item.get("produtoId").asLong() == p2) assertEquals(8, item.get("quantidade").asInt(), "estoque do p2 não pode dobrar");
        }

        String mes = java.time.YearMonth.now(java.time.ZoneId.of("America/Sao_Paulo")).toString();
        JsonNode lancs = json.readTree(mvc.perform(get("/api/financeiro/lancamentos?mes=" + mes).with(httpBasic("loja", "senha-teste")))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
        int estornos = 0;
        for (JsonNode l : lancs) {
            if ("VENDA".equals(l.get("origem").asText()) && l.get("origemId").asLong() == vendaId && "SAIDA".equals(l.get("tipo").asText())) estornos++;
        }
        assertEquals(1, estornos, "estorno no caixa deve ser lançado uma única vez");
    }
}
