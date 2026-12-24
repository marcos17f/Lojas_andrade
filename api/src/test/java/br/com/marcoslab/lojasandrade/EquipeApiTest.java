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
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.httpBasic;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class EquipeApiTest {

    @Autowired
    MockMvc mvc;
    @Autowired
    ObjectMapper json;

    private JsonNode novoUsuario(String login, String papel) throws Exception {
        String corpo = "{\"nome\":\"Fulano " + login + "\",\"login\":\"" + login + "\",\"papel\":\"" + papel + "\",\"ativo\":true,\"senha\":\"senha-12345\"}";
        String r = mvc.perform(post("/api/usuarios").with(httpBasic("loja", "senha-teste")).contentType(MediaType.APPLICATION_JSON)
                .content(corpo)).andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        return json.readTree(r);
    }

    @Test
    void tecnicoVeOrdensMasNaoDinheiroNemEquipeNemCampanhas() throws Exception {
        novoUsuario("tec1", "TECNICO");
        var tec = httpBasic("tec1", "senha-12345");
        mvc.perform(get("/api/ordens").with(tec)).andExpect(status().isOk());
        mvc.perform(get("/api/clientes").with(tec)).andExpect(status().isOk());
        mvc.perform(get("/api/financeiro/resumo").param("mes", "2026-12").with(tec)).andExpect(status().isForbidden());
        mvc.perform(get("/api/usuarios").with(tec)).andExpect(status().isForbidden());
        mvc.perform(get("/api/campanhas").with(tec)).andExpect(status().isForbidden());
        mvc.perform(get("/api/produtos").with(tec)).andExpect(status().isForbidden());
        String eu = mvc.perform(get("/api/me").with(tec)).andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        assertEquals("TECNICO", json.readTree(eu).get("papel").asText());
    }

    @Test
    void atendenteVendeEFazCampanhaMasNaoVeDinheiro() throws Exception {
        novoUsuario("atd1", "ATENDENTE");
        var atd = httpBasic("atd1", "senha-12345");
        mvc.perform(get("/api/produtos").with(atd)).andExpect(status().isOk());
        mvc.perform(get("/api/campanhas").with(atd)).andExpect(status().isOk());
        mvc.perform(get("/api/financeiro/resumo").param("mes", "2026-12").with(atd)).andExpect(status().isForbidden());
        mvc.perform(put("/api/loja").with(atd).contentType(MediaType.APPLICATION_JSON).content("{}")).andExpect(status().isForbidden());
    }

    @Test
    void cadaUmEditaOsPropriosDadosEONomeValeNaEquipeENoChat() throws Exception {
        var dono = httpBasic("loja", "senha-teste");
        String r = mvc.perform(put("/api/me").with(dono).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"nome\":\" Lucas Andrade \",\"email\":\"Lucas@Exemplo.com\",\"telefone\":\"(89) 99999-0000\",\"cargo\":\"Dono\"}"))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        JsonNode eu = json.readTree(r);
        assertEquals("Lucas Andrade", eu.get("nome").asText());
        assertEquals("lucas@exemplo.com", eu.get("email").asText());
        assertEquals("89999990000", eu.get("telefone").asText());
        assertEquals("DONO", eu.get("papel").asText(), "o papel não muda por aqui");
        assertEquals("Lucas Andrade", json.readTree(mvc.perform(get("/api/me").with(dono)).andReturn().getResponse().getContentAsString()).get("nome").asText());

        mvc.perform(put("/api/me").with(dono).contentType(MediaType.APPLICATION_JSON).content("{\"nome\":\"Lucas\",\"email\":\"nao-e-email\"}"))
                .andExpect(status().isBadRequest());
        mvc.perform(put("/api/me").with(dono).contentType(MediaType.APPLICATION_JSON).content("{\"nome\":\"  \"}")).andExpect(status().isBadRequest());

        // funcionário: o nome novo aparece na lista da equipe
        novoUsuario("perfil1", "ATENDENTE");
        mvc.perform(put("/api/me").with(httpBasic("perfil1", "senha-12345")).contentType(MediaType.APPLICATION_JSON).content("{\"nome\":\"Cinthia Silva\"}"))
                .andExpect(status().isOk());
        String lista = mvc.perform(get("/api/usuarios").with(dono)).andReturn().getResponse().getContentAsString();
        assertTrue(lista.contains("Cinthia Silva"), lista);
    }

    @Test
    void donoDefineEquipeEFuncaoSemMudarOAcesso() throws Exception {
        var dono = httpBasic("loja", "senha-teste");
        String r = mvc.perform(post("/api/usuarios").with(dono).contentType(MediaType.APPLICATION_JSON)
                .content("{\"nome\":\"Davi Bancada\",\"login\":\"davibanc\",\"papel\":\"TECNICO\",\"ativo\":true,\"senha\":\"senha-davi-123\",\"equipe\":\"Bancada\",\"cargo\":\"Técnico líder\"}"))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        org.junit.jupiter.api.Assertions.assertTrue(r.contains("\"equipe\":\"Bancada\"") && r.contains("Técnico líder"), r);
        String lista = mvc.perform(get("/api/usuarios").with(dono)).andReturn().getResponse().getContentAsString();
        org.junit.jupiter.api.Assertions.assertTrue(lista.contains("Técnico líder"), "função aparece na lista");
        mvc.perform(get("/api/usuarios").with(httpBasic("davibanc", "senha-davi-123"))).andExpect(status().isForbidden());
    }

    @Test
    void donoDoApplicationYmlContinuaComTudo() throws Exception {
        var dono = httpBasic("loja", "senha-teste");
        mvc.perform(get("/api/usuarios").with(dono)).andExpect(status().isOk());
        String eu = mvc.perform(get("/api/me").with(dono)).andReturn().getResponse().getContentAsString();
        assertEquals("DONO", json.readTree(eu).get("papel").asText());
    }

    @Test
    void loginRepetidoOuDoDonoDa409ESenhaCurtaDa400() throws Exception {
        novoUsuario("repetido", "TECNICO");
        String corpo = "{\"nome\":\"Outro\",\"login\":\"%s\",\"papel\":\"TECNICO\",\"ativo\":true,\"senha\":\"%s\"}";
        mvc.perform(post("/api/usuarios").with(httpBasic("loja", "senha-teste")).contentType(MediaType.APPLICATION_JSON)
                .content(corpo.formatted("repetido", "senha-12345"))).andExpect(status().isConflict());
        mvc.perform(post("/api/usuarios").with(httpBasic("loja", "senha-teste")).contentType(MediaType.APPLICATION_JSON)
                .content(corpo.formatted("loja", "senha-12345"))).andExpect(status().isConflict());
        mvc.perform(post("/api/usuarios").with(httpBasic("loja", "senha-teste")).contentType(MediaType.APPLICATION_JSON)
                .content(corpo.formatted("curta", "123"))).andExpect(status().isBadRequest());
        mvc.perform(post("/api/usuarios").with(httpBasic("loja", "senha-teste")).contentType(MediaType.APPLICATION_JSON)
                .content("{\"nome\":\"Sem Login\",\"papel\":\"TECNICO\",\"ativo\":true,\"senha\":\"senha-12345\"}")).andExpect(status().isBadRequest());
    }

    @Test
    void usuarioDesativadoNaoEntraMais() throws Exception {
        JsonNode u = novoUsuario("saiu", "TECNICO");
        mvc.perform(get("/api/ordens").with(httpBasic("saiu", "senha-12345"))).andExpect(status().isOk());
        String corpo = "{\"nome\":\"Fulano saiu\",\"login\":\"saiu\",\"papel\":\"TECNICO\",\"ativo\":false}";
        mvc.perform(put("/api/usuarios/" + u.get("id").asLong()).with(httpBasic("loja", "senha-teste"))
                .contentType(MediaType.APPLICATION_JSON).content(corpo)).andExpect(status().isOk());
        mvc.perform(get("/api/ordens").with(httpBasic("saiu", "senha-12345"))).andExpect(status().isUnauthorized());
    }

    @Test
    void campanhaConsideraSoClienteComWhatsappEConsentimento() throws Exception {
        var dono = httpBasic("loja", "senha-teste");
        int antes = json.readTree(mvc.perform(get("/api/campanhas/publico").with(dono)).andReturn().getResponse().getContentAsString()).size();
        long aceitou = json.readTree(mvc.perform(post("/api/clientes").with(dono).contentType(MediaType.APPLICATION_JSON)
                .content("{\"nome\":\"Aceitou\",\"whatsapp\":\"89988887777\",\"consentimento\":true}")).andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString()).get("id").asLong();
        long recusou = json.readTree(mvc.perform(post("/api/clientes").with(dono).contentType(MediaType.APPLICATION_JSON)
                .content("{\"nome\":\"Recusou\",\"whatsapp\":\"89988886666\",\"consentimento\":false}")).andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString()).get("id").asLong();
        mvc.perform(post("/api/clientes").with(dono).contentType(MediaType.APPLICATION_JSON)
                .content("{\"nome\":\"SemZap\",\"consentimento\":true}")).andExpect(status().isCreated());
        int depois = json.readTree(mvc.perform(get("/api/campanhas/publico").with(dono)).andReturn().getResponse().getContentAsString()).size();
        assertEquals(antes + 1, depois);

        String r = mvc.perform(post("/api/campanhas").with(dono).contentType(MediaType.APPLICATION_JSON)
                .content("{\"titulo\":\"Promo\",\"texto\":\"Película em dobro\",\"clienteIds\":[" + aceitou + "]}")).andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        assertEquals(1, json.readTree(r).get("destinatarios").asInt());
        assertEquals(1, json.readTree(r).get("pendentes").asInt());
        assertTrue(json.readTree(mvc.perform(get("/api/campanhas").with(dono)).andReturn().getResponse().getContentAsString()).size() >= 1);
        mvc.perform(post("/api/campanhas").with(dono).contentType(MediaType.APPLICATION_JSON)
                .content("{\"titulo\":\"Promo\",\"texto\":\"x\",\"clienteIds\":[" + recusou + "]}")).andExpect(status().isConflict());
        mvc.perform(post("/api/campanhas").with(dono).contentType(MediaType.APPLICATION_JSON)
                .content("{\"titulo\":\"\",\"texto\":\"x\",\"clienteIds\":[" + aceitou + "]}")).andExpect(status().isBadRequest());
    }
}
