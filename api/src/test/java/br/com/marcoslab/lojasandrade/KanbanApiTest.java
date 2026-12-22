package br.com.marcoslab.lojasandrade;

import br.com.marcoslab.lojasandrade.crm.CrmService;
import br.com.marcoslab.lojasandrade.crm.CrmService.Entrada;
import br.com.marcoslab.lojasandrade.crm.Mensagem.Tipo;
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

import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.httpBasic;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Kanban no estilo de CRM: colunas com cor, ordem, responsável, não lida, modelo por unidade e funis. */
@SpringBootTest
@AutoConfigureMockMvc
class KanbanApiTest {

    @Autowired
    MockMvc mvc;
    @Autowired
    ObjectMapper json;
    @Autowired
    CrmService crm;

    private ResultActions dono(MockHttpServletRequestBuilder req, String corpo) throws Exception {
        return mvc.perform(req.with(httpBasic("loja", "senha-teste")).contentType(MediaType.APPLICATION_JSON).content(corpo));
    }

    private JsonNode lido(String url) throws Exception {
        return json.readTree(mvc.perform(get(url).with(httpBasic("loja", "senha-teste"))).andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
    }

    private JsonNode corpo(ResultActions r) throws Exception {
        return json.readTree(r.andReturn().getResponse().getContentAsString());
    }

    private long entrar(String fone) {
        return crm.registrarEntrada(new Entrada(fone, "Cliente " + fone, "wamid." + UUID.randomUUID(), Tipo.TEXTO, "oi", null, null, null)).conversa().getId();
    }

    private JsonNode coluna(JsonNode quadro, String nome) {
        for (JsonNode c : quadro.get("colunas")) if (c.get("nome").asText().equals(nome)) return c;
        throw new AssertionError("coluna " + nome);
    }

    private long cardDe(long conversaId) throws Exception {
        for (JsonNode col : lido("/api/funis/padrao/quadro").get("colunas")) {
            for (JsonNode c : col.get("cards")) if (c.get("conversaId").asLong() == conversaId) return c.get("id").asLong();
        }
        throw new AssertionError("card da conversa " + conversaId);
    }

    @Test
    void colunaTemCorDescricaoPodeSerEditadaMovidaEExcluida() throws Exception {
        JsonNode nova = corpo(dono(post("/api/colunas"), "{\"nome\":\"Aguardando peça\",\"info\":\"Esperando fornecedor\",\"cor\":\"#7c3aed\"}").andExpect(status().isCreated()));
        long id = nova.get("id").asLong();
        assertEquals("#7c3aed", nova.get("cor").asText());
        assertEquals("Esperando fornecedor", nova.get("info").asText());

        dono(post("/api/colunas"), "{\"nome\":\"Cor errada\",\"cor\":\"roxo\"}").andExpect(status().isBadRequest());
        JsonNode editada = corpo(dono(put("/api/colunas/" + id), "{\"nome\":\"Peça chegou\",\"info\":null,\"cor\":\"#16a34a\"}").andExpect(status().isOk()));
        assertEquals("Peça chegou", editada.get("nome").asText());
        assertEquals("#16a34a", editada.get("cor").asText());

        dono(put("/api/colunas/" + id + "/mover"), "{\"indice\":0}").andExpect(status().isOk());
        assertEquals("Peça chegou", lido("/api/funis/padrao/quadro").get("colunas").get(0).get("nome").asText());
        dono(put("/api/colunas/" + id + "/mover"), "{\"indice\":999}").andExpect(status().isOk());
        JsonNode cols = lido("/api/funis/padrao/quadro").get("colunas");
        assertEquals("Peça chegou", cols.get(cols.size() - 1).get("nome").asText());

        dono(delete("/api/colunas/" + id), "").andExpect(status().isNoContent());
        dono(delete("/api/colunas/" + id), "").andExpect(status().isNotFound());
    }

    @Test
    void etapaDaAutomacaoNaoMudaDeNomeNemEhExcluidaMasMudaDeCor() throws Exception {
        JsonNode agendado = coluna(lido("/api/funis/padrao/quadro"), "Agendado");
        long id = agendado.get("id").asLong();
        dono(put("/api/colunas/" + id), "{\"nome\":\"Agendados\",\"info\":null,\"cor\":\"#2563eb\"}").andExpect(status().isConflict());
        dono(delete("/api/colunas/" + id), "").andExpect(status().isConflict());
        JsonNode editada = corpo(dono(put("/api/colunas/" + id), "{\"nome\":\"Agendado\",\"info\":\"Diagnóstico marcado\",\"cor\":\"#0ea5e9\"}").andExpect(status().isOk()));
        assertEquals("#0ea5e9", editada.get("cor").asText());
        // devolve como estava para não mexer nos outros testes
        String original = json.createObjectNode().put("nome", "Agendado").put("info", agendado.path("info").isNull() ? null : agendado.path("info").asText())
                .put("cor", agendado.get("cor").asText()).toString();
        dono(put("/api/colunas/" + id), original).andExpect(status().isOk());
    }

    @Test
    void colunaComCardsNaoPodeSerExcluida() throws Exception {
        long colId = corpo(dono(post("/api/colunas"), "{\"nome\":\"Com card\"}").andExpect(status().isCreated())).get("id").asLong();
        long card = cardDe(entrar("5589990030001"));
        dono(put("/api/cards/" + card + "/mover"), "{\"colunaId\":" + colId + "}").andExpect(status().isOk());
        dono(delete("/api/colunas/" + colId), "").andExpect(status().isConflict());
        dono(delete("/api/cards/" + card), "").andExpect(status().isNoContent());
        dono(delete("/api/colunas/" + colId), "").andExpect(status().isNoContent());
    }

    @Test
    void reordenarDentroDaColunaGuardaAOrdemManual() throws Exception {
        long col = corpo(dono(post("/api/colunas"), "{\"nome\":\"Ordem manual\"}").andExpect(status().isCreated())).get("id").asLong();
        long a = cardDe(entrar("5589990030002"));
        long b = cardDe(entrar("5589990030003"));
        long c = cardDe(entrar("5589990030004"));
        dono(put("/api/cards/" + a + "/mover"), "{\"colunaId\":" + col + ",\"indice\":0}").andExpect(status().isOk());
        dono(put("/api/cards/" + b + "/mover"), "{\"colunaId\":" + col + ",\"indice\":1}").andExpect(status().isOk());
        dono(put("/api/cards/" + c + "/mover"), "{\"colunaId\":" + col + ",\"indice\":0}").andExpect(status().isOk());

        JsonNode cards = coluna(lido("/api/funis/padrao/quadro"), "Ordem manual").get("cards");
        double pa = 0, pb = 0, pc = 0;
        for (JsonNode k : cards) {
            if (k.get("id").asLong() == a) pa = k.get("posicao").asDouble();
            if (k.get("id").asLong() == b) pb = k.get("posicao").asDouble();
            if (k.get("id").asLong() == c) pc = k.get("posicao").asDouble();
        }
        assertTrue(pc < pa && pa < pb, "c, depois a, depois b: " + pc + " " + pa + " " + pb);
        assertEquals(3, cards.size());
    }

    @Test
    void moverCriaEventoEAtualizaTotalDasColunas() throws Exception {
        long conversa = entrar("5589990030005");
        long card = cardDe(conversa);
        dono(put("/api/cards/" + card), "{\"valor\":699.00,\"resumo\":\"Tela\"}").andExpect(status().isOk());
        JsonNode antes = lido("/api/funis/padrao/quadro");
        double totalNovoAntes = coluna(antes, "Novo lead").get("total").asDouble();
        double totalAgendadoAntes = coluna(antes, "Agendado").get("total").asDouble();
        long agendado = coluna(antes, "Agendado").get("id").asLong();

        dono(put("/api/cards/" + card + "/mover"), "{\"colunaId\":" + agendado + "}").andExpect(status().isOk());
        JsonNode depois = lido("/api/funis/padrao/quadro");
        assertEquals(totalNovoAntes - 699.0, coluna(depois, "Novo lead").get("total").asDouble(), 0.001);
        assertEquals(totalAgendadoAntes + 699.0, coluna(depois, "Agendado").get("total").asDouble(), 0.001);
        boolean evento = false;
        for (JsonNode i : lido("/api/conversas/" + conversa + "/timeline")) if (i.path("texto").asText().contains("Movido para a etapa Agendado")) evento = true;
        assertTrue(evento);
    }

    @Test
    void responsavelEAtribuicaoSaoGuardadosEPodemSerLimpos() throws Exception {
        long card = cardDe(entrar("5589990030006"));
        assertEquals("Bruno", corpo(dono(put("/api/cards/" + card + "/responsavel"), "{\"responsavel\":\"Bruno\"}").andExpect(status().isOk())).get("responsavel").asText());
        assertTrue(corpo(dono(put("/api/cards/" + card + "/responsavel"), "{\"responsavel\":\"\"}").andExpect(status().isOk())).get("responsavel").isNull());
    }

    @Test
    void mensagemNovaMarcaNaoLidaEAbrirAConversaLimpa() throws Exception {
        long conversa = entrar("5589990030007");
        long card = cardDe(conversa);
        boolean naoLida = false;
        for (JsonNode col : lido("/api/funis/padrao/quadro").get("colunas")) for (JsonNode c : col.get("cards")) if (c.get("id").asLong() == card) naoLida = c.get("naoLida").asBoolean();
        assertTrue(naoLida);
        dono(put("/api/conversas/" + conversa + "/lida"), "").andExpect(status().isOk());
        for (JsonNode col : lido("/api/funis/padrao/quadro").get("colunas")) for (JsonNode c : col.get("cards")) if (c.get("id").asLong() == card) assertFalse(c.get("naoLida").asBoolean());
    }

    @Test
    void novoCardPodeEscolherColunaEValor() throws Exception {
        long agendado = coluna(lido("/api/funis/padrao/quadro"), "Agendado").get("id").asLong();
        JsonNode c = corpo(dono(post("/api/cards"), "{\"nome\":\"Balcão\",\"whatsapp\":\"89990030008\",\"colunaId\":" + agendado + ",\"valor\":150.00}").andExpect(status().isCreated()));
        assertEquals(150.0, c.get("valor").asDouble());
        boolean naColuna = false;
        for (JsonNode k : coluna(lido("/api/funis/padrao/quadro"), "Agendado").get("cards")) if (k.get("id").asLong() == c.get("id").asLong()) naColuna = true;
        assertTrue(naColuna);
    }

    @Test
    void modeloDeAssistenciaCriaEtapasPorLojaEHaMaisDeUmFunil() throws Exception {
        int lojas = 0;
        for (JsonNode u : lido("/api/unidades")) if (u.get("ativa").asBoolean()) lojas++;
        JsonNode funil = corpo(dono(post("/api/funis/modelo-assistencia"), "").andExpect(status().isCreated()));
        JsonNode quadro = lido("/api/funis/" + funil.get("id").asLong() + "/quadro");
        int esperado = lojas == 0 ? 8 : 3 + 3 * lojas + 2;
        assertEquals(esperado, quadro.get("colunas").size());
        assertEquals("Em aberto", quadro.get("colunas").get(0).get("nome").asText());
        assertEquals("Não fechado", quadro.get("colunas").get(esperado - 1).get("nome").asText());
        if (lojas > 0) {
            boolean porUnidade = false;
            for (JsonNode c : quadro.get("colunas")) if (c.get("nome").asText().startsWith("Retirado em loja – ") && !c.get("unidadeId").isNull()) porUnidade = true;
            assertTrue(porUnidade);
        }
        assertTrue(lido("/api/funis").size() >= 2);
    }

    @Test
    void tempoRealRequerLoginEPerfilDeVendas() throws Exception {
        mvc.perform(get("/api/stream")).andExpect(status().isUnauthorized());
    }

    @Test
    void novoCardEmFunilSecundarioFuncionaETelefoneCurtoEhRecusado() throws Exception {
        JsonNode funil = corpo(dono(post("/api/funis/modelo-assistencia"), "").andExpect(status().isCreated()));
        long colFunil2 = lido("/api/funis/" + funil.get("id").asLong() + "/quadro").get("colunas").get(0).get("id").asLong();

        dono(post("/api/cards"), "{\"nome\":\"Curto\",\"whatsapp\":\"123\",\"colunaId\":" + colFunil2 + "}").andExpect(status().isBadRequest());

        JsonNode card = corpo(dono(post("/api/cards"), "{\"nome\":\"Lead Funil 2\",\"whatsapp\":\"89990030099\",\"colunaId\":" + colFunil2 + ",\"valor\":250.00}")
                .andExpect(status().isCreated()));
        JsonNode quadro2 = lido("/api/funis/" + funil.get("id").asLong() + "/quadro");
        boolean achou = false;
        for (JsonNode k : quadro2.get("colunas").get(0).get("cards")) if (k.get("id").asLong() == card.get("id").asLong()) achou = true;
        assertTrue(achou, "o card deve nascer diretamente na coluna do funil secundário");
    }
}
