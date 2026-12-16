package br.com.marcoslab.lojasandrade;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import static org.hamcrest.Matchers.is;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.httpBasic;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class LojasAndradeApiTest {

    @Autowired
    MockMvc mvc;

    @Test
    void saudeLivreSemLogin() throws Exception {
        mvc.perform(get("/api/saude")).andExpect(status().isOk()).andExpect(jsonPath("$.status", is("UP")));
    }

    @Test
    void rotaDoPainelSemLoginRetorna401() throws Exception {
        mvc.perform(get("/api/loja")).andExpect(status().isUnauthorized());
    }

    @Test
    void lojaPublicaTrazDadosSemLogin() throws Exception {
        mvc.perform(get("/api/publico/loja")).andExpect(status().isOk())
                .andExpect(jsonPath("$.nome", is("Lojas Andrade")))
                .andExpect(jsonPath("$.whatsapp", is("5589981379610")));
    }

    @Test
    void donoEditaDiasDeAviso() throws Exception {
        mvc.perform(put("/api/loja").with(httpBasic("loja", "senha-teste")).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"nome\":\"Lojas Andrade\",\"diasAvisoGarantia\":30}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.diasAvisoGarantia", is(30)));
    }

    @Test
    void diasDeAvisoNegativosRetornam400() throws Exception {
        mvc.perform(put("/api/loja").with(httpBasic("loja", "senha-teste")).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"nome\":\"Lojas Andrade\",\"diasAvisoGarantia\":-1}"))
                .andExpect(status().isBadRequest());
    }
}
