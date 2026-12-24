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
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class TarefaApiTest {

    @Autowired
    MockMvc mvc;
    @Autowired
    ObjectMapper json;

    private JsonNode lista(boolean concluidas) throws Exception {
        return json.readTree(mvc.perform(get("/api/tarefas?concluidas=" + concluidas).with(httpBasic("loja", "senha-teste")))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
    }

    private boolean tem(JsonNode l, long id) {
        for (JsonNode t : l) if (t.get("id").asLong() == id) return true;
        return false;
    }

    @Test
    void criaEditaConcluiReabreEExclui() throws Exception {
        var dono = httpBasic("loja", "senha-teste");
        long id = json.readTree(mvc.perform(post("/api/tarefas").with(dono).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"titulo\":\"Ligar para o fornecedor\",\"tipo\":\"Ligar\",\"prioridade\":\"Alta\",\"prazo\":\"2026-12-23\"}"))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString()).get("id").asLong();
        assertTrue(tem(lista(false), id));

        JsonNode e = json.readTree(mvc.perform(put("/api/tarefas/" + id).with(dono).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"titulo\":\"Ligar para o fornecedor de telas\",\"tipo\":\"Ligar\",\"prioridade\":\"Urgente\",\"responsavel\":\"Lucas\"}"))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
        assertEquals("Urgente", e.get("prioridade").asText());
        assertEquals("Lucas", e.get("responsavel").asText());

        mvc.perform(post("/api/tarefas/" + id + "/concluir").with(dono)).andExpect(status().isOk());
        assertFalse(tem(lista(false), id));
        assertTrue(tem(lista(true), id));

        mvc.perform(post("/api/tarefas/" + id + "/concluir?feita=false").with(dono)).andExpect(status().isOk());
        assertTrue(tem(lista(false), id));

        mvc.perform(delete("/api/tarefas/" + id).with(dono)).andExpect(status().isNoContent());
        assertFalse(tem(lista(false), id));
    }

    @Test
    void recusaTituloVazioEPrioridadeInvalida() throws Exception {
        var dono = httpBasic("loja", "senha-teste");
        mvc.perform(post("/api/tarefas").with(dono).contentType(MediaType.APPLICATION_JSON).content("{\"titulo\":\" \"}"))
                .andExpect(status().isBadRequest());
        mvc.perform(post("/api/tarefas").with(dono).contentType(MediaType.APPLICATION_JSON).content("{\"titulo\":\"x\",\"prioridade\":\"Máxima\"}"))
                .andExpect(status().isBadRequest());
        mvc.perform(post("/api/tarefas").with(dono).contentType(MediaType.APPLICATION_JSON).content("{\"titulo\":\"x\",\"clienteId\":999999}"))
                .andExpect(status().isNotFound());
    }
}
