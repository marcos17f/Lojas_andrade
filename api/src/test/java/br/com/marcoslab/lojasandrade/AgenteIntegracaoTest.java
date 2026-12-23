package br.com.marcoslab.lojasandrade;

import br.com.marcoslab.lojasandrade.agenda.RegraVaga;
import br.com.marcoslab.lojasandrade.agenda.Unidade;
import br.com.marcoslab.lojasandrade.agenda.UnidadeController.RegraVagaRepository;
import br.com.marcoslab.lojasandrade.agenda.UnidadeController.UnidadeRepository;
import br.com.marcoslab.lojasandrade.agente.AgenteRepos.ConfigRepository;
import br.com.marcoslab.lojasandrade.agente.AgenteService;
import br.com.marcoslab.lojasandrade.agente.ConfigAgente;
import br.com.marcoslab.lojasandrade.agente.ConfigAgente.Modo;
import br.com.marcoslab.lojasandrade.agente.Llm;
import br.com.marcoslab.lojasandrade.agente.LlmSimulado;
import br.com.marcoslab.lojasandrade.agente.ProcessadorDeMidia;
import br.com.marcoslab.lojasandrade.conteudo.ConteudoController.MidiaRepository;
import br.com.marcoslab.lojasandrade.conteudo.Midia;
import br.com.marcoslab.lojasandrade.crm.CrmService;
import br.com.marcoslab.lojasandrade.crm.CrmService.Entrada;
import br.com.marcoslab.lojasandrade.crm.Mensagem;
import br.com.marcoslab.lojasandrade.crm.Mensagem.Tipo;
import br.com.marcoslab.lojasandrade.whatsapp.EnviadorSimulado;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import java.time.Duration;
import java.time.LocalTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.stream.Collectors;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.httpBasic;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** A agente de ponta a ponta com banco, CRM e envio simulado (spec 004, E5 a E10). */
@SpringBootTest
@AutoConfigureMockMvc
@Import(AgenteIntegracaoTest.Teste.class)
class AgenteIntegracaoTest {

    /** Modelo de IA de teste: usa o simulado, mas pode falhar ou tentar inventar número na redação. */
    static class LlmDeTeste implements Llm {
        final LlmSimulado base = new LlmSimulado();
        volatile boolean falhar;
        volatile boolean inventarNumero;
        /** Prende a extração das mensagens com "demorada" até soltar; {@code entrou} avisa que uma ficou presa. */
        volatile CountDownLatch segurar;
        volatile CountDownLatch entrou;
        /** O último pedido de extração: para conferir o histórico que a IA recebe. */
        volatile PedidoExtracao ultimoPedido;

        @Override
        public ResultadoExtracao extrair(PedidoExtracao p) {
            ultimoPedido = p;
            if (falhar) throw new IllegalStateException("IA fora do ar (teste)");
            if (segurar != null && p.mensagem().contains("demorada")) {
                entrou.countDown();
                try {
                    segurar.await(20, TimeUnit.SECONDS);
                } catch (InterruptedException e) {
                    Thread.currentThread().interrupt();
                }
            }
            return base.extrair(p);
        }

        @Override
        public ResultadoRedacao redigir(PedidoRedacao p) {
            if (!inventarNumero) return base.redigir(p);
            return new ResultadoRedacao(p.baloes().stream().map(b -> b + " Ligue 99:99").toList(), Uso.ZERO);
        }

        @Override
        public String descreverImagem(byte[] dados, String tipoMime) {
            return base.descreverImagem(dados, tipoMime);
        }
    }

    /** Áudio com id terminado em OK "vira" texto; outro áudio é ininteligível; foto vira descrição. */
    static class MidiaDeTeste implements ProcessadorDeMidia {
        @Override
        public Optional<String> textoDe(Mensagem m) {
            String t = m.getTexto() == null ? "" : m.getTexto();
            return switch (m.getTipo()) {
                case AUDIO -> m.getMidiaUrl() != null && m.getMidiaUrl().endsWith("OK") ? Optional.of("meu iPhone 11 está com a tela quebrada") : Optional.empty();
                case IMAGEM -> Optional.of((t.isEmpty() ? "" : t + " ") + "[foto: tela trincada]");
                default -> t.isBlank() ? Optional.empty() : Optional.of(t);
            };
        }
    }

    @TestConfiguration
    static class Teste {
        @Bean
        @Primary
        LlmDeTeste llmDeTeste() {
            return new LlmDeTeste();
        }

        @Bean
        @Primary
        ProcessadorDeMidia midiaDeTeste() {
            return new MidiaDeTeste();
        }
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
    LlmDeTeste llm;
    @Autowired
    ConfigRepository config;
    @Autowired
    UnidadeRepository unidades;
    @Autowired
    RegraVagaRepository regras;
    @Autowired
    MidiaRepository midias;
    @Autowired
    br.com.marcoslab.lojasandrade.crm.CrmRepos.ConversaRepository conversas;

    Long unidadeId;

    @BeforeEach
    void preparar() {
        // o banco é compartilhado entre as classes de teste: só a unidade desta classe fica ativa
        unidades.findAll().forEach(u -> {
            if (u.isAtiva()) {
                u.setAtiva(false);
                unidades.save(u);
            }
        });
        Unidade u = new Unidade();
        u.setNome("Loja Agente");
        u.setEndereco("Rua do Teste, 10");
        u.setReferencia("ao lado da padaria");
        u.setAtiva(true);
        unidadeId = unidades.save(u).getId();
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
        Midia fachada = new Midia();
        fachada.setUnidadeId(unidadeId);
        fachada.setFinalidade(Midia.Finalidade.FACHADA);
        fachada.setUrl("https://exemplo.test/fachada-agente.jpg");
        midias.save(fachada);
        enviador.limpar();
        llm.falhar = false;
        llm.inventarNumero = false;
        ligar(Modo.AUTOMATICO, true);
    }

    @AfterEach
    void desligar() {
        agente.aguardarOcioso(Duration.ofSeconds(10));
        ligar(Modo.SOMBRA, false);
    }

    private void ligar(Modo modo, boolean ativa) {
        ConfigAgente c = config.findById(1L).orElseGet(ConfigAgente::new);
        c.setAtiva(ativa);
        c.setModo(modo);
        c.setOrcamentoDireto(false);
        config.save(c);
    }

    // ---------- ajudantes ----------

    private ResultActions dono(MockHttpServletRequestBuilder req, String corpo) throws Exception {
        return mvc.perform(req.with(httpBasic("loja", "senha-teste")).contentType(MediaType.APPLICATION_JSON).content(corpo));
    }

    private JsonNode lido(String url) throws Exception {
        return json.readTree(mvc.perform(get(url).with(httpBasic("loja", "senha-teste"))).andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
    }

    private long cliente(String fone, Tipo tipo, String texto, String midia) {
        return crm.registrarEntrada(new Entrada(fone, "Maria Teste", "wamid." + UUID.randomUUID(), tipo, texto, midia, null, null)).conversa().getId();
    }

    private long cliente(String fone, String texto) {
        return cliente(fone, Tipo.TEXTO, texto, null);
    }

    private void esperar() {
        assertTrue(agente.aguardarOcioso(Duration.ofSeconds(15)), "a agente não terminou a tempo");
    }

    private List<String> enviados(String fone) {
        return enviador.enviados().stream().filter(e -> e.para().equals(fone)).map(EnviadorSimulado.Enviado::conteudo).toList();
    }

    private String todosOsTextos(String fone) {
        return enviados(fone).stream().collect(Collectors.joining("\n"));
    }

    private JsonNode card(long conversaId) throws Exception {
        for (JsonNode col : lido("/api/funis/padrao/quadro").get("colunas")) {
            for (JsonNode c : col.get("cards")) if (c.get("conversaId").asLong() == conversaId) return json.createObjectNode().put("coluna", col.get("nome").asText()).set("card", c);
        }
        throw new AssertionError("sem card da conversa " + conversaId);
    }

    // ---------- testes ----------

    @Test
    void simuladorRespondeComAAgenteDeVerdadeSemMandarNadaPeloWhatsapp() throws Exception {
        dono(post("/api/agente/simulador/7/reiniciar"), "").andExpect(status().isOk());
        JsonNode r = json.readTree(dono(post("/api/agente/simulador"), "{\"sessao\":7,\"texto\":\"Oi, quebrei a tela do meu iPhone 11\"}")
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
        assertTrue(r.get("baloes").size() > 0, r.toString());
        assertTrue(r.get("baloes").toString().contains("iPhone 11") || r.get("baloes").toString().toLowerCase().contains("iphone 11"), r.toString());
        assertTrue(enviados("5500000000007").isEmpty(), "número do simulador nunca passa pelo enviador do WhatsApp");
        dono(post("/api/agente/simulador"), "{\"sessao\":0,\"texto\":\"oi\"}").andExpect(status().isBadRequest());
    }

    @Test
    void atendimentoNovoNaoRecebeAsMensagensDoAtendimentoAnterior() throws Exception {
        String f = "5589990010098";
        long c = cliente(f, "Oi, quebrei a tela do meu iPhone 11");
        esperar();
        // zera o atendimento (o mesmo que acontece depois de 12 h sem conversa)
        conversas.findById(c).ifPresent(cv -> {
            cv.setEstadoIa(null);
            conversas.save(cv);
        });
        cliente(f, "boa tarde");
        esperar();
        assertTrue(llm.ultimoPedido.historico().isEmpty(), "começo de atendimento: nada do anterior " + llm.ultimoPedido.historico());
        cliente(f, "tem capinha?");
        esperar();
        assertFalse(llm.ultimoPedido.historico().stream().anyMatch(t -> t.texto().contains("iPhone 11")),
                "o iPhone 11 do atendimento anterior não volta: " + llm.ultimoPedido.historico());
        assertTrue(llm.ultimoPedido.historico().stream().anyMatch(t -> t.texto().equals("boa tarde")), "mas o deste atendimento sim");
    }

    @Test
    void historicoQueAIaRecebeIncluiAUltimaPerguntaDaAgente() throws Exception {
        String f = "5589990010099";
        cliente(f, "Oi, quebrei a tela do meu iPhone 11");
        esperar();
        String perguntou = enviados(f).get(enviados(f).size() - 1);
        cliente(f, "sim");
        esperar();
        List<Llm.Turno> hist = llm.ultimoPedido.historico();
        assertTrue(hist.stream().anyMatch(t -> !t.cliente() && t.texto().equals(perguntou)),
                "a IA precisa ver o que a agente perguntou antes do \"sim\": " + hist);
        assertFalse(hist.stream().anyMatch(t -> t.cliente() && t.texto().equals("sim")), "a mensagem nova não se repete no histórico");
    }

    @Test
    void conversaCompletaTerminaAgendadaComCardOsEEventoSemDadoInventado() throws Exception {
        String f = "5589990010001";
        long c = cliente(f, "Oi, quebrei a tela do meu iPhone 11");
        esperar();
        cliente(f, "a primeira");
        esperar();
        cliente(f, "tem uma linha preta");
        esperar();
        cliente(f, "sim, faz sentido");
        esperar();
        String oferta = todosOsTextos(f);
        assertTrue(oferta.contains("Oie, Maria!"), "cumprimenta pelo nome do perfil: " + oferta);
        assertTrue(oferta.contains("Maria, na ") && oferta.contains("1)") && oferta.contains("2)"), oferta);
        cliente(f, "o primeiro");
        esperar();

        String tudo = todosOsTextos(f);
        assertTrue(tudo.contains("Agendado, Maria") && tudo.contains("OS-"), tudo);
        assertTrue(tudo.contains("Rua do Teste, 10") && tudo.contains("ao lado da padaria"));
        assertTrue(enviados(f).stream().anyMatch(e -> e.contains("fachada-agente.jpg")), "foto da fachada");
        assertFalse(tudo.contains("R$"), "nenhum preço foi dito");

        JsonNode cd = card(c);
        assertEquals("Agendado", cd.get("coluna").asText());
        assertEquals("celular", cd.get("card").get("campos").get("Tipo de equipamento").asText());
        assertTrue(cd.get("card").get("tags").findValuesAsText("nome").contains("Lead Quente"));
        assertTrue(cd.get("card").get("resumo").asText().contains("Diagnóstico gratuito agendado"));
        assertTrue(lido("/api/conversas/" + c).get("aguardandoHumano").asBoolean());
        boolean evento = false;
        for (JsonNode i : lido("/api/conversas/" + c + "/timeline")) if (i.path("texto").asText().contains("Movido para a etapa Agendado")) evento = true;
        assertTrue(evento);

        JsonNode agendamentos = lido("/api/agendamentos");
        boolean achou = false;
        for (JsonNode a : agendamentos) if (a.get("unidadeId").asLong() == unidadeId && a.get("numeroOs").asText().startsWith("OS-")) achou = true;
        assertTrue(achou, "agendamento e rascunho de OS");
        assertEquals(5, lido("/api/agente/runs?conversaId=" + c).size(), "uma execução por mensagem do cliente");
    }

    @Test
    void modoSombraDeixaRascunhoESoSaiQuandoAprovadoEResponderDescartaOResto() throws Exception {
        ligar(Modo.SOMBRA, true);
        String f = "5589990010002";
        long c = cliente(f, "Oi, meu iPhone 11 está com a tela quebrada");
        esperar();
        assertTrue(enviados(f).isEmpty(), "nada sai sem aprovação");
        JsonNode rasc = lido("/api/conversas/" + c + "/rascunhos");
        assertTrue(rasc.size() >= 2);
        assertEquals("RASCUNHO", rasc.get(0).get("status").asText());

        dono(post("/api/conversas/" + c + "/rascunhos/aprovar"), "").andExpect(status().isOk());
        assertTrue(enviados(f).size() >= 2);
        assertEquals(0, lido("/api/conversas/" + c + "/rascunhos").size());

        cliente(f, "a primeira");
        esperar();
        assertTrue(lido("/api/conversas/" + c + "/rascunhos").size() >= 1);
        int antes = enviados(f).size();
        dono(post("/api/conversas/" + c + "/mensagens"), "{\"texto\":\"Já te ajudo por aqui!\"}").andExpect(status().isCreated());
        assertEquals(0, lido("/api/conversas/" + c + "/rascunhos").size(), "a resposta da equipe descartou os rascunhos");
        assertEquals(antes + 1, enviados(f).size());
        assertFalse(lido("/api/conversas/" + c).get("iaPausada").asBoolean(), "a resposta da equipe não pausa a IA");
    }

    @Test
    void duasMensagensSeguidasGeramUmaExecucaoESoUmaRodada() throws Exception {
        String f = "5589990010003";
        long c = cliente(f, "oi");
        cliente(f, "meu celular não liga");
        esperar();
        assertEquals(1, lido("/api/agente/runs?conversaId=" + c).size());
        assertTrue(todosOsTextos(f).contains("Entendi"), "considerou as duas mensagens");
    }

    @Test
    void conversaDemoradaNaoSeguraAsOutras() throws Exception {
        llm.segurar = new CountDownLatch(1);
        llm.entrou = new CountDownLatch(1);
        try {
            cliente("5589990010031", "mensagem demorada");
            assertTrue(llm.entrou.await(10, TimeUnit.SECONDS), "a primeira conversa ficou presa no modelo");
            String outra = "5589990010032";
            cliente(outra, "meu celular não liga");
            long fim = System.nanoTime() + Duration.ofSeconds(10).toNanos();
            while (enviados(outra).isEmpty() && System.nanoTime() < fim) Thread.sleep(50);
            assertFalse(enviados(outra).isEmpty(), "a outra conversa foi atendida sem esperar a que está presa");
        } finally {
            llm.segurar.countDown();
            llm.segurar = null;
        }
        esperar();
    }

    @Test
    void mensagemRepetidaDoWhatsappNaoGeraNovaExecucao() throws Exception {
        String f = "5589990010004";
        Entrada e = new Entrada(f, "Dup", "wamid.dup-agente-1", Tipo.TEXTO, "meu celular não liga", null, null, null);
        long c = crm.registrarEntrada(e).conversa().getId();
        crm.registrarEntrada(e);
        crm.registrarEntrada(e);
        esperar();
        assertEquals(1, lido("/api/agente/runs?conversaId=" + c).size());
    }

    @Test
    void clienteIrritadoAvisaAEquipeSemPausarAIa() throws Exception {
        String f = "5589990010005";
        long c = cliente(f, "isso é um absurdo, péssimo atendimento");
        esperar();
        JsonNode conv = lido("/api/conversas/" + c);
        assertTrue(!conv.get("iaPausada").asBoolean() && conv.get("aguardandoHumano").asBoolean());
        assertTrue(todosOsTextos(f).contains("equipe"));
        assertTrue(lido("/api/agente/runs?conversaId=" + c).get(0).get("handoff").asBoolean());
    }

    @Test
    void respostaDaEquipeNaoFazAIaParar() throws Exception {
        String f = "5589990010006";
        long c = cliente(f, "meu celular não liga");
        esperar();
        dono(post("/api/conversas/" + c + "/mensagens"), "{\"texto\":\"Oi, sou da loja!\"}").andExpect(status().isCreated());
        int antes = enviados(f).size();
        cliente(f, "a primeira");
        esperar();
        assertTrue(enviados(f).size() > antes, "a IA continua respondendo");
        assertEquals(2, lido("/api/agente/runs?conversaId=" + c).size());
    }

    @Test
    void falhaDaIaRespondeTextoFixoEAvisaAEquipeSemPausar() throws Exception {
        llm.falhar = true;
        String f = "5589990010007";
        long c = cliente(f, "meu celular não liga");
        esperar();
        assertEquals(List.of(AgenteService.MENSAGEM_DE_FALHA), enviados(f), "o cliente não fica sem resposta e não recebe nada inventado");
        assertTrue(lido("/api/conversas/" + c).get("aguardandoHumano").asBoolean(), "a equipe é avisada na hora");
        assertFalse(lido("/api/conversas/" + c).get("iaPausada").asBoolean(), "a IA nunca pausa");
        JsonNode runs = lido("/api/agente/runs?conversaId=" + c);
        assertTrue(runs.get(0).get("erro").asText().contains("IA fora do ar"));
        boolean avisou = false;
        for (JsonNode i : lido("/api/conversas/" + c + "/timeline")) if (i.path("texto").asText().contains("falha técnica")) avisou = true;
        assertTrue(avisou);

        cliente(f, "alô?");
        esperar();
        assertEquals(1, enviados(f).size(), "o texto fixo sai uma vez só enquanto a IA continua fora");

        llm.falhar = false;
        cliente(f, "e aí?");
        esperar();
        assertTrue(enviados(f).size() > 1, "com a IA de volta, a agente volta a responder");
    }

    @Test
    void audioTranscritoEhEntendidoEAudioIlegivelPedeParaEscrever() throws Exception {
        String f = "5589990010008";
        cliente(f, Tipo.AUDIO, null, "wa:media:AUDIO-OK");
        esperar();
        assertTrue(todosOsTextos(f).contains("Entendi") && todosOsTextos(f).toLowerCase().contains("iphone 11"), todosOsTextos(f));

        String g = "5589990010009";
        long c = cliente(g, Tipo.AUDIO, null, "wa:media:AUDIO-RUIM");
        esperar();
        assertFalse(lido("/api/conversas/" + c).get("iaPausada").asBoolean());
        assertTrue(todosOsTextos(g).contains("Pode me escrever"));
    }

    @Test
    void fotoDoAparelhoEntraNoContexto() throws Exception {
        String f = "5589990010010";
        long c = cliente(f, Tipo.IMAGEM, "olha como ficou meu celular", "wa:media:FOTO");
        esperar();
        JsonNode run = lido("/api/agente/runs?conversaId=" + c).get(0);
        assertTrue(run.get("entrada").asText().contains("[foto: tela trincada]"));
    }

    @Test
    void redacaoDoModeloQueInventaNumeroEIgnoradaESaiOTextoPadrao() throws Exception {
        llm.inventarNumero = true;
        String f = "5589990010011";
        cliente(f, "meu celular não liga");
        esperar();
        assertFalse(todosOsTextos(f).contains("99:99"));
        assertTrue(todosOsTextos(f).contains("Entendi"));
    }

    @Test
    void agenteDesligadaNaoResponde() throws Exception {
        ligar(Modo.AUTOMATICO, false);
        String f = "5589990010012";
        long c = cliente(f, "meu celular não liga");
        esperar();
        assertTrue(enviados(f).isEmpty());
        assertEquals(0, lido("/api/agente/runs?conversaId=" + c).size());
    }

    @Test
    void varejoUsaOEstoqueDaLojaEOfereceSeparar() throws Exception {
        long categoria = lido("/api/categorias").get(0).get("id").asLong();
        long produto = json.readTree(dono(post("/api/produtos"), "{\"nome\":\"Capinha Agentex Turbo\",\"categoriaId\":" + categoria + ",\"preco\":39.90,\"ativo\":true,\"publicado\":true}")
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString()).get("id").asLong();
        dono(put("/api/estoque"), "{\"produtoId\":" + produto + ",\"unidadeId\":" + unidadeId + ",\"quantidade\":4}").andExpect(status().isOk());

        String f = "5589990010013";
        long c = cliente(f, "vocês têm a capinha agentex?");
        esperar();
        assertTrue(todosOsTextos(f).contains("Capinha Agentex Turbo") && todosOsTextos(f).contains("39,90"), todosOsTextos(f));
        assertTrue(todosOsTextos(f).contains("Quer que eu separe"));
        assertFalse(lido("/api/conversas/" + c).get("iaPausada").asBoolean());

        // sem estoque cadastrado a agente não afirma que tem
        dono(put("/api/estoque"), "{\"produtoId\":" + produto + ",\"unidadeId\":" + unidadeId + ",\"quantidade\":0}").andExpect(status().isOk());
        String g = "5589990010014";
        cliente(g, "vocês têm a capinha agentex?");
        esperar();
        assertFalse(todosOsTextos(g).contains("Temos sim"));
        assertTrue(todosOsTextos(g).contains("não tenho confirmado"));
    }

    @Test
    void configuracaoReplayEIndicadoresSoParaODono() throws Exception {
        String f = "5589990010015";
        cliente(f, "meu celular não liga");
        esperar();

        enviarComo("atd-agente", "ATENDENTE");
        var atd = httpBasic("atd-agente", "senha-12345");
        mvc.perform(get("/api/agente/config").with(atd)).andExpect(status().isForbidden());
        mvc.perform(get("/api/agente/metricas").with(atd)).andExpect(status().isForbidden());
        mvc.perform(put("/api/agente/config").with(atd).contentType(MediaType.APPLICATION_JSON).content("{}")).andExpect(status().isForbidden());

        dono(put("/api/agente/config"), "{\"ativa\":true,\"modo\":\"PILOTO\",\"nomeAgente\":\"Lia\",\"avisaAssistenteVirtual\":false,\"orcamentoDireto\":true,\"pilotoForaDoHorario\":true}")
                .andExpect(status().isOk());
        JsonNode cfg = lido("/api/agente/config");
        assertEquals("PILOTO", cfg.get("modo").asText());
        assertEquals("Lia", cfg.get("nomeAgente").asText());
        dono(put("/api/agente/config"), "{\"ativa\":true,\"modo\":\"AUTOMATICO\",\"nomeAgente\":\"\",\"avisaAssistenteVirtual\":false,\"orcamentoDireto\":false,\"pilotoForaDoHorario\":true}")
                .andExpect(status().isBadRequest());

        JsonNode m = lido("/api/agente/metricas?dias=30");
        assertTrue(m.get("conversas").asInt() >= 1 && m.get("execucoes").asInt() >= 1);
        assertTrue(m.has("tempoMedioPrimeiraRespostaSeg") && m.has("percentualAgendamento") && m.has("custoPorConversaUsd") && m.has("taxaPassagem"));
    }

    private void enviarComo(String login, String papel) throws Exception {
        String corpo = "{\"nome\":\"Fulano " + login + "\",\"login\":\"" + login + "\",\"papel\":\"" + papel + "\",\"ativo\":true,\"senha\":\"senha-12345\"}";
        int s = dono(post("/api/usuarios"), corpo).andReturn().getResponse().getStatus();
        assertTrue(s == 201 || s == 409);
    }
}
