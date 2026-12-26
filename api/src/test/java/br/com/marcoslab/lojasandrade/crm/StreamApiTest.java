package br.com.marcoslab.lojasandrade.crm;

import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.asyncDispatch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.request;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Tempo real: a conexão entrega os avisos e, ao fechar, a segunda passagem interna não vira 401 (era o erro repetido no log). */
@SpringBootTest
@AutoConfigureMockMvc
class StreamApiTest {

    @Autowired
    MockMvc mvc;
    @Autowired
    StreamService stream;

    @Test
    void conexaoEntregaAvisoEFechaSemErroDeSeguranca() throws Exception {
        // como o painel: login por cookie de sessão (o HTTP Basic reautentica a cada passagem e esconderia o problema)
        String setCookie = mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON).content("{\"usuario\":\"loja\",\"senha\":\"senha-teste\"}"))
                .andExpect(status().isOk()).andReturn().getResponse().getHeader("Set-Cookie");
        String par = setCookie.split(";")[0];
        Cookie sessao = new Cookie(par.substring(0, par.indexOf('=')), par.substring(par.indexOf('=') + 1));
        MvcResult r = mvc.perform(get("/api/stream").cookie(sessao)).andExpect(request().asyncStarted()).andReturn();
        stream.aoMudar(new QuadroMudou());
        assertThat(r.getResponse().getContentAsString()).contains("event:pronto").contains("event:quadro");

        stream.encerrarTodos();
        mvc.perform(asyncDispatch(r)).andExpect(status().isOk());

        // sem login continua barrado: só a passagem interna de uma requisição já autorizada foi liberada
        mvc.perform(get("/api/stream")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/clientes")).andExpect(status().isUnauthorized());
    }
}
