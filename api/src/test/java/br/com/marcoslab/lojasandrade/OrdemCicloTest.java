package br.com.marcoslab.lojasandrade;

import br.com.marcoslab.lojasandrade.followup.FollowupJob;
import br.com.marcoslab.lojasandrade.followup.FollowupRepos.JobRepository;
import br.com.marcoslab.lojasandrade.ordem.OrdemCicloService;
import br.com.marcoslab.lojasandrade.ordem.OrdemMensagens;
import br.com.marcoslab.lojasandrade.ordem.OrdemServico;
import br.com.marcoslab.lojasandrade.ordem.OrdemServico.Status;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import java.util.List;
import java.util.concurrent.atomic.AtomicInteger;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.httpBasic;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Ciclo completo da OS (spec 006): orçamento em opções, link do cliente, situações, entrega, recibo, esquecido, pagamento e nota. */
@SpringBootTest
@AutoConfigureMockMvc
class OrdemCicloTest {

    static final AtomicInteger SEQ = new AtomicInteger(100);
    static final byte[] PNG = {(byte) 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A, 0, 0, 0, 0};

    @Autowired
    MockMvc mvc;
    @Autowired
    ObjectMapper json;
    @Autowired
    JobRepository jobs;
    @Autowired
    OrdemMensagens mensagens;

    private ResultActions dono(MockHttpServletRequestBuilder req, String corpo) throws Exception {
        return mvc.perform(req.with(httpBasic("loja", "senha-teste")).contentType(MediaType.APPLICATION_JSON).content(corpo));
    }

    private JsonNode ok(MockHttpServletRequestBuilder req, String corpo) throws Exception {
        return json.readTree(dono(req, corpo).andExpect(status().is2xxSuccessful()).andReturn().getResponse().getContentAsString());
    }

    private JsonNode ler(String url) throws Exception {
        return json.readTree(mvc.perform(get(url).with(httpBasic("loja", "senha-teste"))).andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
    }

    private JsonNode publico(String url) throws Exception {
        return json.readTree(mvc.perform(get(url)).andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
    }

    /** Cenário: unidade com 5 telas em estoque, serviço de R$ 80 e uma OS aberta. */
    record Cenario(long ordem, long cliente, long unidade, long tela, long servico) {
    }

    private Cenario cenario() throws Exception {
        int n = SEQ.incrementAndGet();
        long unidade = ok(post("/api/unidades"), "{\"nome\":\"Loja Ciclo " + n + "\",\"endereco\":\"Rua " + n + "\",\"ativa\":true}").get("id").asLong();
        long categoria = ler("/api/categorias").get(0).get("id").asLong();
        long tela = ok(post("/api/produtos"), "{\"nome\":\"Tela ciclo " + n + "\",\"categoriaId\":" + categoria + ",\"preco\":220.00,\"ativo\":true,\"publicado\":false}").get("id").asLong();
        ok(put("/api/estoque"), "{\"produtoId\":" + tela + ",\"unidadeId\":" + unidade + ",\"quantidade\":5}");
        long servico = ok(post("/api/servicos"), "{\"nome\":\"Troca de tela " + n + "\",\"preco\":80.00,\"prazoDias\":1,\"garantiaDias\":90,\"ativo\":true}").get("id").asLong();
        long cliente = ok(post("/api/clientes"), "{\"nome\":\"Maria Ciclo\",\"whatsapp\":\"8997770" + String.format("%04d", n) + "\",\"consentimento\":true}").get("id").asLong();
        long aparelho = ok(post("/api/clientes/" + cliente + "/aparelhos"), "{\"marca\":\"Apple\",\"modelo\":\"iPhone 13\"}").get("id").asLong();
        long ordem = ok(post("/api/ordens"), "{\"clienteId\":" + cliente + ",\"aparelhoId\":" + aparelho + ",\"defeito\":\"Tela quebrada\",\"unidadeId\":" + unidade + "}").get("id").asLong();
        return new Cenario(ordem, cliente, unidade, tela, servico);
    }

    private JsonNode duasOpcoes(Cenario c) throws Exception {
        String item = "{\"tipo\":\"PECA\",\"produtoId\":" + c.tela() + ",\"quantidade\":1},{\"tipo\":\"SERVICO\",\"servicoId\":" + c.servico() + ",\"quantidade\":1}";
        return ok(put("/api/ordens/" + c.ordem() + "/opcoes"), "[{\"nome\":\"Tela original\",\"prazoDias\":2,\"garantiaDias\":180,\"itens\":[{\"tipo\":\"PECA\",\"produtoId\":"
                + c.tela() + ",\"quantidade\":1,\"valorUnitario\":400.00},{\"tipo\":\"SERVICO\",\"servicoId\":" + c.servico() + ",\"quantidade\":1}]},"
                + "{\"nome\":\"Tela compatível\",\"prazoDias\":1,\"garantiaDias\":90,\"itens\":[" + item + "]}]");
    }

    private String codigo(long ordem) throws Exception {
        String link = ler("/api/ordens/" + ordem).get("linkPublico").asText();
        return link.substring(link.lastIndexOf('/') + 1);
    }

    private List<FollowupJob> jobsDa(long ordem) {
        return jobs.findAll().stream().filter(j -> j.getOrdemId() != null && j.getOrdemId() == ordem).toList();
    }

    // ---------- US1: opções, totais, fotos ----------

    @Test
    void opcoesSomamPecaEServicoECopiamDoCadastro() throws Exception {
        Cenario c = cenario();
        JsonNode d = duasOpcoes(c);
        assertEquals("ORCAMENTO", d.get("ordem").get("status").asText());
        assertEquals(480.00, d.get("opcoes").get(0).get("total").asDouble(), 0.001, "valor da peça editado + serviço do cadastro");
        assertEquals(300.00, d.get("opcoes").get(1).get("total").asDouble(), 0.001);
        assertEquals("Troca de tela " + (SEQ.get()), d.get("opcoes").get(1).get("itens").get(1).get("descricao").asText());
        assertTrue(d.get("condicoes").asText().contains("90 dias"));
    }

    @Test
    void orcamentoNaoMudaDepoisDeAprovado() throws Exception {
        Cenario c = cenario();
        JsonNode d = duasOpcoes(c);
        ok(post("/api/ordens/" + c.ordem() + "/decisao"), "{\"opcaoId\":" + d.get("opcoes").get(1).get("id").asLong() + ",\"aprovar\":true}");
        dono(put("/api/ordens/" + c.ordem() + "/opcoes"), "[{\"nome\":\"X\",\"prazoDias\":1,\"garantiaDias\":1,\"itens\":[{\"tipo\":\"SERVICO\",\"servicoId\":"
                + c.servico() + ",\"quantidade\":1}]}]").andExpect(status().isConflict());
    }

    @Test
    void fotosAceitamSoImagemEOLinkPublicoSoVeAsDaPropriaOs() throws Exception {
        Cenario c = cenario();
        Cenario outra = cenario();
        String foto = mvc.perform(multipart("/api/ordens/" + c.ordem() + "/fotos").file(new MockMultipartFile("arquivo", "a.png", "image/png", PNG))
                .param("tipo", "ENTRADA").with(httpBasic("loja", "senha-teste"))).andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        long fotoId = json.readTree(foto).get("id").asLong();
        mvc.perform(multipart("/api/ordens/" + c.ordem() + "/fotos").file(new MockMultipartFile("arquivo", "a.txt", "text/plain", "não é foto".getBytes()))
                .param("tipo", "ENTRADA").with(httpBasic("loja", "senha-teste"))).andExpect(status().isBadRequest());
        mvc.perform(get("/api/publico/os/" + codigo(c.ordem()) + "/fotos/" + fotoId)).andExpect(status().isOk());
        mvc.perform(get("/api/publico/os/" + codigo(outra.ordem()) + "/fotos/" + fotoId)).andExpect(status().isNotFound());

        String fotoSaida = mvc.perform(multipart("/api/ordens/" + c.ordem() + "/fotos").file(new MockMultipartFile("arquivo", "s.png", "image/png", PNG))
                .param("tipo", "SAIDA").with(httpBasic("loja", "senha-teste"))).andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        long fotoSaidaId = json.readTree(fotoSaida).get("id").asLong();
        mvc.perform(get("/api/publico/os/" + codigo(c.ordem()) + "/fotos/" + fotoSaidaId)).andExpect(status().isNotFound());
    }

    @Test
    void soODonoCadastraServico() throws Exception {
        mvc.perform(post("/api/servicos").contentType(MediaType.APPLICATION_JSON).content("{\"nome\":\"Sem login\",\"preco\":1}"))
                .andExpect(status().isUnauthorized());
    }

    // ---------- US2: link do cliente ----------

    @Test
    void clienteAprovaPeloLinkUmaVezSoEAMensagemComOLinkFicaNaFila() throws Exception {
        Cenario c = cenario();
        JsonNode d = duasOpcoes(c);
        ok(post("/api/ordens/" + c.ordem() + "/enviar-aprovacao"), "");
        assertTrue(jobsDa(c.ordem()).stream().anyMatch(j -> j.getTipo() == FollowupJob.Tipo.ORCAMENTO_ENVIADO));
        String cod = codigo(c.ordem());

        JsonNode antes = publico("/api/publico/os/" + cod);
        assertTrue(antes.get("podeDecidir").asBoolean());
        assertEquals(2, antes.get("opcoes").size());
        assertFalse(antes.toString().contains("8997770"), "o link não mostra o telefone");
        String msg = mensagens.para("ORCAMENTO_ENVIADO", c.ordem(), "Maria").orElseThrow().texto();
        assertTrue(msg.contains("/os/" + cod) && msg.contains("iPhone 13"));

        long compat = d.get("opcoes").get(1).get("id").asLong();
        JsonNode depois = json.readTree(mvc.perform(post("/api/publico/os/" + cod + "/decisao").contentType(MediaType.APPLICATION_JSON)
                .content("{\"opcaoId\":" + compat + ",\"aprovar\":true}")).andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
        assertEquals("APROVADO", depois.get("situacao").asText());
        assertFalse(depois.get("podeDecidir").asBoolean());
        assertEquals(1, depois.get("opcoes").size(), "depois de aprovar só aparece a escolhida");
        assertEquals(300.00, ler("/api/ordens/" + c.ordem()).get("ordem").get("total").asDouble(), 0.001);

        mvc.perform(post("/api/publico/os/" + cod + "/decisao").contentType(MediaType.APPLICATION_JSON)
                .content("{\"opcaoId\":" + compat + ",\"aprovar\":false}")).andExpect(status().isConflict());
    }

    @Test
    void recusaPeloLinkELinkAdulteradoNaoMostraNada() throws Exception {
        Cenario c = cenario();
        duasOpcoes(c);
        ok(post("/api/ordens/" + c.ordem() + "/enviar-aprovacao"), "");
        mvc.perform(post("/api/publico/os/" + codigo(c.ordem()) + "/decisao").contentType(MediaType.APPLICATION_JSON).content("{\"aprovar\":false}"))
                .andExpect(status().isOk());
        assertEquals("RECUSADO", ler("/api/ordens/" + c.ordem()).get("ordem").get("status").asText());
        mvc.perform(get("/api/publico/os/AAAAAAAAAAAAAAAAAAAAAA")).andExpect(status().isNotFound());
        mvc.perform(get("/api/publico/os/" + c.ordem())).andExpect(status().isNotFound());
    }

    // ---------- US3, US4, US5: situações, entrega, recibo, esquecido ----------

    @Test
    void prontoAgendaAvisosEEntregaBaixaEstoqueLancaFinanceiroGeraReciboECancelaOsEsquecidos() throws Exception {
        Cenario c = cenario();
        JsonNode d = duasOpcoes(c);
        ok(post("/api/ordens/" + c.ordem() + "/decisao"), "{\"opcaoId\":" + d.get("opcoes").get(1).get("id").asLong() + ",\"aprovar\":true}");
        ok(put("/api/ordens/" + c.ordem() + "/status"), "{\"status\":\"EM_CONSERTO\"}");
        dono(put("/api/ordens/" + c.ordem() + "/status"), "{\"status\":\"RECEBIDO\"}").andExpect(status().isConflict());
        ok(put("/api/ordens/" + c.ordem() + "/status"), "{\"status\":\"PRONTO\"}");
        assertEquals(4, jobsDa(c.ordem()).stream().filter(j -> j.getTipo().daOrdem() && j.getTipo() != FollowupJob.Tipo.ORCAMENTO_ENVIADO).count(),
                "pronto + esquecido 3, 7 e 30 dias");
        assertTrue(mensagens.para("OS_PRONTA", c.ordem(), "Maria").orElseThrow().texto().contains("pronto para retirada"));

        dono(post("/api/ordens/" + c.ordem() + "/entregar"), "{\"formaPagamento\":\"BOLETO\"}").andExpect(status().isBadRequest());
        JsonNode e = ok(post("/api/ordens/" + c.ordem() + "/entregar"), "{\"formaPagamento\":\"PIX\"}");
        assertEquals("ENTREGUE", e.get("ordem").get("status").asText());
        assertEquals("PIX", e.get("formaPagamento").asText());

        JsonNode estoque = ler("/api/estoque?unidadeId=" + c.unidade());
        assertEquals(4, estoque.get(0).get("quantidade").asInt(), "a peça da opção aprovada saiu do estoque");
        boolean lancou = false;
        for (JsonNode l : ler("/api/financeiro/lancamentos?mes=" + java.time.YearMonth.now())) {
            if (l.get("origem").asText().equals("ORDEM") && l.get("origemId").asLong() == c.ordem()) {
                lancou = l.get("descricao").asText().contains("(Pix)") && l.get("valor").asDouble() == 300.00;
            }
        }
        assertTrue(lancou, "entrada no financeiro com a forma de pagamento");
        assertTrue(jobsDa(c.ordem()).stream().filter(j -> j.getTipo().name().startsWith("ESQUECIDO"))
                .allMatch(j -> j.getStatus() == FollowupJob.Status.CANCELADO), "retirou: nenhum aviso de esquecido sai");

        String link = e.get("linkRecibo").asText();
        JsonNode recibo = publico("/api/publico/recibo/" + link.substring(link.lastIndexOf('/') + 1));
        assertEquals("OS", recibo.get("tipo").asText());
        assertEquals("Pix", recibo.get("formaPagamento").asText());
        assertEquals("Maria", recibo.get("cliente").asText(), "só o primeiro nome");
        assertEquals(300.00, recibo.get("total").asDouble(), 0.001);
    }

    @Test
    void entregaSemEstoqueSuficienteNaoDeixaNegativoEAvisa() throws Exception {
        Cenario c = cenario();
        ok(put("/api/estoque"), "{\"produtoId\":" + c.tela() + ",\"unidadeId\":" + c.unidade() + ",\"quantidade\":0}");
        JsonNode d = duasOpcoes(c);
        ok(post("/api/ordens/" + c.ordem() + "/decisao"), "{\"opcaoId\":" + d.get("opcoes").get(1).get("id").asLong() + ",\"aprovar\":true}");
        ok(put("/api/ordens/" + c.ordem() + "/status"), "{\"status\":\"PRONTO\"}");
        JsonNode e = ok(post("/api/ordens/" + c.ordem() + "/entregar"), "{\"formaPagamento\":\"DINHEIRO\"}");
        assertEquals(0, ler("/api/estoque?unidadeId=" + c.unidade()).get(0).get("quantidade").asInt());
        assertTrue(e.get("eventos").toString().contains("Estoque não tinha"));
    }

    @Test
    void vendaDoBalcaoTambemTemRecibo() throws Exception {
        Cenario c = cenario();
        JsonNode v = ok(post("/api/vendas"), "{\"formaPagamento\":\"PIX\",\"unidadeId\":" + c.unidade() + ",\"clienteId\":" + c.cliente()
                + ",\"itens\":[{\"produtoId\":" + c.tela() + ",\"qtd\":1,\"diasGarantia\":0}]}");
        JsonNode r = publico("/api/publico/recibo/" + v.get("codigoRecibo").asText());
        assertEquals("VENDA", r.get("tipo").asText());
        assertEquals(1, r.get("itens").size());
    }

    // ---------- US6: pagamento e nota simulados ----------

    @Test
    void linkDePagamentoENotaSaoSimuladosSemProvedor() throws Exception {
        Cenario c = cenario();
        JsonNode d = duasOpcoes(c);
        ok(post("/api/ordens/" + c.ordem() + "/decisao"), "{\"opcaoId\":" + d.get("opcoes").get(0).get("id").asLong() + ",\"aprovar\":true}");
        JsonNode link = ok(post("/api/ordens/" + c.ordem() + "/link-pagamento"), "");
        assertEquals("SIMULADO", link.get("provedor").asText());
        dono(post("/api/ordens/" + c.ordem() + "/nota"), "").andExpect(status().isConflict());
        ok(put("/api/ordens/" + c.ordem() + "/status"), "{\"status\":\"PRONTO\"}");
        ok(post("/api/ordens/" + c.ordem() + "/entregar"), "{\"formaPagamento\":\"LINK\"}");
        assertEquals("SIMULADA", ok(post("/api/ordens/" + c.ordem() + "/nota"), "").get("situacao").asText());
    }

    // ---------- US7: indicadores ----------

    @Test
    void dashboardContaEnviadosEAprovados() throws Exception {
        JsonNode antes = ler("/api/painel/assistencia");
        Cenario c = cenario();
        JsonNode d = duasOpcoes(c);
        ok(post("/api/ordens/" + c.ordem() + "/enviar-aprovacao"), "");
        ok(post("/api/ordens/" + c.ordem() + "/decisao"), "{\"opcaoId\":" + d.get("opcoes").get(0).get("id").asLong() + ",\"aprovar\":true}");
        JsonNode depois = ler("/api/painel/assistencia");
        assertEquals(antes.get("orcamentosEnviados").asLong() + 1, depois.get("orcamentosEnviados").asLong());
        assertEquals(antes.get("aprovados").asLong() + 1, depois.get("aprovados").asLong());
    }

    // ---------- página da OS: desconto, dados e previsão ----------

    @Test
    void descontoSaiDoTotalENaoPassaDoValorDoItem() throws Exception {
        Cenario c = cenario();
        JsonNode d = ok(put("/api/ordens/" + c.ordem() + "/opcoes"), "[{\"nome\":\"Tela\",\"explicacao\":\"peça original\",\"prazoDias\":2,\"garantiaDias\":90,"
                + "\"itens\":[{\"tipo\":\"PECA\",\"produtoId\":" + c.tela() + ",\"quantidade\":1,\"desconto\":20.00}]}]");
        assertEquals(200.00, d.get("opcoes").get(0).get("total").asDouble(), 0.001);
        assertEquals("peça original", d.get("opcoes").get(0).get("explicacao").asText());
        dono(put("/api/ordens/" + c.ordem() + "/opcoes"), "[{\"nome\":\"Tela\",\"prazoDias\":2,\"garantiaDias\":90,"
                + "\"itens\":[{\"tipo\":\"PECA\",\"produtoId\":" + c.tela() + ",\"quantidade\":1,\"desconto\":500.00}]}]").andExpect(status().isBadRequest());
    }

    @Test
    void dadosDaPaginaEPrevisaoEmDiasUteisDepoisDaAprovacao() throws Exception {
        Cenario c = cenario();
        JsonNode d = ok(put("/api/ordens/" + c.ordem() + "/dados"), "{\"tecnico\":\"Lucas\",\"numeroSerie\":\"IMEI123\",\"defeito\":\"Tela trincada\","
                + "\"observacoes\":\"com capa; sem chip\"}");
        assertEquals("Lucas", d.get("dados").get("tecnico").asText());
        assertEquals("com capa; sem chip", d.get("dados").get("observacoes").asText());
        assertEquals("Tela trincada", d.get("ordem").get("defeito").asText());
        assertTrue(d.get("dados").get("dataPrevista").isNull());
        JsonNode o = duasOpcoes(c);
        JsonNode aprovada = ok(post("/api/ordens/" + c.ordem() + "/decisao"), "{\"opcaoId\":" + o.get("opcoes").get(0).get("id").asLong() + ",\"aprovar\":true}");
        assertEquals(OrdemServico.somarDiasUteis(java.time.LocalDate.now(), 2).toString(), aprovada.get("dados").get("dataPrevista").asText());
    }

    @Test
    void listaTrazPrevisaoEResponsavelEAvisoDeRetiradaSoParaPronto() throws Exception {
        Cenario c = cenario();
        ok(put("/api/ordens/" + c.ordem() + "/dados"), "{\"tecnico\":\"Lucas\",\"defeito\":\"Tela\"}");
        JsonNode o = duasOpcoes(c);
        dono(post("/api/ordens/" + c.ordem() + "/avisar-retirada"), "").andExpect(status().isConflict());
        ok(post("/api/ordens/" + c.ordem() + "/decisao"), "{\"opcaoId\":" + o.get("opcoes").get(1).get("id").asLong() + ",\"aprovar\":true}");
        JsonNode daLista = null;
        for (JsonNode x : ler("/api/ordens")) if (x.get("id").asLong() == c.ordem()) daLista = x;
        assertEquals("Lucas", daLista.get("tecnico").asText());
        assertEquals(OrdemServico.somarDiasUteis(java.time.LocalDate.now(), 1).toString(), daLista.get("dataPrevista").asText());
        ok(put("/api/ordens/" + c.ordem() + "/status"), "{\"status\":\"PRONTO\"}");
        long antes = jobsDa(c.ordem()).size();
        dono(post("/api/ordens/" + c.ordem() + "/avisar-retirada"), "").andExpect(status().isNoContent());
        assertEquals(antes + 1, jobsDa(c.ordem()).size(), "o lembrete entrou na fila para sair agora");
    }

    @Test
    void diasUteisPulamOFimDeSemana() {
        java.time.LocalDate sexta = java.time.LocalDate.of(2026, 12, 18);
        assertEquals(java.time.LocalDate.of(2026, 12, 21), OrdemServico.somarDiasUteis(sexta, 1));
        assertEquals(java.time.LocalDate.of(2026, 12, 25), OrdemServico.somarDiasUteis(sexta, 5));
        assertEquals(sexta, OrdemServico.somarDiasUteis(sexta, 0));
    }

    // ---------- regras puras ----------

    @Test
    void tabelaDeTransicoes() {
        assertTrue(OrdemServico.podeIr(Status.AGUARDANDO_APROVACAO, Status.RECUSADO));
        assertTrue(OrdemServico.podeIr(Status.RECUSADO, Status.ORCAMENTO));
        assertFalse(OrdemServico.podeIr(Status.RECEBIDO, Status.PRONTO));
        assertFalse(OrdemServico.podeIr(Status.ENTREGUE, Status.PRONTO));
        assertEquals("Pix", OrdemCicloService.rotuloPagamento("PIX"));
    }

    @Test
    void entregarDuasVezesDa409ENaoDuplicaEstoqueCaixaNemGarantia() throws Exception {
        Cenario c = cenario();
        JsonNode d = duasOpcoes(c);
        ok(post("/api/ordens/" + c.ordem() + "/decisao"), "{\"opcaoId\":" + d.get("opcoes").get(1).get("id").asLong() + ",\"aprovar\":true}");
        ok(put("/api/ordens/" + c.ordem() + "/status"), "{\"status\":\"PRONTO\"}");

        ok(post("/api/ordens/" + c.ordem() + "/entregar"), "{\"formaPagamento\":\"PIX\"}");
        dono(post("/api/ordens/" + c.ordem() + "/entregar"), "{\"formaPagamento\":\"PIX\"}").andExpect(status().isConflict());

        assertEquals(4, ler("/api/estoque?unidadeId=" + c.unidade()).get(0).get("quantidade").asInt(), "peça baixada só uma vez");
        int entradas = 0;
        for (JsonNode l : ler("/api/financeiro/lancamentos?mes=" + java.time.YearMonth.now(java.time.ZoneId.of("America/Sao_Paulo")))) {
            if ("ORDEM".equals(l.get("origem").asText()) && l.get("origemId").asLong() == c.ordem()) entradas++;
        }
        assertEquals(1, entradas, "entrada no financeiro registrada só uma vez");
        assertEquals(2, ler("/api/garantias?clienteId=" + c.cliente()).size(), "2 itens na opção aprovada = 2 garantias (sem duplicar)");
    }

    @Test
    void entregaComMuitosItensSemEstoqueTruncaEventoEm300Caracteres() throws Exception {
        Cenario c = cenario();
        long categoria = ler("/api/categorias").get(0).get("id").asLong();
        StringBuilder itensJson = new StringBuilder();
        for (int i = 0; i < 6; i++) {
            String nomeLongo = "Peça com descrição bem comprida número " + i + " para estourar o limite de 300 caracteres";
            long pid = ok(post("/api/produtos"), "{\"nome\":\"" + nomeLongo + "\",\"categoriaId\":" + categoria + ",\"preco\":50.00,\"ativo\":true,\"publicado\":false}").get("id").asLong();
            ok(put("/api/estoque"), "{\"produtoId\":" + pid + ",\"unidadeId\":" + c.unidade() + ",\"quantidade\":0}");
            if (i > 0) itensJson.append(',');
            itensJson.append("{\"tipo\":\"PECA\",\"produtoId\":").append(pid).append(",\"quantidade\":1}");
        }
        JsonNode d = ok(put("/api/ordens/" + c.ordem() + "/opcoes"), "[{\"nome\":\"Completa\",\"prazoDias\":1,\"garantiaDias\":90,\"itens\":[" + itensJson + "]}]");
        ok(post("/api/ordens/" + c.ordem() + "/decisao"), "{\"opcaoId\":" + d.get("opcoes").get(0).get("id").asLong() + ",\"aprovar\":true}");
        ok(put("/api/ordens/" + c.ordem() + "/status"), "{\"status\":\"PRONTO\"}");

        JsonNode entregue = ok(post("/api/ordens/" + c.ordem() + "/entregar"), "{\"formaPagamento\":\"DINHEIRO\"}");
        String textoEvento = null;
        for (JsonNode ev : entregue.get("eventos")) {
            if ("ESTOQUE_INSUFICIENTE".equals(ev.get("tipo").asText())) textoEvento = ev.get("texto").asText();
        }
        assertTrue(textoEvento != null && textoEvento.length() == 300 && textoEvento.endsWith("…"), "evento truncado em 300 chars com …: " + textoEvento);
    }

    @Test
    void dashboardIgnoraVendasCanceladasNoFaturamentoETicket() throws Exception {
        JsonNode antes = ler("/api/painel/assistencia");
        long cat = ler("/api/categorias").get(0).get("id").asLong();
        long prod = ok(post("/api/produtos"), "{\"nome\":\"Item Dash Cancela\",\"categoriaId\":" + cat + ",\"preco\":250.00,\"ativo\":true,\"publicado\":false}").get("id").asLong();
        long vendaId = ok(post("/api/vendas"), "{\"formaPagamento\":\"PIX\",\"itens\":[{\"produtoId\":" + prod + ",\"qtd\":1,\"diasGarantia\":0}]}").get("id").asLong();
        ok(post("/api/vendas/" + vendaId + "/cancelar"), "{\"motivo\":\"Cancelamento teste dashboard\"}");

        JsonNode depois = ler("/api/painel/assistencia");
        assertEquals(0, antes.get("faturamentoVendas").decimalValue().compareTo(depois.get("faturamentoVendas").decimalValue()), "venda cancelada não soma no faturamento");
        assertEquals(0, antes.get("ticketMedio").decimalValue().compareTo(depois.get("ticketMedio").decimalValue()), "venda cancelada não entra no ticket médio");
    }
}
