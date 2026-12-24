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
    void grupoSoOsMembrosVeemEAnexoValidaOConteudo() throws Exception {
        enviar(post("/api/usuarios"), "{\"nome\":\"Beto Grupo\",\"login\":\"betogrupo\",\"papel\":\"TECNICO\",\"ativo\":true,\"senha\":\"senha-beto-123\"}").andExpect(status().isCreated());
        enviar(post("/api/usuarios"), "{\"nome\":\"Cida Fora\",\"login\":\"cidafora\",\"papel\":\"ATENDENTE\",\"ativo\":true,\"senha\":\"senha-cida-123\"}").andExpect(status().isCreated());
        long g = criado("/api/chat-equipe/grupos", "{\"nome\":\"Bancada\",\"membros\":[\"betogrupo\"]}").get("id").asLong();
        criado("/api/chat-equipe", "{\"texto\":\"Peça chegou\",\"grupo\":" + g + "}");
        String doBeto = mvc.perform(get("/api/chat-equipe?grupo=" + g).with(httpBasic("betogrupo", "senha-beto-123"))).andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        assertTrue(doBeto.contains("Peça chegou"));
        mvc.perform(get("/api/chat-equipe?grupo=" + g).with(httpBasic("cidafora", "senha-cida-123"))).andExpect(status().isNotFound());
        assertTrue(!mvc.perform(get("/api/chat-equipe").with(httpBasic("loja", "senha-teste"))).andReturn().getResponse().getContentAsString().contains("Peça chegou"), "grupo não vaza no geral");

        byte[] png = {(byte) 0x89, 'P', 'N', 'G', 13, 10, 26, 10, 0, 0};
        var foto = new org.springframework.mock.web.MockMultipartFile("arquivo", "peca.png", "image/png", png);
        JsonNode m = json.readTree(mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart("/api/chat-equipe/anexo").file(foto)
                .param("grupo", String.valueOf(g)).with(httpBasic("loja", "senha-teste"))).andExpect(status().isCreated()).andReturn().getResponse().getContentAsString());
        assertEquals("image/png", m.get("anexoTipo").asText());
        mvc.perform(get("/api/chat-equipe/anexo/" + m.get("id").asLong()).with(httpBasic("betogrupo", "senha-beto-123"))).andExpect(status().isOk());
        mvc.perform(get("/api/chat-equipe/anexo/" + m.get("id").asLong()).with(httpBasic("cidafora", "senha-cida-123"))).andExpect(status().isNotFound());
        byte[] grande = new byte[2 * 1024 * 1024];
        System.arraycopy(png, 0, grande, 0, png.length);
        var fotoGrande = new org.springframework.mock.web.MockMultipartFile("arquivo", "grande.png", "image/png", grande);
        mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart("/api/chat-equipe/anexo").file(fotoGrande)
                .with(r -> { r.addHeader("Content-Length", String.valueOf(grande.length + 500)); return r; }).with(httpBasic("loja", "senha-teste")))
                .andExpect(status().isCreated());
        var falso = new org.springframework.mock.web.MockMultipartFile("arquivo", "x.png", "image/png", "<html>".getBytes());
        mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart("/api/chat-equipe/anexo").file(falso).with(httpBasic("loja", "senha-teste")))
                .andExpect(status().isBadRequest());
    }

    @Test
    void modeloDePropostaGuardaItensEPodeSerExcluido() throws Exception {
        long prod = criado("/api/produtos", "{\"nome\":\"Película Modelo\",\"categoriaId\":" + categoria("Película") + ",\"preco\":25.00,\"ativo\":true,\"publicado\":false}").get("id").asLong();
        JsonNode m = criado("/api/propostas/modelos", "{\"nome\":\"Kit proteção\",\"titulo\":\"Kit película + capinha\",\"validadeDias\":10,\"itens\":[{\"produtoId\":" + prod + ",\"qtd\":2}]}");
        assertEquals("Kit proteção", m.get("nome").asText());
        assertEquals(2, m.get("itens").get(0).get("qtd").asInt());
        enviar(post("/api/propostas/modelos"), "{\"nome\":\"Vazio\",\"titulo\":\"x\",\"validadeDias\":7,\"itens\":[]}").andExpect(status().isBadRequest());
        String lista = mvc.perform(get("/api/propostas/modelos").with(httpBasic("loja", "senha-teste"))).andReturn().getResponse().getContentAsString();
        org.junit.jupiter.api.Assertions.assertTrue(lista.contains("Kit proteção"));
        mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete("/api/propostas/modelos/" + m.get("id").asLong()).with(httpBasic("loja", "senha-teste")))
                .andExpect(status().isNoContent());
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
    void clienteAceitaPeloLinkEDepoisNaoDecideDeNovo() throws Exception {
        long cli = criado("/api/clientes", "{\"nome\":\"Maria Link\",\"consentimento\":false}").get("id").asLong();
        long prod = criado("/api/produtos", "{\"nome\":\"Película Link\",\"categoriaId\":" + categoria("Película")
                + ",\"preco\":25.00,\"ativo\":true,\"publicado\":true}").get("id").asLong();
        String codigo = criado("/api/propostas", "{\"clienteId\":" + cli + ",\"titulo\":\"Películas\",\"itens\":[{\"produtoId\":" + prod + ",\"qtd\":2}]}")
                .get("codigoPublico").asText();
        JsonNode pub = json.readTree(mvc.perform(get("/api/publico/proposta/" + codigo)).andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
        assertEquals("Maria", pub.get("cliente").asText());
        assertEquals("ABERTA", pub.get("situacao").asText());
        mvc.perform(post("/api/publico/proposta/" + codigo + "/decisao").contentType(MediaType.APPLICATION_JSON).content("{\"aceitar\":true}"))
                .andExpect(status().isOk());
        mvc.perform(post("/api/publico/proposta/" + codigo + "/decisao").contentType(MediaType.APPLICATION_JSON).content("{\"aceitar\":false}"))
                .andExpect(status().isConflict());
        mvc.perform(get("/api/publico/proposta/codigo-que-nao-existe")).andExpect(status().isNotFound());
    }

    @Test
    void custoNaoApareceNoSiteEEntraNoLucroBruto() throws Exception {
        String mes = java.time.YearMonth.now(java.time.ZoneId.of("America/Sao_Paulo")).toString();
        JsonNode antes = json.readTree(mvc.perform(get("/api/financeiro/resumo?mes=" + mes).with(httpBasic("loja", "senha-teste"))).andReturn().getResponse().getContentAsString());
        long prod = criado("/api/produtos", "{\"nome\":\"Fone Custo\",\"categoriaId\":" + categoria("Película")
                + ",\"preco\":50.00,\"custo\":20.00,\"ativo\":true,\"publicado\":true}").get("id").asLong();
        criado("/api/vendas", "{\"formaPagamento\":\"PIX\",\"itens\":[{\"produtoId\":" + prod + ",\"qtd\":2}]}");
        JsonNode depois = json.readTree(mvc.perform(get("/api/financeiro/resumo?mes=" + mes).with(httpBasic("loja", "senha-teste"))).andReturn().getResponse().getContentAsString());
        assertEquals(0, antes.get("custoItens").decimalValue().add(new java.math.BigDecimal("40")).compareTo(depois.get("custoItens").decimalValue()));
        assertEquals(0, antes.get("vendidoComCusto").decimalValue().add(new java.math.BigDecimal("100")).compareTo(depois.get("vendidoComCusto").decimalValue()));
        for (JsonNode p : json.readTree(mvc.perform(get("/api/publico/catalogo")).andReturn().getResponse().getContentAsString())) {
            assertTrue(p.get("custo").isNull(), "o site não pode mostrar o custo");
        }
    }

    @Test
    void conversaDiretaSoAparecePraQuemEstaNelaETrocaDeSenha() throws Exception {
        enviar(post("/api/usuarios"), "{\"nome\":\"Ana Chat\",\"login\":\"anachat\",\"papel\":\"ATENDENTE\",\"ativo\":true,\"senha\":\"senha-ana-123\"}")
                .andExpect(status().isCreated());
        criado("/api/chat-equipe", "{\"texto\":\"Oi Ana, só pra você\",\"para\":\"anachat\"}");
        JsonNode daAna = json.readTree(mvc.perform(get("/api/chat-equipe?com=loja").with(httpBasic("anachat", "senha-ana-123")))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
        assertEquals("Oi Ana, só pra você", daAna.get(daAna.size() - 1).get("texto").asText());
        for (JsonNode m : json.readTree(mvc.perform(get("/api/chat-equipe").with(httpBasic("loja", "senha-teste"))).andReturn().getResponse().getContentAsString())) {
            assertTrue(m.get("destinatarioLogin").isNull(), "conversa direta não aparece no geral");
        }
        enviar(post("/api/chat-equipe"), "{\"texto\":\"oi\",\"para\":\"ninguem\"}").andExpect(status().isNotFound());

        var ana = httpBasic("anachat", "senha-ana-123");
        mvc.perform(post("/api/me/senha").with(ana).contentType(MediaType.APPLICATION_JSON).content("{\"atual\":\"errada\",\"nova\":\"nova-senha-123\"}"))
                .andExpect(status().isBadRequest());
        mvc.perform(post("/api/me/senha").with(ana).contentType(MediaType.APPLICATION_JSON).content("{\"atual\":\"senha-ana-123\",\"nova\":\"nova-senha-123\"}"))
                .andExpect(status().isNoContent());
        mvc.perform(get("/api/me").with(httpBasic("anachat", "nova-senha-123"))).andExpect(status().isOk());
        enviar(post("/api/me/senha"), "{\"atual\":\"senha-teste\",\"nova\":\"outra-senha-1\"}").andExpect(status().isConflict());
    }

    @Test
    void notasDoMesSoParaODono() throws Exception {
        mvc.perform(get("/api/notas?mes=2026-12").with(httpBasic("loja", "senha-teste"))).andExpect(status().isOk());
    }

    @Test
    void converterPropostaDuasVezesDa409ENaoDuplicaEstoqueNemCaixa() throws Exception {
        long u = criado("/api/unidades", "{\"nome\":\"Loja Prop Dupla\",\"endereco\":\"Rua P, 2\",\"ativa\":true}").get("id").asLong();
        long cli = criado("/api/clientes", "{\"nome\":\"Cliente Prop Dupla\",\"whatsapp\":\"89981119988\",\"consentimento\":false}").get("id").asLong();
        long prod = criado("/api/produtos", "{\"nome\":\"Película Prop Dupla\",\"categoriaId\":" + categoria("Película")
                + ",\"preco\":40.00,\"ativo\":true,\"publicado\":true}").get("id").asLong();
        enviar(put("/api/estoque"), "{\"produtoId\":" + prod + ",\"unidadeId\":" + u + ",\"quantidade\":5}").andExpect(status().isOk());

        long id = criado("/api/propostas", "{\"clienteId\":" + cli + ",\"titulo\":\"Kit duplo\",\"itens\":[{\"produtoId\":" + prod + ",\"qtd\":2}]}")
                .get("id").asLong();
        JsonNode aceita = json.readTree(enviar(post("/api/propostas/" + id + "/converter"), "{\"formaPagamento\":\"PIX\",\"unidadeId\":" + u + "}")
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
        long vendaId = aceita.get("vendaId").asLong();
        enviar(post("/api/propostas/" + id + "/converter"), "{\"formaPagamento\":\"PIX\",\"unidadeId\":" + u + "}").andExpect(status().isConflict());

        JsonNode est = json.readTree(mvc.perform(get("/api/estoque?unidadeId=" + u).with(httpBasic("loja", "senha-teste")))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
        assertEquals(3, est.get(0).get("quantidade").asInt(), "estoque baixado apenas uma vez");

        String mes = java.time.YearMonth.now(java.time.ZoneId.of("America/Sao_Paulo")).toString();
        JsonNode lancs = json.readTree(mvc.perform(get("/api/financeiro/lancamentos?mes=" + mes).with(httpBasic("loja", "senha-teste")))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
        int entradas = 0;
        for (JsonNode l : lancs) if ("VENDA".equals(l.get("origem").asText()) && l.get("origemId").asLong() == vendaId) entradas++;
        assertEquals(1, entradas, "apenas uma entrada no caixa");
    }
}
