package br.com.marcoslab.lojasandrade.whatsapp;

import br.com.marcoslab.lojasandrade.crm.CrmRepos.ConversaRepository;
import br.com.marcoslab.lojasandrade.whatsapp.MensagensPendentes.PendenteRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.web.servlet.MockMvc;

import java.time.LocalDateTime;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.reset;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.httpBasic;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Proteções 1 e 2: a mensagem que dá erro ao gravar fica guardada e entra depois; a autoverificação avisa enquanto ela está presa. */
@SpringBootTest
@AutoConfigureMockMvc
class MensagensPendentesTest {

    @Autowired
    MockMvc mvc;
    @MockitoSpyBean
    WebhookService webhook;
    @Autowired
    MensagensPendentes pendentes;
    @Autowired
    PendenteRepository repo;
    @Autowired
    ConversaRepository conversas;
    @Autowired
    Vigia vigia;

    @Test
    void erroAoGravarGuardaAMensagemQueEntraNaProximaTentativaEAVigiaAvisaEnquantoEstaPresa() throws Exception {
        String corpo = "{\"event\":\"messages.upsert\",\"data\":{\"key\":{\"remoteJid\":\"5511900000077@s.whatsapp.net\",\"fromMe\":false,\"id\":\"PEND1\"},"
                + "\"pushName\":\"Bia\",\"messageType\":\"conversation\",\"message\":{\"conversation\":\"tela quebrada\"}}}";
        doThrow(new IllegalStateException("banco fora do ar")).when(webhook).processarEvolution(any());

        mvc.perform(post("/api/whatsapp/evolution").param("token", "token-evolution").contentType(MediaType.APPLICATION_JSON).content(corpo))
                .andExpect(status().isOk()); // a Evolution não precisa reenviar: a mensagem já está guardada
        assertThat(conversas.findFirstByWhatsappIn(List.of("5511900000077"))).isEmpty();
        assertThat(repo.findAll()).hasSize(1);

        // presa há mais de 10 min: a autoverificação mostra no painel do dono
        var p = repo.findAll().get(0);
        p.criadoEm = LocalDateTime.now().minusMinutes(11);
        p.proximaEm = LocalDateTime.now().minusMinutes(1);
        repo.save(p);
        assertThat(vigia.problemas()).anyMatch(x -> x.contains("ainda não entraram"));
        mvc.perform(get("/api/sistema/saude").with(httpBasic("loja", "senha-teste")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.problemas[0]").exists());

        // o problema passou: a próxima tentativa grava e tira da fila
        reset(webhook);
        pendentes.reprocessar();
        assertThat(conversas.findFirstByWhatsappIn(List.of("5511900000077"))).isPresent();
        assertThat(repo.findAll()).isEmpty();
        assertThat(vigia.problemas()).noneMatch(x -> x.contains("ainda não entraram"));
    }
}
