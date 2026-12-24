package br.com.marcoslab.lojasandrade.agente;

import br.com.marcoslab.lojasandrade.crm.CrmRepos.MensagemRepository;
import br.com.marcoslab.lojasandrade.crm.Mensagem;
import br.com.marcoslab.lojasandrade.whatsapp.MidiaDoWhatsApp;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** Foto e áudio da Evolution: o arquivo é baixado pelo id e o modelo da agente lê a foto e ouve o áudio. */
class ProcessadorDeMidiaTest {

    final Llm llm = mock(Llm.class);
    final MensagemRepository mensagens = mock(MensagemRepository.class);
    final byte[] arquivo = {1, 2, 3};

    ProcessadorPadrao processador(Optional<MidiaDoWhatsApp> evolution) {
        return new ProcessadorPadrao(llm, mensagens, new ObjectMapper(), evolution, "https://graph.test", "", "https://transcricao.test", "", "whisper-1");
    }

    static Mensagem midia(Mensagem.Tipo tipo, String legenda) {
        Mensagem m = new Mensagem();
        m.setTipo(tipo);
        m.setTexto(legenda);
        m.setMidiaUrl("evo:media:ABC123");
        return m;
    }

    @Test
    void audioDaEvolutionEhOuvidoPeloModeloSemServicoDeTranscricao() {
        MidiaDoWhatsApp evo = id -> "ABC123".equals(id) ? Optional.of(new MidiaDoWhatsApp.Arquivo(arquivo, "audio/ogg; codecs=opus")) : Optional.empty();
        when(llm.transcreverAudio(any(), eq("audio/ogg; codecs=opus"))).thenReturn(Optional.of("a tela do meu iPhone quebrou"));
        Mensagem m = midia(Mensagem.Tipo.AUDIO, null);
        assertEquals(Optional.of("a tela do meu iPhone quebrou"), processador(Optional.of(evo)).textoDe(m));
        assertEquals("a tela do meu iPhone quebrou", m.getTexto(), "a transcrição fica guardada: não baixa de novo");
        verify(mensagens).save(m);
    }

    @Test
    void fotoDaEvolutionViraDescricaoJuntoComALegenda() {
        MidiaDoWhatsApp evo = id -> Optional.of(new MidiaDoWhatsApp.Arquivo(arquivo, "image/jpeg"));
        when(llm.descreverImagem(any(), eq("image/jpeg"))).thenReturn("iPhone com a tela trincada no canto");
        assertEquals(Optional.of("olha como ficou [foto: iPhone com a tela trincada no canto]"),
                processador(Optional.of(evo)).textoDe(midia(Mensagem.Tipo.IMAGEM, "olha como ficou")));
    }

    @Test
    void semConseguirBaixarNaoInventaNada() {
        MidiaDoWhatsApp falhou = id -> Optional.empty();
        assertTrue(processador(Optional.of(falhou)).textoDe(midia(Mensagem.Tipo.AUDIO, null)).isEmpty(), "áudio sem arquivo: a agente pede para escrever");
        assertTrue(processador(Optional.empty()).textoDe(midia(Mensagem.Tipo.AUDIO, null)).isEmpty(), "sem Evolution configurada");
        assertEquals(Optional.of("assim"), processador(Optional.of(falhou)).textoDe(midia(Mensagem.Tipo.IMAGEM, "assim")), "foto sem arquivo fica só com a legenda");
    }
}
