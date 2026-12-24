package br.com.marcoslab.lojasandrade;

import br.com.marcoslab.lojasandrade.crm.Coluna;
import br.com.marcoslab.lojasandrade.crm.CrmRepos.ColunaRepository;
import br.com.marcoslab.lojasandrade.crm.CrmRepos.FunilRepository;
import br.com.marcoslab.lojasandrade.crm.CrmRepos.MensagemRepository;
import br.com.marcoslab.lojasandrade.crm.CrmService;
import br.com.marcoslab.lojasandrade.crm.CrmService.Entrada;
import br.com.marcoslab.lojasandrade.crm.Funil;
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

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.httpBasic;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Conversas e funil Kanban (spec 002). O webhook da E4 ainda não existe: as mensagens entram pelo CrmService. */
@SpringBootTest
@AutoConfigureMockMvc
class CrmApiTest {

    @Autowired
    MockMvc mvc;
    @Autowired
    ObjectMapper json;
    @Autowired
    CrmService crm;
    @Autowired
    MensagemRepository mensagens;
    @Autowired
    FunilRepository funis;
    @Autowired
    ColunaRepository colunas;

    private ResultActions enviar(MockHttpServletRequestBuilder req, String corpo) throws Exception {
        return mvc.perform(req.with(httpBasic("loja", "senha-teste")).contentType(MediaType.APPLICATION_JSON).content(corpo));
    }

    private JsonNode lido(String url) throws Exception {
        return json.readTree(mvc.perform(get(url).with(httpBasic("loja", "senha-teste"))).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString());
    }

    private JsonNode corpo(ResultActions r) throws Exception {
        return json.readTree(r.andReturn().getResponse().getContentAsString());
    }

    private long entrar(String whatsapp, String wamid, String texto) {
        return crm.registrarEntrada(new Entrada(whatsapp, "Cliente " + whatsapp, wamid, Tipo.TEXTO, texto, null, null, null)).conversa().getId();
    }

    private JsonNode coluna(JsonNode quadro, String nome) {
        for (JsonNode c : quadro.get("colunas")) if (c.get("nome").asText().equals(nome)) return c;
        throw new AssertionError("coluna " + nome);
    }

    private JsonNode cardDaConversa(long conversaId) throws Exception {
        for (JsonNode col : lido("/api/funis/padrao/quadro").get("colunas")) {
            for (JsonNode c : col.get("cards")) if (c.get("conversaId").asLong() == conversaId) return c;
        }
        throw new AssertionError("card da conversa " + conversaId);
    }

    private boolean temEvento(long conversaId, String trecho) throws Exception {
        for (JsonNode i : lido("/api/conversas/" + conversaId + "/timeline")) {
            if (i.get("tipo").asText().equals("EVENTO") && i.get("texto").asText().contains(trecho)) return true;
        }
        return false;
    }

    @Test
    void primeiroContatoViraCardEmNovoLeadComEvento() throws Exception {
        long c = entrar("89911110001", "wamid-1-a", "Oi, tela quebrada");
        JsonNode card = cardDaConversa(c);
        assertEquals("Cliente 89911110001", card.get("nome").asText());
        assertTrue(coluna(lido("/api/funis/padrao/quadro"), "Novo lead").get("cards").toString().contains("\"conversaId\":" + c));
        assertTrue(temEvento(c, "Lead criado"));
        assertTrue(lido("/api/conversas/" + c).get("janelaAberta").asBoolean());
    }

    @Test
    void mensagemRepetidaNaoDuplicaEMesmoNumeroComOuSemPaisEhAMesmaConversa() throws Exception {
        long c1 = entrar("89911110002", "wamid-2-a", "Olá");
        for (int i = 0; i < 9; i++) assertEquals(c1, entrar("89911110002", "wamid-2-a", "Olá"));
        long c2 = entrar("+55 (89) 91111-0002", "wamid-2-b", "Tem película?");
        assertEquals(c1, c2);
        long clientes = lido("/api/conversas/" + c1 + "/timeline").findValuesAsText("tipo").stream().filter("TEXTO"::equals).count();
        assertEquals(2, clientes);
    }

    @Test
    void midiaECitacaoSaoGuardadas() throws Exception {
        long c = crm.registrarEntrada(new Entrada("89911110003", "Ana", "wamid-3-a", Tipo.AUDIO, null, "https://exemplo.test/a.ogg", "wamid-3-0", null))
                .conversa().getId();
        JsonNode item = null;
        for (JsonNode i : lido("/api/conversas/" + c + "/timeline")) if (i.get("tipo").asText().equals("AUDIO")) item = i;
        assertNotNull(item);
        assertEquals("https://exemplo.test/a.ogg", item.get("midiaUrl").asText());
        assertEquals("wamid-3-0", item.get("contextoWamid").asText());
    }

    @Test
    void moverCardRegistraEventoESomaOValorDaColuna() throws Exception {
        long c = entrar("89911110004", "wamid-4-a", "Quero orçamento");
        long card = cardDaConversa(c).get("id").asLong();
        enviar(put("/api/cards/" + card), "{\"valor\":150.00,\"resumo\":\"Tela do A54\"}").andExpect(status().isOk());

        JsonNode quadro = lido("/api/funis/padrao/quadro");
        long agendado = coluna(quadro, "Agendado").get("id").asLong();
        enviar(put("/api/cards/" + card + "/mover"), "{\"colunaId\":" + agendado + "}").andExpect(status().isOk());

        JsonNode depois = coluna(lido("/api/funis/padrao/quadro"), "Agendado");
        assertTrue(depois.get("quantidade").asInt() >= 1);
        assertTrue(depois.get("total").asDouble() >= 150.0);
        assertTrue(temEvento(c, "Movido para a etapa Agendado"));
        assertEquals("Tela do A54", cardDaConversa(c).get("resumo").asText());
    }

    @Test
    void naoMoveParaColunaDeOutroFunil() throws Exception {
        long c = entrar("89911110005", "wamid-5-a", "Oi");
        Funil outro = new Funil();
        outro.setNome("Outro funil");
        outro = funis.save(outro);
        Coluna col = new Coluna();
        col.setFunilId(outro.getId());
        col.setNome("Fora");
        col.setPosicao(1);
        col = colunas.save(col);
        enviar(put("/api/cards/" + cardDaConversa(c).get("id").asLong() + "/mover"), "{\"colunaId\":" + col.getId() + "}")
                .andExpect(status().isConflict());
    }

    @Test
    void cardManualCriaColunaECamposETagsSemDuplicar() throws Exception {
        JsonNode card = corpo(enviar(post("/api/cards"), "{\"nome\":\"João Balcão\",\"whatsapp\":\"89911110006\"}").andExpect(status().isCreated()));
        long id = card.get("id").asLong();
        assertEquals("João Balcão", card.get("nome").asText());

        enviar(post("/api/colunas"), "{\"nome\":\"Aguardando peça\"}").andExpect(status().isCreated());
        assertEquals("Aguardando peça", coluna(lido("/api/funis/padrao/quadro"), "Aguardando peça").get("nome").asText());

        enviar(put("/api/cards/" + id + "/campos"), "{\"Tipo de equipamento\":\"Celular\"}").andExpect(status().isOk());
        JsonNode regravado = corpo(enviar(put("/api/cards/" + id + "/campos"), "{\"Tipo de equipamento\":\"Notebook\"}").andExpect(status().isOk()));
        assertEquals("Notebook", regravado.get("campos").get("Tipo de equipamento").asText());
        JsonNode apagado = corpo(enviar(put("/api/cards/" + id + "/campos"), "{\"Tipo de equipamento\":\"\"}").andExpect(status().isOk()));
        assertFalse(apagado.get("campos").has("Tipo de equipamento"));

        long quente = 0;
        for (JsonNode t : lido("/api/tags")) if (t.get("nome").asText().equals("Lead Quente")) quente = t.get("id").asLong();
        enviar(post("/api/cards/" + id + "/tags/" + quente), "").andExpect(status().isOk());
        JsonNode comTag = corpo(enviar(post("/api/cards/" + id + "/tags/" + quente), "").andExpect(status().isOk()));
        assertEquals(1, comTag.get("tags").size());
        JsonNode semTag = corpo(enviar(delete("/api/cards/" + id + "/tags/" + quente), "").andExpect(status().isOk()));
        assertEquals(0, semTag.get("tags").size());
    }

    @Test
    void aceitarPausaAIaEResponderTambemERetomarLibera() throws Exception {
        long c = entrar("89911110007", "wamid-7-a", "Preciso de ajuda");
        enviar(put("/api/conversas/" + c + "/aceitar"), "").andExpect(status().isOk());
        assertTrue(lido("/api/conversas/" + c).get("iaPausada").asBoolean());
        assertTrue(cardDaConversa(c).get("tags").findValuesAsText("nome").contains("IA Pausada"));
        assertTrue(temEvento(c, "loja assumiu o atendimento"));

        enviar(put("/api/conversas/" + c + "/retomar-ia"), "").andExpect(status().isOk());
        assertFalse(lido("/api/conversas/" + c).get("iaPausada").asBoolean());
        assertFalse(cardDaConversa(c).get("tags").findValuesAsText("nome").contains("IA Pausada"));

        // responder como equipe não pausa: a IA segue junto
        enviar(post("/api/conversas/" + c + "/mensagens"), "{\"texto\":\"Já te ajudo!\"}").andExpect(status().isCreated());
        assertFalse(lido("/api/conversas/" + c).get("iaPausada").asBoolean());
        boolean achou = false;
        for (JsonNode i : lido("/api/conversas/" + c + "/timeline")) {
            if ("EQUIPE".equals(i.get("autor").asText()) && "Já te ajudo!".equals(i.get("texto").asText())) achou = true;
        }
        assertTrue(achou);
    }

    @Test
    void favoritarEArquivarEMensagemNovaDesarquiva() throws Exception {
        long c = entrar("89911110077", "wamid-77-a", "oi");
        enviar(put("/api/conversas/" + c + "/favorita"), "{\"valor\":true}")
                .andExpect(status().isNoContent());
        enviar(put("/api/conversas/" + c + "/arquivada"), "{\"valor\":true}")
                .andExpect(status().isNoContent());
        JsonNode card = cardDaConversa(c);
        assertTrue(card.get("favorita").asBoolean() && card.get("arquivada").asBoolean());
        assertFalse(card.get("naoLida").asBoolean(), "arquivar marca como lida");
        entrar("89911110077", "wamid-77-b", "voltei");
        card = cardDaConversa(c);
        assertFalse(card.get("arquivada").asBoolean(), "o cliente escreveu: volta para a caixa");
        assertTrue(card.get("favorita").asBoolean(), "continua favorita");
    }

    @Test
    void quadroSoParaDonoEAtendente() throws Exception {
        for (String papel : new String[]{"TECNICO", "ATENDENTE"}) {
            String login = "crm-" + papel.toLowerCase();
            enviar(post("/api/usuarios"), "{\"nome\":\"Fulano " + login + "\",\"login\":\"" + login + "\",\"papel\":\"" + papel
                    + "\",\"ativo\":true,\"senha\":\"senha-12345\"}").andExpect(status().isCreated());
            var quem = httpBasic(login, "senha-12345");
            mvc.perform(get("/api/funis/padrao/quadro").with(quem)).andExpect(papel.equals("TECNICO") ? status().isForbidden() : status().isOk());
        }
    }

    @Test
    void aprovarRascunhoDeOutraConversaEhRecusado() throws Exception {
        long c1 = entrar("89911110091", "wamid-91-a", "Oi 1");
        long c2 = entrar("89911110092", "wamid-92-a", "Oi 2");
        var rascunhoC2 = crm.criarRascunho(crm.obterConversa("89911110092", null, null), Tipo.TEXTO, "Rascunho da conversa 2", null);
        enviar(post("/api/conversas/" + c1 + "/rascunhos/" + rascunhoC2.getId() + "/aprovar"), "").andExpect(status().isNotFound());
        enviar(post("/api/conversas/" + c2 + "/rascunhos/" + rascunhoC2.getId() + "/aprovar"), "").andExpect(status().isOk());
        enviar(post("/api/conversas/" + c2 + "/rascunhos/" + rascunhoC2.getId() + "/aprovar"), "").andExpect(status().isConflict());
    }
}
