package br.com.marcoslab.lojasandrade;

import br.com.marcoslab.lojasandrade.agenda.RegraVaga;
import br.com.marcoslab.lojasandrade.agenda.Unidade;
import br.com.marcoslab.lojasandrade.agenda.UnidadeController.RegraVagaRepository;
import br.com.marcoslab.lojasandrade.agenda.UnidadeController.UnidadeRepository;
import br.com.marcoslab.lojasandrade.agente.AgenteRepos.ConfigRepository;
import br.com.marcoslab.lojasandrade.agente.AgenteService;
import br.com.marcoslab.lojasandrade.agente.ChaveAnthropic;
import br.com.marcoslab.lojasandrade.agente.ConfigAgente;
import br.com.marcoslab.lojasandrade.agente.ConfigAgente.Modo;
import br.com.marcoslab.lojasandrade.crm.CrmService;
import br.com.marcoslab.lojasandrade.crm.CrmService.Entrada;
import br.com.marcoslab.lojasandrade.crm.Mensagem.Tipo;
import br.com.marcoslab.lojasandrade.whatsapp.EnviadorSimulado;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfSystemProperty;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;

import java.time.Duration;
import java.time.LocalTime;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.httpBasic;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;

/**
 * Conversa completa com o Gemini DE VERDADE (custa centavos): só roda com -Dprovedor=gemini e a chave em api/.chave-gemini.local.
 * Use também -DargLine="-Djavax.net.ssl.trustStoreType=Windows-ROOT -Dprovedor=gemini" nesta máquina. Dados fictícios.
 */
@SpringBootTest
@AutoConfigureMockMvc
@EnabledIfSystemProperty(named = "provedor", matches = "gemini")
class ConversaIaRealTest {

    @DynamicPropertySource
    static void ia(DynamicPropertyRegistry r) {
        r.add("app.agente.provedor", () -> "gemini");
        r.add("app.agente.gemini-api-key", () -> ChaveAnthropic.ler("GEMINI_API_KEY", ".chave-gemini.local"));
    }

    @Autowired
    MockMvc mvc;
    @Autowired
    ObjectMapper json;
    @Autowired
    CrmService crm;
    @Autowired
    AgenteService agente;
    @Autowired
    EnviadorSimulado enviador;
    @Autowired
    ConfigRepository config;
    @Autowired
    UnidadeRepository unidades;
    @Autowired
    RegraVagaRepository regras;

    private long falar(String fone, String texto) {
        System.out.println("[cliente] " + texto);
        int antes = enviador.enviados().size();
        long conversa = crm.registrarEntrada(new Entrada(fone, "Cliente real-ia", "wamid." + UUID.randomUUID(), Tipo.TEXTO, texto, null, null, null)).conversa().getId();
        assertTrue(agente.aguardarOcioso(Duration.ofSeconds(90)), "a agente não terminou a tempo");
        enviador.enviados().stream().skip(antes).filter(e -> e.para().equals(fone)).forEach(e -> System.out.println("[agente] " + e.conteudo().replace("\n", " / ")));
        return conversa;
    }

    @Test
    void conversaCompletaAteAgendarComOGeminiReal() throws Exception {
        unidades.findAll().forEach(u -> {
            if (u.isAtiva()) {
                u.setAtiva(false);
                unidades.save(u);
            }
        });
        Unidade u = new Unidade();
        u.setNome("Loja Real IA");
        u.setEndereco("Rua do Teste, 10");
        u.setReferencia("ao lado da padaria");
        u.setAtiva(true);
        Long unidadeId = unidades.save(u).getId();
        for (int dia = 1; dia <= 7; dia++) {
            RegraVaga r = new RegraVaga();
            r.setUnidadeId(unidadeId);
            r.setDiaSemana(dia);
            r.setInicio(LocalTime.of(9, 0));
            r.setFim(LocalTime.of(12, 0));
            r.setDuracaoMin(60);
            r.setVagas(5);
            regras.save(r);
        }
        ConfigAgente c = config.findById(1L).orElseGet(ConfigAgente::new);
        c.setAtiva(true);
        c.setModo(Modo.AUTOMATICO);
        c.setOrcamentoDireto(false);
        config.save(c);
        enviador.limpar();

        String f = "5589990099001";
        long conversa = falar(f, "Oi, quebrei a tela do meu iPhone 11");
        falar(f, "a primeira");
        falar(f, "tem uma linha preta");
        falar(f, "sim, faz sentido");
        falar(f, "Maria");
        falar(f, "o primeiro");

        String tudo = enviador.enviados().stream().filter(e -> e.para().equals(f)).map(EnviadorSimulado.Enviado::conteudo).reduce("", (a, b) -> a + "\n" + b);
        assertTrue(tudo.contains("OS-"), "agendou e gerou a OS: " + tudo);
        assertTrue(tudo.contains("Rua do Teste, 10"), "o endereço veio dos dados da loja, não da IA");
        assertFalse(tudo.contains("R$"), "a agente não disse preço");

        boolean agendado = false;
        for (JsonNode col : json.readTree(mvc.perform(get("/api/funis/padrao/quadro").with(httpBasic("loja", "senha-teste"))).andReturn().getResponse().getContentAsString()).get("colunas")) {
            for (JsonNode card : col.get("cards")) if (card.path("whatsapp").asText().equals(f) && col.get("nome").asText().equals("Agendado")) agendado = true;
        }
        assertTrue(agendado, "o card foi para Agendado");
        JsonNode runs = json.readTree(mvc.perform(get("/api/agente/runs?conversaId=" + conversa).with(httpBasic("loja", "senha-teste"))).andReturn().getResponse().getContentAsString());
        for (JsonNode run : runs) assertTrue(run.path("erro").isNull() || run.path("erro").asText().isBlank(), "execução com erro: " + run.path("erro").asText());
        System.out.println("[real-ia] execuções: " + runs.size());
    }
}
