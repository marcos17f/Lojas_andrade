package br.com.marcoslab.lojasandrade;

import br.com.marcoslab.lojasandrade.agenda.RegraVaga;
import br.com.marcoslab.lojasandrade.agenda.Unidade;
import br.com.marcoslab.lojasandrade.agenda.UnidadeController.RegraVagaRepository;
import br.com.marcoslab.lojasandrade.agenda.UnidadeController.UnidadeRepository;
import br.com.marcoslab.lojasandrade.agente.AgenteRepos.ConfigRepository;
import br.com.marcoslab.lojasandrade.agente.AgenteService;
import br.com.marcoslab.lojasandrade.agente.ConfigAgente;
import br.com.marcoslab.lojasandrade.agente.ConfigAgente.Modo;
import br.com.marcoslab.lojasandrade.crm.CrmService;
import br.com.marcoslab.lojasandrade.crm.CrmService.Entrada;
import br.com.marcoslab.lojasandrade.crm.Mensagem.Tipo;
import br.com.marcoslab.lojasandrade.followup.FollowupJob;
import br.com.marcoslab.lojasandrade.followup.FollowupJob.Status;
import br.com.marcoslab.lojasandrade.followup.FollowupRepos.JobRepository;
import br.com.marcoslab.lojasandrade.followup.FollowupRunner;
import br.com.marcoslab.lojasandrade.ordem.OrdemController.OrdemRepository;
import br.com.marcoslab.lojasandrade.whatsapp.EnviadorSimulado;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.httpBasic;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Lembretes, reengajamento, falta, pós-venda e o ciclo da OS no Kanban (fase 2 e 3). */
@SpringBootTest(properties = "app.agente.link-avaliacao=https://g.page/r/teste/review")
@AutoConfigureMockMvc
class FollowupIntegracaoTest {

    @Autowired
    MockMvc mvc;
    @Autowired
    ObjectMapper json;
    @Autowired
    CrmService crm;
    @Autowired
    AgenteService agente;
    @Autowired
    FollowupRunner runner;
    @Autowired
    EnviadorSimulado enviador;
    @Autowired
    ConfigRepository config;
    @Autowired
    UnidadeRepository unidades;
    @Autowired
    RegraVagaRepository regras;
    @Autowired
    JobRepository jobs;
    @Autowired
    OrdemRepository ordens;

    @BeforeEach
    void preparar() {
        unidades.findAll().forEach(u -> {
            if (u.isAtiva()) {
                u.setAtiva(false);
                unidades.save(u);
            }
        });
        Unidade u = new Unidade();
        u.setNome("Loja Followup");
        u.setEndereco("Rua do Followup, 1");
        u.setAtiva(true);
        Long id = unidades.save(u).getId();
        // só o dia de amanhã tem vaga: os horários são sempre no futuro, em qualquer hora em que o teste rode
        RegraVaga r = new RegraVaga();
        r.setUnidadeId(id);
        r.setDiaSemana(LocalDate.now().plusDays(1).getDayOfWeek().getValue());
        r.setInicio(LocalTime.of(9, 0));
        r.setFim(LocalTime.of(12, 0));
        r.setDuracaoMin(60);
        r.setVagas(10);
        regras.save(r);
        enviador.limpar();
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
        config.save(c);
    }

    // ---------- ajudantes ----------

    private ResultActions dono(MockHttpServletRequestBuilder req, String corpo) throws Exception {
        return mvc.perform(req.with(httpBasic("loja", "senha-teste")).contentType(MediaType.APPLICATION_JSON).content(corpo));
    }

    private JsonNode lido(String url) throws Exception {
        return json.readTree(mvc.perform(get(url).with(httpBasic("loja", "senha-teste"))).andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
    }

    private long fala(String fone, String texto) {
        long c = crm.registrarEntrada(new Entrada(fone, "Cliente " + fone, "wamid." + UUID.randomUUID(), Tipo.TEXTO, texto, null, null, null)).conversa().getId();
        assertTrue(agente.aguardarOcioso(Duration.ofSeconds(15)));
        return c;
    }

    /** Conversa completa até o agendamento no primeiro horário livre. */
    private long reservar(String fone) {
        long c = fala(fone, "Oi, quebrei a tela do meu iPhone 11");
        fala(fone, "a primeira");
        fala(fone, "tem uma linha preta");
        fala(fone, "sim, faz sentido");
        fala(fone, "Maria");
        fala(fone, "o primeiro");
        return c;
    }

    private String todos(String fone) {
        return enviador.enviados().stream().filter(e -> e.para().equals(fone)).map(EnviadorSimulado.Enviado::conteudo).collect(Collectors.joining("\n"));
    }

    private List<FollowupJob> pendentes(long conversaId) {
        return jobs.findByConversaIdOrderByIdDesc(conversaId).stream().filter(j -> j.getStatus() == Status.PENDENTE).toList();
    }

    private FollowupJob job(long conversaId, FollowupJob.Tipo tipo, Status status) {
        return jobs.findByConversaIdOrderByIdDesc(conversaId).stream().filter(j -> j.getTipo() == tipo && j.getStatus() == status).findFirst().orElseThrow();
    }

    private void vencer(FollowupJob j) {
        j.setExecutarEm(LocalDateTime.now().minusMinutes(1));
        jobs.save(j);
    }

    // ---------- lembretes ----------

    @Test
    void agendarCriaLembretesRemarcarRecriaECancelarCancela() throws Exception {
        String f = "5589990020001";
        int ativosAntes = lido("/api/agendamentos").size();
        long c = reservar(f);
        assertEquals(ativosAntes + 1, lido("/api/agendamentos").size());
        var tipos = pendentes(c).stream().map(FollowupJob::getTipo).toList();
        assertTrue(tipos.containsAll(List.of(FollowupJob.Tipo.LEMBRETE_1H, FollowupJob.Tipo.LEMBRETE_10MIN, FollowupJob.Tipo.NO_SHOW_15MIN)), tipos.toString());
        LocalDateTime antes = job(c, FollowupJob.Tipo.LEMBRETE_1H, Status.PENDENTE).getExecutarEm();

        fala(f, "preciso remarcar");
        fala(f, "o primeiro");
        LocalDateTime depois = job(c, FollowupJob.Tipo.LEMBRETE_1H, Status.PENDENTE).getExecutarEm();
        assertTrue(depois.isAfter(antes), "os lembretes acompanharam o novo horário");
        assertTrue(jobs.findByConversaIdOrderByIdDesc(c).stream().anyMatch(j -> j.getStatus() == Status.CANCELADO && "agendamento cancelado ou remarcado".equals(j.getDetalhe())));

        fala(f, "quero cancelar");
        assertTrue(pendentes(c).stream().noneMatch(j -> j.getTipo().lembrete() || j.getTipo() == FollowupJob.Tipo.NO_SHOW_15MIN), "nada de lembrete para horário cancelado");
        assertEquals(ativosAntes, lido("/api/agendamentos").size(), "o horário cancelado voltou a ficar livre");
    }

    @Test
    void reengajamentoNasceComAPerguntaEEncerraQuandoOClienteResponde() throws Exception {
        String f = "5589990020002";
        long c = fala(f, "meu celular não liga");
        var reeng = pendentes(c).stream().filter(j -> j.getTipo().reengajamento()).toList();
        assertEquals(5, reeng.size(), "5 degraus: 5 min, 15 min, 1 h, 1 dia e 3 dias");

        fala(f, "a primeira");
        assertEquals(5, pendentes(c).stream().filter(j -> j.getTipo().reengajamento()).count(), "recomeçou depois da nova pergunta");
        assertTrue(jobs.findByConversaIdOrderByIdDesc(c).stream().filter(j -> j.getStatus() == Status.CANCELADO).count() >= 5, "os antigos foram cancelados");
    }

    // ---------- execução ----------

    @Test
    void textoSaiDentroDaJanelaEModeloForaDelaSoDepoisDeAprovado() throws Exception {
        String f = "5589990020003";
        long c = fala(f, "meu celular não liga");

        vencer(job(c, FollowupJob.Tipo.REENGAJAMENTO_1, Status.PENDENTE));
        runner.executarVencidos();
        assertTrue(todos(f).contains("Conseguiu ver a minha mensagem"));
        assertEquals(Status.ENVIADO, job(c, FollowupJob.Tipo.REENGAJAMENTO_1, Status.ENVIADO).getStatus());

        // degrau 4 exige modelo da Meta; sem aprovação a tarefa falha e a equipe é avisada na conversa
        vencer(job(c, FollowupJob.Tipo.REENGAJAMENTO_4, Status.PENDENTE));
        runner.executarVencidos();
        FollowupJob falhou = job(c, FollowupJob.Tipo.REENGAJAMENTO_4, Status.FALHOU);
        assertTrue(falhou.getDetalhe().contains("não foi aprovado"), falhou.getDetalhe());
        boolean avisou = false;
        for (JsonNode i : lido("/api/conversas/" + c + "/timeline")) if (i.path("texto").asText().contains("Não foi possível enviar o follow-up")) avisou = true;
        assertTrue(avisou);

        dono(put("/api/agente/modelos/reengajamento"), "{\"nomeMeta\":\"reengajamento_v1\"}").andExpect(status().isOk());
        FollowupJob novo = new FollowupJob();
        novo.setConversaId(c);
        novo.setTipo(FollowupJob.Tipo.REENGAJAMENTO_4);
        novo.setExecutarEm(LocalDateTime.now().minusMinutes(1));
        jobs.save(novo);
        runner.executarVencidos();
        assertTrue(enviador.enviados().stream().anyMatch(e -> e.para().equals(f) && e.tipo().equals("modelo") && e.conteudo().startsWith("reengajamento_v1")));
        dono(put("/api/agente/modelos/reengajamento"), "{\"nomeMeta\":\"\"}").andExpect(status().isOk());
    }

    @Test
    void naoEnviaNadaEmModoSombraNemComAAgenteDesligada() throws Exception {
        String f = "5589990020004";
        long c = fala(f, "meu celular não liga");
        enviador.limpar();

        ligar(Modo.SOMBRA, true);
        vencer(job(c, FollowupJob.Tipo.REENGAJAMENTO_1, Status.PENDENTE));
        runner.executarVencidos();
        assertTrue(enviador.enviados().isEmpty());
        assertTrue(job(c, FollowupJob.Tipo.REENGAJAMENTO_1, Status.CANCELADO).getDetalhe().contains("modo sombra"));

        ligar(Modo.AUTOMATICO, false);
        vencer(job(c, FollowupJob.Tipo.REENGAJAMENTO_2, Status.PENDENTE));
        runner.executarVencidos();
        assertTrue(enviador.enviados().isEmpty());
        assertEquals("agente desligada", job(c, FollowupJob.Tipo.REENGAJAMENTO_2, Status.CANCELADO).getDetalhe());
    }

    @Test
    void humanoAssumindoCancelaOReengajamento() throws Exception {
        String f = "5589990020005";
        long c = fala(f, "meu celular não liga");
        dono(put("/api/conversas/" + c + "/aceitar"), "").andExpect(status().isOk());
        enviador.limpar();
        vencer(job(c, FollowupJob.Tipo.REENGAJAMENTO_1, Status.PENDENTE));
        runner.executarVencidos();
        assertTrue(enviador.enviados().isEmpty());
        assertTrue(job(c, FollowupJob.Tipo.REENGAJAMENTO_1, Status.CANCELADO).getDetalhe().contains("equipe"));
    }

    @Test
    void lembreteSaiComOHorarioEFaltaSoDisparaQuemNaoCompareceu() throws Exception {
        String f = "5589990020006";
        long c = reservar(f);
        vencer(job(c, FollowupJob.Tipo.LEMBRETE_1H, Status.PENDENTE));
        runner.executarVencidos();
        assertTrue(todos(f).contains("é hoje às 09:00") && todos(f).contains("Loja Followup"), todos(f));

        // faltou: a OS continua rascunho
        vencer(job(c, FollowupJob.Tipo.NO_SHOW_15MIN, Status.PENDENTE));
        runner.executarVencidos();
        assertTrue(todos(f).contains("aconteceu algo"));
        assertTrue(pendentes(c).stream().anyMatch(j -> j.getTipo() == FollowupJob.Tipo.NO_SHOW_1DIA), "volta a perguntar no dia seguinte");
        boolean alertou = false;
        for (JsonNode i : lido("/api/conversas/" + c + "/timeline")) if (i.path("texto").asText().contains("não apareceu")) alertou = true;
        assertTrue(alertou, "avisa a equipe para ligar");

        // compareceu: a equipe avançou a OS (saiu de rascunho automaticamente pela API)
        String g = "5589990020007";
        long c2 = reservar(g);
        var os = ordens.findAll().stream().filter(o -> o.isRascunho()).reduce((a, b) -> b).orElseThrow();
        dono(put("/api/ordens/" + os.getId() + "/status"), "{\"status\":\"ORCAMENTO\"}").andExpect(status().isOk());
        assertFalse(ordens.findById(os.getId()).orElseThrow().isRascunho(), "avançar a OS deve efetivar o rascunho");
        enviador.limpar();
        vencer(job(c2, FollowupJob.Tipo.NO_SHOW_15MIN, Status.PENDENTE));
        runner.executarVencidos();
        assertFalse(todos(g).contains("aconteceu algo"));
        assertTrue(job(c2, FollowupJob.Tipo.NO_SHOW_15MIN, Status.CANCELADO).getDetalhe().contains("compareceu"));
    }

    // ---------- OS no Kanban e pós-venda ----------

    private String colunaDoCard(long conversaId) throws Exception {
        for (JsonNode col : lido("/api/funis/padrao/quadro").get("colunas")) {
            for (JsonNode c : col.get("cards")) if (c.get("conversaId").asLong() == conversaId) return col.get("nome").asText();
        }
        throw new AssertionError("sem card");
    }

    private double valorDoCard(long conversaId) throws Exception {
        for (JsonNode col : lido("/api/funis/padrao/quadro").get("colunas")) {
            for (JsonNode c : col.get("cards")) if (c.get("conversaId").asLong() == conversaId) return c.get("valor").asDouble();
        }
        throw new AssertionError("sem card");
    }

    @Test
    void ordemAndaECardAndaJuntoERetiradaAgendaOPosVenda() throws Exception {
        long conversa = crm.obterConversa("5589990020008", "Paulo", null).getId();
        long cliente = json.readTree(dono(post("/api/clientes"), "{\"nome\":\"Paulo\",\"whatsapp\":\"89990020008\",\"consentimento\":true}")
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString()).get("id").asLong();
        long aparelho = json.readTree(dono(post("/api/clientes/" + cliente + "/aparelhos"), "{\"marca\":\"Samsung\",\"modelo\":\"A54\"}")
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString()).get("id").asLong();
        long ordem = json.readTree(dono(post("/api/ordens"), "{\"clienteId\":" + cliente + ",\"aparelhoId\":" + aparelho + ",\"defeito\":\"Tela quebrada\"}")
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString()).get("id").asLong();
        long categoria = lido("/api/categorias").get(0).get("id").asLong();
        dono(post("/api/ordens/" + ordem + "/itens"), "{\"descricao\":\"Troca de tela\",\"categoriaId\":" + categoria + ",\"valor\":200.00,\"diasGarantia\":30}").andExpect(status().isCreated());

        dono(put("/api/ordens/" + ordem + "/status"), "{\"status\":\"ORCAMENTO\"}").andExpect(status().isOk());
        assertEquals("Orçamento enviado", colunaDoCard(conversa));
        dono(put("/api/ordens/" + ordem + "/status"), "{\"status\":\"APROVADO\"}").andExpect(status().isOk());
        assertEquals("Na loja / em análise", colunaDoCard(conversa));
        dono(put("/api/ordens/" + ordem + "/status"), "{\"status\":\"PRONTO\"}").andExpect(status().isOk());
        assertEquals("Pronto para retirada", colunaDoCard(conversa));
        dono(put("/api/ordens/" + ordem + "/status"), "{\"status\":\"ENTREGUE\"}").andExpect(status().isOk());
        assertEquals("Retirado / venda fechada", colunaDoCard(conversa));
        assertEquals(200.0, valorDoCard(conversa));

        FollowupJob pos = job(conversa, FollowupJob.Tipo.POS_VENDA, Status.PENDENTE);
        assertTrue(pos.getExecutarEm().isAfter(LocalDateTime.now().plusDays(2)) && pos.getExecutarEm().isBefore(LocalDateTime.now().plusDays(4)));

        // sem modelo aprovado o pós-venda falha com aviso; aprovado, sai o modelo com o link de avaliação
        vencer(pos);
        runner.executarVencidos();
        assertTrue(job(conversa, FollowupJob.Tipo.POS_VENDA, Status.FALHOU).getDetalhe().contains("não foi aprovado"));
        dono(put("/api/agente/modelos/pos_venda"), "{\"nomeMeta\":\"pos_venda_v1\"}").andExpect(status().isOk());
        FollowupJob novo = new FollowupJob();
        novo.setConversaId(conversa);
        novo.setTipo(FollowupJob.Tipo.POS_VENDA);
        novo.setExecutarEm(LocalDateTime.now().minusMinutes(1));
        jobs.save(novo);
        runner.executarVencidos();
        assertTrue(enviador.enviados().stream().anyMatch(e -> e.para().equals("5589990020008") && e.tipo().equals("modelo") && e.conteudo().startsWith("pos_venda_v1")));
        assertEquals("Pós-venda", colunaDoCard(conversa));
        dono(put("/api/agente/modelos/pos_venda"), "{\"nomeMeta\":\"\"}").andExpect(status().isOk());
    }

    @Test
    void ordemDeClienteSemConversaNaoCriaCardNemQuebra() throws Exception {
        long cliente = json.readTree(dono(post("/api/clientes"), "{\"nome\":\"Balcão\",\"whatsapp\":\"89990020099\",\"consentimento\":true}")
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString()).get("id").asLong();
        long aparelho = json.readTree(dono(post("/api/clientes/" + cliente + "/aparelhos"), "{\"marca\":\"Motorola\",\"modelo\":\"G54\"}")
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString()).get("id").asLong();
        long ordem = json.readTree(dono(post("/api/ordens"), "{\"clienteId\":" + cliente + ",\"aparelhoId\":" + aparelho + ",\"defeito\":\"Não carrega\"}")
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString()).get("id").asLong();
        dono(put("/api/ordens/" + ordem + "/status"), "{\"status\":\"ORCAMENTO\"}").andExpect(status().isOk());
    }

    @Test
    void modelosESuasAprovacoesSoParaODono() throws Exception {
        String corpo = "{\"nome\":\"Fulano atd-modelo\",\"login\":\"atd-modelo\",\"papel\":\"ATENDENTE\",\"ativo\":true,\"senha\":\"senha-12345\"}";
        int s = dono(post("/api/usuarios"), corpo).andReturn().getResponse().getStatus();
        assertTrue(s == 201 || s == 409);
        var atd = httpBasic("atd-modelo", "senha-12345");
        mvc.perform(get("/api/agente/modelos").with(atd)).andExpect(status().isForbidden());
        mvc.perform(put("/api/agente/modelos/reengajamento").with(atd).contentType(MediaType.APPLICATION_JSON).content("{\"nomeMeta\":\"x\"}")).andExpect(status().isForbidden());
        JsonNode lista = lido("/api/agente/modelos");
        assertTrue(lista.size() >= 5);
        dono(put("/api/agente/modelos/nao_existe"), "{\"nomeMeta\":\"x\"}").andExpect(status().isNotFound());
    }

    @Test
    void pilotoEmHorarioComercialCancelaComercialMasEnviaTransacional() {
        String foneAgenda = "5589990020015";
        String foneComercial = "5589990020016";
        long cAgenda = reservar(foneAgenda);
        long cComercial = fala(foneComercial, "meu celular não liga");

        // garante abertoAgora() == true em qualquer horário em que o teste rodar
        Long unidadeAtiva = unidades.findAll().stream().filter(Unidade::isAtiva).findFirst().orElseThrow().getId();
        RegraVaga hoje = new RegraVaga();
        hoje.setUnidadeId(unidadeAtiva);
        hoje.setDiaSemana(LocalDate.now(java.time.ZoneId.of("America/Sao_Paulo")).getDayOfWeek().getValue());
        hoje.setInicio(LocalTime.of(0, 0));
        hoje.setFim(LocalTime.of(23, 59));
        hoje.setDuracaoMin(60);
        hoje.setVagas(10);
        regras.save(hoje);

        ConfigAgente cfg = config.findById(1L).orElseGet(ConfigAgente::new);
        cfg.setAtiva(true);
        cfg.setModo(Modo.PILOTO);
        cfg.setPilotoForaDoHorario(true);
        config.save(cfg);

        enviador.limpar();
        vencer(job(cComercial, FollowupJob.Tipo.REENGAJAMENTO_1, Status.PENDENTE));
        vencer(job(cAgenda, FollowupJob.Tipo.LEMBRETE_1H, Status.PENDENTE));
        runner.executarVencidos();

        assertEquals("piloto em horário comercial", job(cComercial, FollowupJob.Tipo.REENGAJAMENTO_1, Status.CANCELADO).getDetalhe());
        assertEquals(Status.ENVIADO, job(cAgenda, FollowupJob.Tipo.LEMBRETE_1H, Status.ENVIADO).getStatus());
        assertTrue(todos(foneAgenda).contains("diagnóstico"), "lembrete transacional deve sair mesmo no piloto em horário comercial");
    }
}
