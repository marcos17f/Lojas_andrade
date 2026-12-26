package br.com.marcoslab.lojasandrade.agente;

import br.com.marcoslab.lojasandrade.agente.Roteiro.Estado;
import br.com.marcoslab.lojasandrade.crm.CrmRepos.ConversaRepository;
import br.com.marcoslab.lojasandrade.crm.CrmRepos.MensagemRepository;
import br.com.marcoslab.lojasandrade.crm.CrmService;
import br.com.marcoslab.lojasandrade.crm.Mensagem;
import br.com.marcoslab.lojasandrade.crm.Mensagem.Autor;
import br.com.marcoslab.lojasandrade.crm.Mensagem.Direcao;
import br.com.marcoslab.lojasandrade.crm.Mensagem.Status;
import br.com.marcoslab.lojasandrade.crm.Mensagem.Tipo;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

/** Freio contra loop com outro robô: 15 rodadas da IA em 10 min param a IA naquela conversa até a equipe responder. */
@SpringBootTest
class FreioTest {

    @Autowired
    AgenteService agente;
    @Autowired
    CrmService crm;
    @Autowired
    MensagemRepository mensagens;
    @Autowired
    ConversaRepository conversas;
    @Autowired
    AgenteRepos.RunRepository runs;

    private void rodada(Long conversaId, LocalDateTime em) {
        AgenteRun r = new AgenteRun();
        r.setConversaId(conversaId);
        r.setModo("AUTOMATICO");
        r.setCriadoEm(em);
        runs.save(r);
    }

    private void gravar(Long conversaId, Autor autor, Direcao direcao, LocalDateTime em) {
        Mensagem m = new Mensagem();
        m.setConversaId(conversaId);
        m.setAutor(autor);
        m.setDirecao(direcao);
        m.setTipo(Tipo.TEXTO);
        m.setTexto("Entendido.");
        m.setStatus(Status.ENVIADA);
        m.setCriadaEm(em);
        mensagens.save(m);
    }

    @Test
    void quinzeRodadasEmDezMinutosParamAIaAteAEquipeResponder() {
        Long id = crm.registrarEntrada(new CrmService.Entrada("5511900000888", "Robô", "wamid." + UUID.randomUUID(), Tipo.TEXTO, "Olá", null, null, null)).conversa().getId();
        agente.aguardarOcioso(java.time.Duration.ofSeconds(10));
        LocalDateTime agora = LocalDateTime.now(ZoneId.of("America/Sao_Paulo"));
        long antes = runs.countByConversaIdAndCriadoEmAfter(id, agora.minusMinutes(10));
        for (long i = antes; i < 14; i++) rodada(id, agora.minusMinutes(9));
        Estado estado = new Estado();
        assertThat(agente.freada(id, estado, mensagens.findByConversaIdOrderByCriadaEmAscIdAsc(id))).as("14 rodadas ainda passam").isFalse();

        rodada(id, agora.minusMinutes(1));
        assertThat(agente.freada(id, estado, mensagens.findByConversaIdOrderByCriadaEmAscIdAsc(id))).as("a 15ª trava").isTrue();
        assertThat(estado.freioEm).isNotNull();
        assertThat(conversas.findById(id).orElseThrow().isAguardandoHumano()).isTrue();
        assertThat(mensagens.findByConversaIdOrderByCriadaEmAscIdAsc(id)).anyMatch(m -> m.getTexto() != null && m.getTexto().startsWith("A IA parou de responder"));
        assertThat(agente.freada(id, estado, mensagens.findByConversaIdOrderByCriadaEmAscIdAsc(id))).as("continua parada").isTrue();

        gravar(id, Autor.EQUIPE, Direcao.SAIDA, LocalDateTime.now(ZoneId.of("America/Sao_Paulo")).plusSeconds(1));
        assertThat(agente.freada(id, estado, mensagens.findByConversaIdOrderByCriadaEmAscIdAsc(id))).as("a equipe respondeu: a IA volta").isFalse();
        assertThat(estado.freioEm).isNull();
    }
}
