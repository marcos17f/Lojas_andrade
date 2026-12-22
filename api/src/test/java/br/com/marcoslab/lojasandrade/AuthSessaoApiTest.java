package br.com.marcoslab.lojasandrade;

import br.com.marcoslab.lojasandrade.config.SessaoService;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.httpBasic;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Login por cookie HttpOnly (SameSite=Lax), logout revogando sessão e validação de URLs de mídia/produto/unidade. */
@SpringBootTest
@AutoConfigureMockMvc
class AuthSessaoApiTest {

    @Autowired
    MockMvc mvc;
    @Autowired
    ObjectMapper json;

    private Cookie extrairCookie(String setCookie) {
        assertNotNull(setCookie, "Set-Cookie ausente");
        assertTrue(setCookie.contains("HttpOnly"), setCookie);
        assertTrue(setCookie.contains("SameSite=Lax"), setCookie);
        String par = setCookie.split(";")[0];
        int i = par.indexOf('=');
        assertEquals(SessaoService.COOKIE, par.substring(0, i));
        return new Cookie(SessaoService.COOKIE, par.substring(i + 1));
    }

    @Test
    void loginGeraCookieHttpOnlyAutenticaSemBasicELogoutRevoga() throws Exception {
        // senha errada -> 401
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content("{\"usuario\":\"loja\",\"senha\":\"errada\"}")).andExpect(status().isUnauthorized());

        // login correto -> 200 + Set-Cookie HttpOnly SameSite=Lax (+ Secure sob HTTPS)
        var res = mvc.perform(post("/api/auth/login").header("X-Forwarded-Proto", "https")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"usuario\":\"loja\",\"senha\":\"senha-teste\"}"))
                .andExpect(status().isOk()).andReturn().getResponse();
        String setCookie = res.getHeader(HttpHeaders.SET_COOKIE);
        assertTrue(setCookie != null && setCookie.contains("Secure"), "HTTPS deve marcar Secure: " + setCookie);
        Cookie cookie = extrairCookie(setCookie);

        // acessa rota protegida só com o cookie (sem Authorization Basic)
        String eu = mvc.perform(get("/api/me").cookie(cookie)).andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        assertEquals("DONO", json.readTree(eu).get("papel").asText());

        // logout revoga o token no banco
        mvc.perform(post("/api/auth/logout").cookie(cookie)).andExpect(status().isNoContent());
        mvc.perform(get("/api/me").cookie(cookie)).andExpect(status().isUnauthorized());
    }

    @Test
    void desativarUsuarioRevogaSessaoPorCookieNaHora() throws Exception {
        var dono = httpBasic("loja", "senha-teste");
        String criado = mvc.perform(post("/api/usuarios").with(dono).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"nome\":\"Cookie User\",\"login\":\"cookie-user\",\"papel\":\"ATENDENTE\",\"ativo\":true,\"senha\":\"senha-12345\"}"))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        long id = json.readTree(criado).get("id").asLong();

        String setCookie = mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"usuario\":\"cookie-user\",\"senha\":\"senha-12345\"}"))
                .andExpect(status().isOk()).andReturn().getResponse().getHeader(HttpHeaders.SET_COOKIE);
        Cookie cookie = extrairCookie(setCookie);

        mvc.perform(get("/api/me").cookie(cookie)).andExpect(status().isOk());

        // desativa o usuário -> cookie para de funcionar imediatamente
        mvc.perform(put("/api/usuarios/" + id).with(dono).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"nome\":\"Cookie User\",\"login\":\"cookie-user\",\"papel\":\"ATENDENTE\",\"ativo\":false}"))
                .andExpect(status().isOk());
        mvc.perform(get("/api/me").cookie(cookie)).andExpect(status().isUnauthorized());
    }

    @Test
    void trocarASenhaDerrubaAsSessoesAbertas() throws Exception {
        var dono = httpBasic("loja", "senha-teste");
        String criado = mvc.perform(post("/api/usuarios").with(dono).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"nome\":\"Troca Senha\",\"login\":\"troca-senha\",\"papel\":\"ATENDENTE\",\"ativo\":true,\"senha\":\"senha-12345\"}"))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        long id = json.readTree(criado).get("id").asLong();
        Cookie cookie = extrairCookie(mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"usuario\":\"troca-senha\",\"senha\":\"senha-12345\"}"))
                .andExpect(status().isOk()).andReturn().getResponse().getHeader(HttpHeaders.SET_COOKIE));
        mvc.perform(get("/api/me").cookie(cookie)).andExpect(status().isOk());

        // só mudar o nome não derruba ninguém
        mvc.perform(put("/api/usuarios/" + id).with(dono).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"nome\":\"Troca Senha 2\",\"login\":\"troca-senha\",\"papel\":\"ATENDENTE\",\"ativo\":true}"))
                .andExpect(status().isOk());
        mvc.perform(get("/api/me").cookie(cookie)).andExpect(status().isOk());

        mvc.perform(put("/api/usuarios/" + id).with(dono).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"nome\":\"Troca Senha 2\",\"login\":\"troca-senha\",\"papel\":\"ATENDENTE\",\"ativo\":true,\"senha\":\"outra-senha-123\"}"))
                .andExpect(status().isOk());
        mvc.perform(get("/api/me").cookie(cookie)).andExpect(status().isUnauthorized());
    }

    @Test
    void urlsPerigosasSaoRecusadasEmMidiaProdutoEUnidade() throws Exception {
        var dono = httpBasic("loja", "senha-teste");
        mvc.perform(post("/api/midias").with(dono).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"finalidade\":\"FACHADA\",\"url\":\"javascript:alert(1)\"}"))
                .andExpect(status().isBadRequest());
        mvc.perform(post("/api/unidades").with(dono).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"nome\":\"Loja Bad Url\",\"endereco\":\"Rua X\",\"mapaUrl\":\"javascript:alert(1)\",\"ativa\":true}"))
                .andExpect(status().isBadRequest());

        JsonNode cats = json.readTree(mvc.perform(get("/api/categorias").with(dono)).andReturn().getResponse().getContentAsString());
        long catId = cats.get(0).get("id").asLong();
        mvc.perform(post("/api/produtos").with(dono).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"nome\":\"Prod Bad Foto\",\"categoriaId\":" + catId + ",\"preco\":10.00,\"fotoUrl\":\"javascript:alert(1)\",\"ativo\":true,\"publicado\":true}"))
                .andExpect(status().isBadRequest());
        mvc.perform(post("/api/produtos").with(dono).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"nome\":\"Prod Foto Local\",\"categoriaId\":" + catId + ",\"preco\":10.00,\"fotoUrl\":\"/media/fotos/cabos.jpg\",\"ativo\":true,\"publicado\":true}"))
                .andExpect(status().isCreated());
    }
}
