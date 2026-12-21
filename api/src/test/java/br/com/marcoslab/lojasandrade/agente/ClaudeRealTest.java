package br.com.marcoslab.lojasandrade.agente;

import br.com.marcoslab.lojasandrade.agente.Llm.Extracao;
import br.com.marcoslab.lojasandrade.agente.Llm.Intencao;
import br.com.marcoslab.lojasandrade.agente.Llm.PedidoExtracao;
import br.com.marcoslab.lojasandrade.agente.Llm.PedidoRedacao;
import br.com.marcoslab.lojasandrade.agente.Llm.ResultadoExtracao;
import br.com.marcoslab.lojasandrade.agente.Llm.Uso;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.junit.jupiter.api.Assumptions.assumeTrue;

/**
 * Chama a IA DE VERDADE (custa centavos; exige -Dprovedor=claude ou -Dprovedor=gemini). Só roda com a chave (ANTHROPIC_API_KEY/GEMINI_API_KEY ou api/.chave-*.local) e, nesta máquina,
 * com -DargLine="-Djavax.net.ssl.trustStoreType=Windows-ROOT" para o Java confiar nos certificados do Windows.
 */
class ClaudeRealTest {

    static LlmClaude claude;
    static String provedor;
    static Uso total = Uso.ZERO;

    @BeforeAll
    static void preparar() {
        // chama serviço pago: só roda quando pedido (-Dprovedor=claude ou -Dprovedor=gemini), nunca na suíte normal
        assumeTrue(System.getProperty("provedor") != null, "teste real da IA: passe -Dprovedor=claude|gemini");
        provedor = System.getProperty("provedor");
        if (provedor.equals("gemini")) {
            String chave = ChaveAnthropic.ler("GEMINI_API_KEY", ".chave-gemini.local");
            assumeTrue(!chave.isEmpty(), "sem chave do Gemini: teste real pulado");
            claude = new LlmGemini(new ObjectMapper(), chave, System.getProperty("agente.modelo", "gemini-3.5-flash-lite"),
                    "https://generativelanguage.googleapis.com", new BigDecimal("0.10"), new BigDecimal("0.40"));
        } else {
            String chave = ChaveAnthropic.ler();
            assumeTrue(!chave.isEmpty(), "sem chave da Anthropic: teste real pulado");
            claude = new LlmClaude(new ObjectMapper(), chave, System.getProperty("agente.modelo", "claude-haiku-5-5"), "https://api.anthropic.com",
                    new BigDecimal("0.10"), new BigDecimal("0.50"));
        }
    }

    private Extracao entende(String passo, List<String> lojas, List<String> horarios, String mensagem) {
        return entende(passo, lojas, horarios, mensagem, List.of());
    }

    private Extracao entende(String passo, List<String> lojas, List<String> horarios, String mensagem, List<Llm.Turno> historico) {
        ResultadoExtracao r = claude.extrair(new PedidoExtracao(mensagem, passo, lojas, horarios, historico));
        total = total.mais(r.uso());
        System.out.println("[" + provedor + "] \"" + mensagem + "\" -> " + r.extracao() + "  (" + r.uso().entrada() + " in / " + r.uso().saida() + " out)");
        return r.extracao();
    }

    @Test
    void entendeProblemaDoAparelhoIntencaoENomeDeLoja() {
        Extracao a = entende("ABORDAGEM", List.of(), List.of(), "meu iPhone 11 caiu e a tela quebrou");
        assertEquals(Intencao.ATENDIMENTO, a.intencao());
        assertNotNull(a.aparelho(), "aparelho");
        assertTrue(a.aparelho().toLowerCase().contains("celular") || a.aparelho().toLowerCase().contains("iphone"), a.aparelho());
        assertTrue(a.defeito() != null && a.defeito().toLowerCase().contains("tela"), String.valueOf(a.defeito()));
        assertTrue(a.modelo() != null && a.modelo().contains("11"), String.valueOf(a.modelo()));

        assertEquals(Intencao.IRRITADO, entende("NECESSIDADE", List.of(), List.of(), "isso é um absurdo, vocês demoram demais e atendem mal").intencao());
        assertEquals(Intencao.DESCONTO, entende("NECESSIDADE", List.of(), List.of(), "faz mais barato pra mim?").intencao());
        assertEquals(Intencao.FORA_ESCOPO, entende("UNIDADE", List.of("Loja Centro — Rua A", "Loja Norte — Rua B"), List.of(), "vocês vão à igreja aos domingos?").intencao());

        Extracao loja = entende("UNIDADE", List.of("Loja Centro — Rua A", "Loja Norte — Rua B"), List.of(), "a segunda");
        assertNotNull(loja.unidade());
        assertEquals(Boolean.TRUE, entende("NECESSIDADE", List.of(), List.of(), "faz sentido sim, pode marcar", List.of(new Llm.Turno(false, "A gente faz o diagnóstico gratuito do aparelho, sem compromisso. Faz sentido pra você?"))).aceitou());
        assertEquals(Boolean.FALSE, entende("NECESSIDADE", List.of(), List.of(), "não, obrigado, agora não", List.of(new Llm.Turno(false, "A gente faz o diagnóstico gratuito do aparelho, sem compromisso. Faz sentido pra você?"))).aceitou());
        assertEquals("Maria", entende("RESERVA_NOME", List.of(), List.of(), "Maria").nome());

        Extracao h = entende("HORARIOS", List.of(), List.of("2026-12-22T10:00", "2026-12-22T11:00"), "prefiro o das 11");
        assertNotNull(h.escolhaHorario());
        assertTrue(h.escolhaHorario().equals("2") || h.escolhaHorario().contains("11"), h.escolhaHorario());
    }

    @Test
    void reescreveOsBaloesSemMudarHorariosNemNumeros() {
        List<String> base = List.of("Na Loja Centro tenho 2 horários livres:\n1) amanhã (22/12) às 10:00\n2) amanhã (22/12) às 11:00", "Qual fica melhor pra você?");
        var r = claude.redigir(new PedidoRedacao("Assistente da Lojas Andrade", base, List.of(), List.of()));
        total = total.mais(r.uso());
        System.out.println("[" + provedor + "] redação -> " + r.baloes() + "  (" + r.uso().entrada() + " in / " + r.uso().saida() + " out, US$ " + r.uso().custoUsd() + ")");
        assertEquals(base.size(), r.baloes().size());
        assertTrue(AgenteService.conferem(base, r.baloes()), "o modelo mudou algum número, horário ou link: " + r.baloes());
    }

    @Test
    void relatorioDeCustoDosTestes() {
        System.out.println("[" + provedor + "] TOTAL até aqui: " + total.entrada() + " tokens de entrada, " + total.saida() + " de saída, US$ " + total.custoUsd());
        assertTrue(total.entrada() >= 0);
    }
}
