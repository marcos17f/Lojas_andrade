package br.com.marcoslab.lojasandrade.campanha;

import br.com.marcoslab.lojasandrade.cliente.ClienteController.ClienteRepository;
import br.com.marcoslab.lojasandrade.crm.CrmService;
import br.com.marcoslab.lojasandrade.crm.Mensagem;
import br.com.marcoslab.lojasandrade.followup.FollowupJob;
import br.com.marcoslab.lojasandrade.followup.FollowupRepos.JobRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import java.time.LocalDateTime;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.httpBasic;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class DisparoTest {

    @Autowired
    MockMvc mvc;
    @Autowired
    ObjectMapper json;
    @Autowired
    JobRepository jobs;
    @Autowired
    ClienteRepository clientes;
    @Autowired
    CrmService crm;

    private long cliente(String nome, String zap) throws Exception {
        return json.readTree(mvc.perform(post("/api/clientes").with(httpBasic("loja", "senha-teste")).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"nome\":\"" + nome + "\",\"whatsapp\":\"" + zap + "\",\"consentimento\":true}"))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString()).get("id").asLong();
    }

    @Test
    void horarioPermitidoESegundaASabadoDas8As18() {
        // 2026-12-20 é domingo
        assertEquals(LocalDateTime.of(2026, 12, 21, 8, 0), CampanhaController.proximoHorario(LocalDateTime.of(2026, 12, 20, 10, 0)));
        assertEquals(LocalDateTime.of(2026, 12, 22, 8, 0), CampanhaController.proximoHorario(LocalDateTime.of(2026, 12, 21, 18, 0)));
        assertEquals(LocalDateTime.of(2026, 12, 22, 8, 0), CampanhaController.proximoHorario(LocalDateTime.of(2026, 12, 22, 6, 30)));
        assertEquals(LocalDateTime.of(2026, 12, 26, 17, 59), CampanhaController.proximoHorario(LocalDateTime.of(2026, 12, 26, 17, 59)));
        assertEquals(LocalDateTime.of(2026, 12, 28, 8, 0), CampanhaController.proximoHorario(LocalDateTime.of(2026, 12, 26, 18, 30)));
    }

    @Test
    void textoTrocaNomeEPoeRodapeDeSaida() {
        assertEquals("Oi Maria, chegou capinha!" + CampanhaController.RODAPE, CampanhaController.texto("Oi {nome}, chegou capinha!", "Maria Souza"));
        assertEquals("Oi, chegou capinha!" + CampanhaController.RODAPE, CampanhaController.texto("Oi {nome}, chegou capinha!", null));
    }

    @Test
    void criaUmEnvioPorDestinatarioComRitmoEDentroDoHorario() throws Exception {
        long a = cliente("Disparo Um", "89981110001");
        long b = cliente("Disparo Dois", "89981110002");
        long id = json.readTree(mvc.perform(post("/api/campanhas").with(httpBasic("loja", "senha-teste")).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"titulo\":\"Natal\",\"texto\":\"Oi {nome}!\",\"clienteIds\":[" + a + "," + b + "]}"))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString()).get("id").asLong();
        List<FollowupJob> js = jobs.findByCampanhaId(id);
        assertEquals(2, js.size());
        js.forEach(j -> assertEquals(j.getExecutarEm(), CampanhaController.proximoHorario(j.getExecutarEm())));
        long seg = java.time.Duration.between(js.get(0).getExecutarEm(), js.get(1).getExecutarEm()).toSeconds();
        assertTrue(seg >= 90, "intervalo de pelo menos 90 s, veio " + seg);
    }

    @Test
    void centralListaOEnvioComOContatoEPermiteCancelar() throws Exception {
        long a = cliente("Na Central", "89981110004");
        long id = json.readTree(mvc.perform(post("/api/campanhas").with(httpBasic("loja", "senha-teste")).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"titulo\":\"Central\",\"texto\":\"Oi\",\"clienteIds\":[" + a + "]}"))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString()).get("id").asLong();
        long job = jobs.findByCampanhaId(id).get(0).getId();
        var fila = json.readTree(mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get("/api/agente/fila")
                .with(httpBasic("loja", "senha-teste"))).andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
        boolean achou = false;
        for (var e : fila) if (e.get("id").asLong() == job) achou = "Na Central".equals(e.get("contato").asText()) && "DISPARO".equals(e.get("tipo").asText());
        assertTrue(achou);
        mvc.perform(post("/api/agente/fila/" + job + "/cancelar").with(httpBasic("loja", "senha-teste"))).andExpect(status().isOk());
        assertEquals(FollowupJob.Status.CANCELADO, jobs.findById(job).orElseThrow().getStatus());
        mvc.perform(post("/api/agente/fila/" + job + "/cancelar").with(httpBasic("loja", "senha-teste"))).andExpect(status().isConflict());
    }

    @Test
    void responderSairTiraOConsentimentoECancelaOsPendentes() throws Exception {
        long a = cliente("Quer Sair", "89981110003");
        mvc.perform(post("/api/campanhas").with(httpBasic("loja", "senha-teste")).contentType(MediaType.APPLICATION_JSON)
                .content("{\"titulo\":\"Promo\",\"texto\":\"Oi\",\"clienteIds\":[" + a + "]}")).andExpect(status().isCreated());
        crm.registrarEntrada(new CrmService.Entrada("89981110003", "Quer Sair", "wamid-sair-1", Mensagem.Tipo.TEXTO, "Sair", null, null, null));
        assertFalse(clientes.findById(a).orElseThrow().isConsentimento());
        assertEquals(0, jobs.findByClienteIdAndTipoAndStatus(a, "DISPARO", "PENDENTE").size());
    }
}
