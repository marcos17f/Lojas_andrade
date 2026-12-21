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

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.httpBasic;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Unidades, vagas, agendamento com rascunho de OS, preços, base técnica e mídias (spec 001). */
@SpringBootTest
@AutoConfigureMockMvc
class AgendaApiTest {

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

    private JsonNode lido(String url, String... params) throws Exception {
        var req = get(url).with(httpBasic("loja", "senha-teste"));
        for (int i = 0; i < params.length; i += 2) req.param(params[i], params[i + 1]);
        return json.readTree(mvc.perform(req).andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
    }

    /** Unidade que atende todos os dias das 9h às 12h, 1 vaga por hora (09:00, 10:00 e 11:00). */
    private long unidadeComVagas() throws Exception {
        long id = criado("/api/unidades", "{\"nome\":\"Loja Centro\",\"endereco\":\"Rua A, 10\",\"ativa\":true}").get("id").asLong();
        for (int dia = 1; dia <= 7; dia++) {
            criado("/api/unidades/" + id + "/regras", "{\"diaSemana\":" + dia + ",\"inicio\":\"09:00\",\"fim\":\"12:00\",\"duracaoMin\":60,\"vagas\":1}");
        }
        return id;
    }

    private List<LocalDateTime> vagas(long unidade, int quantidade) throws Exception {
        List<LocalDateTime> r = new ArrayList<>();
        for (JsonNode n : lido("/api/vagas", "unidadeId", String.valueOf(unidade), "quantidade", String.valueOf(quantidade))) {
            r.add(LocalDateTime.parse(n.asText()));
        }
        return r;
    }

    private String agendar(long unidade, String whatsapp, LocalDateTime inicio) {
        return "{\"unidadeId\":" + unidade + ",\"nome\":\"Maria\",\"whatsapp\":\"" + whatsapp + "\",\"marca\":\"Samsung\","
                + "\"modelo\":\"A54\",\"defeito\":\"Tela quebrada\",\"inicio\":\"" + inicio + "\"}";
    }

    @Test
    void vagasSaoFuturasNaGradeDaRegraEEmOrdem() throws Exception {
        long u = unidadeComVagas();
        List<LocalDateTime> v = vagas(u, 4);
        assertEquals(4, v.size());
        LocalDateTime agora = LocalDateTime.now();
        for (int i = 0; i < v.size(); i++) {
            assertTrue(v.get(i).isAfter(agora), "vaga no passado: " + v.get(i));
            assertTrue(List.of(9, 10, 11).contains(v.get(i).getHour()) && v.get(i).getMinute() == 0);
            if (i > 0) assertTrue(v.get(i).isAfter(v.get(i - 1)));
        }
    }

    @Test
    void unidadeSemRegraNaoOfereceVaga() throws Exception {
        long u = criado("/api/unidades", "{\"nome\":\"Sem horário\",\"endereco\":\"Rua B, 2\",\"ativa\":true}").get("id").asLong();
        assertTrue(vagas(u, 2).isEmpty());
    }

    @Test
    void agendarReservaAVagaEAbreRascunhoDeOs() throws Exception {
        long u = unidadeComVagas();
        LocalDateTime h = vagas(u, 1).get(0);
        JsonNode a = json.readTree(enviar(post("/api/agendamentos"), agendar(u, "(89) 98888-1111", h))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString());
        assertEquals("AGENDADO", a.get("estado").asText());
        assertTrue(a.get("numeroOs").asText().startsWith("OS-"));

        JsonNode os = null;
        for (JsonNode o : lido("/api/ordens")) if (o.get("id").asLong() == a.get("ordemId").asLong()) os = o;
        assertTrue(os != null && os.get("rascunho").asBoolean());
        assertFalse(vagas(u, 10).contains(h), "a vaga reservada continua livre");

        // mesmo horário de novo: recusa e diz as próximas vagas
        String erro = enviar(post("/api/agendamentos"), agendar(u, "89977770000", h)).andExpect(status().isConflict())
                .andReturn().getResponse().getContentAsString();
        assertTrue(erro.contains("Próximas vagas"), erro);
    }

    @Test
    void horarioForaDaGradeOuNoPassadoEhRecusado() throws Exception {
        long u = unidadeComVagas();
        LocalDateTime h = vagas(u, 1).get(0);
        enviar(post("/api/agendamentos"), agendar(u, "89966660000", h.plusMinutes(30))).andExpect(status().isConflict());
        enviar(post("/api/agendamentos"), agendar(u, "89966660000", h.minusDays(10))).andExpect(status().isConflict());
        enviar(post("/api/agendamentos"), agendar(u, "89966660000", h.withHour(20))).andExpect(status().isConflict());
    }

    @Test
    void mesmoTelefoneComOuSemCodigoDoPaisReaproveitaOCliente() throws Exception {
        long u = unidadeComVagas();
        List<LocalDateTime> v = vagas(u, 2);
        JsonNode a1 = json.readTree(enviar(post("/api/agendamentos"), agendar(u, "89955550000", v.get(0)))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString());
        JsonNode a2 = json.readTree(enviar(post("/api/agendamentos"), agendar(u, "+55 (89) 95555-0000", v.get(1)))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString());
        assertEquals(a1.get("clienteId").asLong(), a2.get("clienteId").asLong());
        assertEquals(a1.get("aparelhoId").asLong(), a2.get("aparelhoId").asLong());
    }

    @Test
    void cancelarLiberaAVagaERemarcarTrocaDeHorario() throws Exception {
        long u = unidadeComVagas();
        List<LocalDateTime> v = vagas(u, 3);
        long id = json.readTree(enviar(post("/api/agendamentos"), agendar(u, "89944440000", v.get(0)))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString()).get("id").asLong();

        enviar(put("/api/agendamentos/" + id + "/remarcar"), "{\"inicio\":\"" + v.get(2) + "\"}").andExpect(status().isOk());
        assertTrue(vagas(u, 10).contains(v.get(0)), "vaga antiga deveria ter voltado");
        assertFalse(vagas(u, 10).contains(v.get(2)));

        enviar(put("/api/agendamentos/" + id + "/cancelar"), "").andExpect(status().isOk());
        assertTrue(vagas(u, 10).contains(v.get(2)));
        enviar(put("/api/agendamentos/" + id + "/cancelar"), "").andExpect(status().isConflict());
    }

    @Test
    void diaBloqueadoNaoTemVaga() throws Exception {
        long u = unidadeComVagas();
        var dia = vagas(u, 1).get(0).toLocalDate();
        criado("/api/unidades/" + u + "/bloqueios", "{\"data\":\"" + dia + "\",\"motivo\":\"Feriado\"}");
        assertTrue(vagas(u, 10).stream().noneMatch(h -> h.toLocalDate().equals(dia)));
    }

    @Test
    void precoSoSaiDaTabelaESemLinhaNaoEstima() throws Exception {
        JsonNode sem = lido("/api/precos/consulta", "servico", "Troca de tela", "modelo", "Modelo Inexistente");
        assertFalse(sem.get("encontrado").asBoolean());
        assertTrue(sem.get("preco").isNull());

        long u = criado("/api/unidades", "{\"nome\":\"Loja Preço\",\"endereco\":\"Rua C, 3\",\"ativa\":true}").get("id").asLong();
        criado("/api/precos", "{\"servico\":\"Troca de tela\",\"modelo\":\"Modelo X1\",\"valorMin\":200.00,\"valorMax\":300.00,\"observacao\":\"confirmado na bancada\"}");
        criado("/api/precos", "{\"servico\":\"Troca de tela\",\"modelo\":\"Modelo X1\",\"unidadeId\":" + u + ",\"valorMin\":180.00,\"valorMax\":180.00}");

        JsonNode geral = lido("/api/precos/consulta", "servico", "troca de TELA", "modelo", "modelo x1");
        assertEquals(200.0, geral.get("preco").get("valorMin").asDouble());
        JsonNode daUnidade = lido("/api/precos/consulta", "servico", "Troca de tela", "modelo", "Modelo X1", "unidadeId", String.valueOf(u));
        assertEquals(180.0, daUnidade.get("preco").get("valorMin").asDouble());

        enviar(post("/api/precos"), "{\"servico\":\"Bateria\",\"modelo\":\"Y\",\"valorMin\":100.00,\"valorMax\":50.00}").andExpect(status().isBadRequest());
    }

    @Test
    void artigosSaoBuscadosPorTextoEMidiasPorFinalidadeEUnidade() throws Exception {
        criado("/api/artigos", "{\"tipoAparelho\":\"Celular\",\"defeito\":\"Tela com líquido\",\"titulo\":\"Líquido na tela\","
                + "\"texto\":\"Normalmente exige troca completa; avaliação rápida evita piorar.\"}");
        assertEquals(1, lido("/api/artigos", "q", "líquido").size());
        assertEquals(0, lido("/api/artigos", "q", "zzzz-nada").size());

        long u1 = criado("/api/unidades", "{\"nome\":\"Loja M1\",\"endereco\":\"Rua D, 4\",\"ativa\":true}").get("id").asLong();
        long u2 = criado("/api/unidades", "{\"nome\":\"Loja M2\",\"endereco\":\"Rua E, 5\",\"ativa\":true}").get("id").asLong();
        criado("/api/midias", "{\"unidadeId\":" + u1 + ",\"finalidade\":\"FACHADA\",\"url\":\"https://exemplo.test/f1.jpg\"}");
        criado("/api/midias", "{\"unidadeId\":" + u2 + ",\"finalidade\":\"FACHADA\",\"url\":\"https://exemplo.test/f2.jpg\"}");
        criado("/api/midias", "{\"finalidade\":\"PROVA_SOCIAL\",\"url\":\"https://exemplo.test/aval.jpg\"}");
        JsonNode fachadas = lido("/api/midias", "finalidade", "FACHADA", "unidadeId", String.valueOf(u1));
        assertEquals(1, fachadas.size());
        assertEquals("https://exemplo.test/f1.jpg", fachadas.get(0).get("url").asText());
    }

    @Test
    void soODonoEscreveAConfiguracaoMasAtendenteAgenda() throws Exception {
        String corpo = "{\"nome\":\"Fulano atd-agenda\",\"login\":\"atd-agenda\",\"papel\":\"ATENDENTE\",\"ativo\":true,\"senha\":\"senha-12345\"}";
        enviar(post("/api/usuarios"), corpo).andExpect(status().isCreated());
        var atd = httpBasic("atd-agenda", "senha-12345");
        String json1 = "{\"nome\":\"X\",\"endereco\":\"Y\",\"ativa\":true}";
        mvc.perform(post("/api/unidades").with(atd).contentType(MediaType.APPLICATION_JSON).content(json1)).andExpect(status().isForbidden());
        mvc.perform(post("/api/precos").with(atd).contentType(MediaType.APPLICATION_JSON).content("{}")).andExpect(status().isForbidden());
        mvc.perform(delete("/api/midias/1").with(atd)).andExpect(status().isForbidden());
        mvc.perform(get("/api/unidades").with(atd)).andExpect(status().isOk());

        long u = unidadeComVagas();
        mvc.perform(post("/api/agendamentos").with(atd).contentType(MediaType.APPLICATION_JSON)
                .content(agendar(u, "89933330000", vagas(u, 1).get(0)))).andExpect(status().isCreated());
    }
}
