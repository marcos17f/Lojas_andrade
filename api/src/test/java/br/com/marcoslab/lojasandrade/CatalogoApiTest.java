package br.com.marcoslab.lojasandrade;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.httpBasic;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class CatalogoApiTest {

    @Autowired
    MockMvc mvc;
    @Autowired
    ObjectMapper json;

    private long categoriaPelicula() throws Exception {
        String r = mvc.perform(get("/api/categorias").with(httpBasic("loja", "senha-teste"))).andReturn().getResponse().getContentAsString();
        for (JsonNode c : json.readTree(r)) {
            if (c.get("nome").asText().equals("Película")) return c.get("id").asLong();
        }
        throw new AssertionError();
    }

    private long novoProduto(String nome, boolean ativo, boolean publicado) throws Exception {
        String corpo = String.format("{\"nome\":\"%s\",\"categoriaId\":%d,\"preco\":19.90,\"ativo\":%b,\"publicado\":%b}",
                nome, categoriaPelicula(), ativo, publicado);
        String r = mvc.perform(post("/api/produtos").with(httpBasic("loja", "senha-teste")).contentType(MediaType.APPLICATION_JSON)
                .content(corpo)).andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        return json.readTree(r).get("id").asLong();
    }

    private String catalogo() throws Exception {
        return mvc.perform(get("/api/publico/catalogo")).andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
    }

    @Test
    void catalogoSoMostraPublicadosSemLogin() throws Exception {
        String visivel = "Visivel-" + UUID.randomUUID();
        String escondido = "Escondido-" + UUID.randomUUID();
        novoProduto(visivel, true, true);
        novoProduto(escondido, true, false);
        String c = catalogo();
        assertTrue(c.contains(visivel));
        assertFalse(c.contains(escondido));
    }

    @Test
    void produtoInativoSome() throws Exception {
        String nome = "Inativo-" + UUID.randomUUID();
        long id = novoProduto(nome, true, true);
        assertTrue(catalogo().contains(nome));
        mvc.perform(put("/api/produtos/" + id).with(httpBasic("loja", "senha-teste")).contentType(MediaType.APPLICATION_JSON)
                .content(String.format("{\"nome\":\"%s\",\"categoriaId\":%d,\"preco\":19.90,\"ativo\":false,\"publicado\":true}",
                        nome, categoriaPelicula()))).andExpect(status().isOk());
        assertFalse(catalogo().contains(nome));
    }

    @Test
    void precoNegativoRetorna400() throws Exception {
        mvc.perform(post("/api/produtos").with(httpBasic("loja", "senha-teste")).contentType(MediaType.APPLICATION_JSON)
                .content("{\"nome\":\"X\",\"categoriaId\":1,\"preco\":-1,\"ativo\":true,\"publicado\":true}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void criarProdutoSemLoginRetorna401() throws Exception {
        mvc.perform(post("/api/produtos").contentType(MediaType.APPLICATION_JSON)
                .content("{\"nome\":\"X\",\"categoriaId\":1,\"preco\":1,\"ativo\":true,\"publicado\":true}"))
                .andExpect(status().isUnauthorized());
    }
}
