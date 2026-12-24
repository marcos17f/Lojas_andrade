package br.com.marcoslab.lojasandrade.agente;

import br.com.marcoslab.lojasandrade.agente.Llm.PedidoExtracao;
import br.com.marcoslab.lojasandrade.agente.Roteiro.AgendadoInfo;
import br.com.marcoslab.lojasandrade.agente.Roteiro.Config;
import br.com.marcoslab.lojasandrade.agente.Roteiro.Decisao;
import br.com.marcoslab.lojasandrade.agente.Roteiro.Estado;
import br.com.marcoslab.lojasandrade.agente.Roteiro.GarantiaInfo;
import br.com.marcoslab.lojasandrade.agente.Roteiro.MidiaInfo;
import br.com.marcoslab.lojasandrade.agente.Roteiro.OrcamentoInfo;
import br.com.marcoslab.lojasandrade.agente.Roteiro.Passo;
import br.com.marcoslab.lojasandrade.agente.Roteiro.ProdutoInfo;
import br.com.marcoslab.lojasandrade.agente.Roteiro.UnidadeInfo;
import br.com.marcoslab.lojasandrade.erro.Erros;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * Bateria de conversas do roteiro (spec 004): cada teste conversa com a agente usando o modelo simulado, ferramentas de mentira e
 * relógio fixo (segunda, 21/12/2026, 09:30). Nenhum Spring, nenhum banco.
 */
class RoteiroTest {

    static final LocalDateTime AGORA = LocalDateTime.of(2026, 12, 21, 9, 30);
    static final LocalDateTime U1_A = LocalDateTime.of(2026, 12, 22, 10, 0);
    static final LocalDateTime U1_B = LocalDateTime.of(2026, 12, 22, 11, 0);
    static final LocalDateTime U2_A = LocalDateTime.of(2026, 12, 22, 15, 0);
    static final LocalDateTime U2_B = LocalDateTime.of(2026, 12, 22, 16, 0);
    static final LocalDateTime EXTRA_VALIDA = LocalDateTime.of(2026, 12, 22, 14, 0);

    /** Ferramentas de mentira: duas lojas, vagas fixas, tudo configurável pelo teste. */
    static class Fake implements Roteiro.Ferramentas {
        List<UnidadeInfo> unidades = List.of(
                new UnidadeInfo(1L, "Loja Centro", "Praça 7 de Setembro, 100", "ao lado da clínica", "estacionamento na rua", "https://maps.exemplo/centro"),
                new UnidadeInfo(2L, "Loja Norte", "Rua Eloi Ferreira, 50", null, null, null));
        boolean aberto = true;
        boolean semVagas;
        Optional<String> kb = Optional.empty();
        List<ProdutoInfo> produtos = List.of();
        List<OrcamentoInfo> orcamentos = List.of();
        List<MidiaInfo> prova = List.of(new MidiaInfo("https://exemplo.test/aval1.jpg", null));
        List<MidiaInfo> fachada = List.of(new MidiaInfo("https://exemplo.test/fachada.jpg", null));
        final List<LocalDateTime> agendados = new ArrayList<>();
        final List<Long> cancelados = new ArrayList<>();
        final List<LocalDateTime> remarcados = new ArrayList<>();
        List<GarantiaInfo> garantias = List.of();

        @Override
        public List<UnidadeInfo> unidades() {
            return unidades;
        }

        @Override
        public List<LocalDateTime> vagas(Long id, int n) {
            if (semVagas) return List.of();
            return id == 1L ? List.of(U1_A, U1_B) : List.of(U2_A, U2_B);
        }

        @Override
        public boolean temVaga(Long id, LocalDateTime t) {
            if (semVagas) return false;
            return vagas(id, 2).contains(t) || t.equals(EXTRA_VALIDA);
        }

        @Override
        public AgendadoInfo agendar(Long id, String nome, String whatsapp, String marca, String modelo, String defeito, LocalDateTime inicio) {
            if (!temVaga(id, inicio)) throw new Erros.Conflito("sem vaga");
            agendados.add(inicio);
            return new AgendadoInfo(77L, "OS-00077");
        }

        @Override
        public void cancelar(Long agendamentoId) {
            cancelados.add(agendamentoId);
        }

        @Override
        public void remarcar(Long agendamentoId, LocalDateTime novo) {
            remarcados.add(novo);
        }

        @Override
        public List<GarantiaInfo> garantias(String whatsapp) {
            return garantias;
        }

        @Override
        public Optional<OrcamentoInfo> orcar(String servico, String modelo, Long id) {
            return orcamentos.stream().filter(o -> o.servico().equalsIgnoreCase(servico) && o.observacao() != null && modelo.toLowerCase().contains(o.observacao().toLowerCase())).findFirst();
        }

        @Override
        public Optional<String> conhecimento(String defeito) {
            return kb;
        }

        @Override
        public List<MidiaInfo> provaSocial(Long id) {
            return prova;
        }

        @Override
        public List<MidiaInfo> fachada(Long id) {
            return fachada;
        }

        @Override
        public List<MidiaInfo> mapa(Long id) {
            return List.of();
        }

        @Override
        public boolean abertoAgora() {
            return aberto;
        }

        String funcionamento = "segunda a sexta, das 8h às 12h e das 14h às 18h; sábado, das 8h às 12h";

        @Override
        public String funcionamento() {
            return funcionamento;
        }

        @Override
        public List<ProdutoInfo> produtos(String consulta) {
            return produtos;
        }

        @Override
        public LocalDateTime agora() {
            return AGORA;
        }
    }

    /** Uma conversa: cada {@code diz} é uma mensagem do cliente. */
    static class Sim {
        final Estado e = new Estado();
        final Fake f;
        final Config cfg;
        final LlmSimulado llm = new LlmSimulado();
        final List<String> textos = new ArrayList<>();
        Decisao ultima;

        /** Nome do perfil do WhatsApp; null = perfil sem nome (a agente pergunta). */
        String perfil = "Maria Teste";

        Sim(Fake f, Config cfg) {
            this.f = f;
            this.cfg = cfg;
        }

        Sim semNomeNoPerfil() {
            perfil = null;
            return this;
        }

        Decisao diz(String msg) {
            if (e.nome == null && !e.saudou) {
                e.nome = Roteiro.primeiroNome(perfil);
                e.apresentou = e.nome != null;
            }
            List<String> lojas = f.unidades().stream().map(UnidadeInfo::nome).toList();
            var x = llm.extrair(new PedidoExtracao(msg, Roteiro.passoParaIa(e), lojas, e.horarios, List.of())).extracao();
            ultima = Roteiro.decidir(e, x, "5589999990000", cfg, f);
            ultima.saidas().stream().filter(s -> !s.ehImagem()).forEach(s -> textos.add(s.texto()));
            return ultima;
        }

        String texto() {
            return ultima.saidas().stream().filter(s -> !s.ehImagem()).map(Roteiro.Saida::texto).collect(Collectors.joining("\n"));
        }

        boolean fez(String tipo, String a) {
            return ultima.acoes().stream().anyMatch(x -> x.tipo().equals(tipo) && a.equals(x.a()));
        }

        /** Conversa completa até o agendamento no primeiro horário (10:00 do dia 22). */
        Sim agendada() {
            ateOsHorarios();
            diz("o primeiro");
            assertEquals(Passo.HUMANO, e.passo);
            assertEquals(77L, e.agendamentoId);
            return this;
        }

        /** Leva a conversa até o passo dos horários, para os testes que começam dali. */
        Sim ateOsHorarios() {
            diz("Oi, quebrei a tela do meu iPhone 11");
            diz("a primeira");
            diz("tem uma linha na tela");
            diz("sim, faz sentido");
            assertEquals(Passo.HORARIOS, e.passo, "o nome veio do perfil: vai direto aos horários");
            return this;
        }
    }

    static Sim nova() {
        return new Sim(new Fake(), new Config("Assistente da Lojas Andrade", true, false));
    }

    // ---------- o caminho feliz ----------

    @Test
    void telaQuebradaVaiAteOAgendamentoComTudoDoCadastro() {
        Sim s = nova();
        s.diz("Oi, quebrei a tela do meu iPhone 11");
        assertEquals(Passo.UNIDADE, s.e.passo);
        assertTrue(s.texto().contains("Entendi") && s.texto().contains("1) Loja Centro") && s.texto().contains("2) Loja Norte"));
        assertTrue(s.fez("MOVER_SE_NOVO", "Em atendimento (IA)"));
        assertTrue(s.fez("TEMPERATURA", "Lead Morno"));

        s.diz("a primeira");
        assertEquals(Passo.TRIAGEM, s.e.passo);
        assertTrue(s.texto().contains("linha, mancha"));

        s.diz("funciona normal, só tem uma linha");
        assertEquals(Passo.NECESSIDADE, s.e.passo);
        assertTrue(s.texto().contains("diagnóstico gratuito"));
        assertFalse(s.texto().contains("R$"), "não fala preço antes do aceite");

        s.diz("faz sentido sim");
        assertEquals(Passo.HORARIOS, s.e.passo, "o nome veio do perfil do WhatsApp: não pergunta de novo");
        assertTrue(s.texto().contains("Maria, na "), s.texto());
        assertTrue(s.texto().contains("22/12") && s.texto().contains("10:00") && s.texto().contains("11:00"));

        Decisao d = s.diz("o segundo");
        assertEquals(Passo.HUMANO, s.e.passo);
        assertEquals(List.of(U1_B), s.f.agendados);
        assertTrue(s.texto().contains("OS-00077") && s.texto().contains("Loja Centro"));
        assertTrue(s.texto().contains("Praça 7 de Setembro, 100") && s.texto().contains("https://maps.exemplo/centro"));
        assertTrue(d.saidas().stream().anyMatch(o -> o.ehImagem() && o.imagemUrl().contains("aval1")), "prova social");
        assertTrue(d.saidas().stream().anyMatch(o -> o.ehImagem() && o.imagemUrl().contains("fachada")), "foto da fachada");
        assertTrue(s.fez("MOVER", "Agendado") && s.fez("TEMPERATURA", "Lead Quente"));
        assertTrue(d.acoes().stream().anyMatch(a -> a.tipo().equals("CAMPO") && a.a().equals("Data de agendamento") && a.b().equals("22/12/2026 11:00")));
        assertTrue(d.aguardandoHumano());
        assertTrue(s.texto().trim().endsWith("Fica bom pra você?"), "sempre termina com pergunta");
    }

    @Test
    void nenhumHorarioForaDasVagasApareceEmNenhumBalao() {
        Sim s = nova().ateOsHorarios();
        s.diz("o primeiro");
        Set<String> permitidos = Set.of("10:00", "11:00");
        Matcher m = Pattern.compile("\\b\\d{2}:\\d{2}\\b").matcher(String.join("\n", s.textos));
        while (m.find()) assertTrue(permitidos.contains(m.group()), "horário inventado: " + m.group());
    }

    // ---------- tipos de defeito ----------

    @Test
    void telaComLiquidoUsaOConhecimentoDaLoja() {
        Sim s = nova();
        s.f.kb = Optional.of("Líquido na tela costuma exigir troca completa.");
        s.diz("Meu celular caiu na água e a tela apagou");
        assertEquals("tela com líquido", s.e.defeito);
        s.diz("2");
        assertTrue(s.texto().contains("molhou"));
        s.diz("não liga mais a imagem");
        assertTrue(s.texto().contains("Líquido na tela costuma exigir troca completa."));
    }

    @Test
    void bateriaNaoLigaENaoCarregamTemTriagemPropria() {
        Sim b = nova();
        b.diz("meu Galaxy A54 a bateria dura pouco");
        b.diz("1");
        assertTrue(b.texto().contains("desliga sozinho"));

        Sim n = nova();
        n.diz("meu iPhone 12 não liga mais");
        assertEquals("não liga", n.e.defeito);
        n.diz("1");
        assertTrue(n.texto().contains("sinal"));

        Sim c = nova();
        c.diz("meu Moto G54 não carrega");
        assertEquals("não carrega", c.e.defeito);
        c.diz("1");
        assertTrue(c.texto().contains("mexer no cabo") && c.texto().contains("outro carregador"), "carga tem pergunta própria: o celular liga");
    }

    // ---------- preço ----------

    @Test
    void precoSemContextoNaoDaValorEPedeOAparelho() {
        Sim s = nova();
        s.diz("quanto custa pra arrumar?");
        assertEquals(Passo.ABORDAGEM, s.e.passo);
        assertFalse(s.texto().contains("R$"));
        assertTrue(s.texto().contains("gratuita") && s.texto().contains("Qual é o aparelho") || s.texto().contains("qual é o aparelho"));
    }

    @Test
    void orcamentoDiretoSoSaiDaTabelaEOrcamentoDesligadoNaoDaPreco() {
        Fake f = new Fake();
        f.orcamentos = List.of(new OrcamentoInfo("Troca de tela", new BigDecimal("200.00"), new BigDecimal("300.00"), "iphone 11"));

        Sim ligado = new Sim(f, new Config("Lia", true, true));
        ligado.diz("quanto fica a tela do iphone 11?");
        assertTrue(ligado.texto().contains("R$ 200,00") && ligado.texto().contains("300,00"), ligado.texto());
        assertTrue(ligado.fez("MOVER", "Orçamento enviado"));

        Sim semLinha = new Sim(f, new Config("Lia", true, true));
        semLinha.diz("quanto fica a tela do iphone 15?");
        assertFalse(semLinha.texto().contains("R$"));
        assertTrue(semLinha.texto().contains("técnico confirma"));

        Sim desligado = new Sim(f, new Config("Lia", true, false));
        desligado.diz("quanto fica a tela do iphone 11?");
        assertFalse(desligado.texto().contains("R$"));
    }

    // ---------- varejo ----------

    @Test
    void produtoComEstoqueMostraEPassaParaAEquipeFechar() {
        Sim s = nova();
        s.f.produtos = List.of(new ProdutoInfo("Película 3D Premium", new BigDecimal("25.00"), 5));
        Decisao d = s.diz("tem película pro iPhone 11?");
        assertTrue(s.texto().contains("Película 3D Premium") && s.texto().contains("25,00"));
        assertTrue(s.texto().contains("Quer que eu separe"));
        assertFalse(s.texto().contains("equipe"), "só a IA conversa: não promete chamar ninguém");
        assertEquals(null, d.handoff());
        d = s.diz("sim, quero");
        assertTrue(s.texto().contains("separado"));
        assertEquals("separar para retirada: Película 3D Premium", d.handoff());
    }

    @Test
    void produtoSemPrecoCadastradoNaoInventaValor() {
        Sim s = nova();
        s.f.produtos = List.of(new ProdutoInfo("Capinha iPhone 15", BigDecimal.ZERO, 5));
        s.diz("tem capinha pro iPhone 15?");
        assertTrue(s.texto().contains("Capinha iPhone 15") && s.texto().contains("equipe te confirma"));
        assertFalse(s.texto().contains("R$"));
    }

    @Test
    void produtoSemEstoqueNaoAfirmaQueTem() {
        Sim s = nova();
        s.f.produtos = List.of(new ProdutoInfo("Película 3D Premium", new BigDecimal("25.00"), 0));
        Decisao d = s.diz("tem película pro iPhone 11?");
        assertEquals(null, d.handoff());
        assertFalse(s.texto().contains("Temos sim"));
        assertTrue(s.texto().contains("não tenho confirmado"));
    }

    @Test
    void produtoSemEstoqueControladoEOferecidoSemAfirmarQueTem() {
        Sim s = nova();
        s.f.produtos = List.of(new ProdutoInfo("PELÍCULA 3D VIDRO", new BigDecimal("15.00"), null));
        s.diz("tem película pro iPhone 15?");
        assertTrue(s.texto().contains("PELÍCULA 3D VIDRO") && s.texto().contains("15,00"));
        assertTrue(s.texto().contains("disponibilidade"));
        assertFalse(s.texto().contains("Temos sim"));
    }

    @Test
    void recomecaSoDepoisDe12Horas() {
        LocalDateTime ontem = LocalDateTime.of(2026, 12, 22, 13, 0);
        assertFalse(Roteiro.deveRecomecar(ontem, ontem.plusHours(11).plusMinutes(59)));
        assertTrue(Roteiro.deveRecomecar(ontem, ontem.plusHours(12)));
        assertTrue(Roteiro.deveRecomecar(ontem, ontem.plusDays(1)));
    }

    @Test
    void atendimentoNovoEsqueceOPassoMasGuardaClienteEAgendamento() {
        Estado velho = new Estado();
        velho.passo = Passo.NECESSIDADE;
        velho.defeito = "tela quebrada";
        velho.saudou = true;
        velho.nome = "Ana";
        velho.unidadeId = 1L;
        velho.agendamentoId = 7L;
        velho.produtosOferecidos = List.of("Película");
        Estado e = Roteiro.recomecar(velho);
        assertEquals(Passo.ABORDAGEM, e.passo);
        assertEquals(null, e.defeito);
        assertFalse(e.saudou, "cumprimenta de novo");
        assertTrue(e.produtosOferecidos.isEmpty());
        assertEquals("Ana", e.nome);
        assertEquals(7L, e.agendamentoId);
    }

    // ---------- comportamento do cliente ----------

    @Test
    void clienteMudaDeLojaNosHorariosERecebeAsVagasDaOutra() {
        Sim s = nova().ateOsHorarios();
        s.diz("na verdade prefiro a loja 2");
        assertEquals(2L, s.e.unidadeId);
        assertEquals(Passo.HORARIOS, s.e.passo);
        assertTrue(s.texto().contains("Loja Norte") && s.texto().contains("15:00"));
        s.diz("o primeiro");
        assertEquals(List.of(U2_A), s.f.agendados);
    }

    @Test
    void clienteRespondeForaDeOrdemENaoRepeteAPergunta() {
        Sim s = nova();
        s.diz("Oi, sou a Ana, meu Samsung A54 está com a tela quebrada");
        assertEquals("Ana", s.e.nome);
        s.diz("2");
        s.diz("tela está preta");
        s.diz("sim, quero");
        assertEquals(Passo.HORARIOS, s.e.passo, "o nome já era conhecido: vai direto aos horários");
        assertTrue(s.texto().contains("Ana, na "), s.texto());
    }

    @Test
    void horarioForaDaListaSoValeSeExistirVagaDeVerdade() {
        Sim s = nova().ateOsHorarios();
        s.diz("pode ser às 15:00?");
        assertEquals(Passo.HORARIOS, s.e.passo);
        assertTrue(s.f.agendados.isEmpty());
        assertTrue(s.texto().contains("Tenho estes horários"));

        Sim v = nova().ateOsHorarios();
        v.diz("pode ser às 14:00?");
        assertEquals(List.of(EXTRA_VALIDA), v.f.agendados, "14:00 existe como vaga livre");
    }

    @Test
    void recusarDuasVezesEncerraSemInsistirEVoltaSeOClienteVoltar() {
        Sim s = nova();
        s.diz("meu celular não liga");
        s.diz("1");
        s.diz("não ligou nada");
        assertEquals(Passo.NECESSIDADE, s.e.passo);
        s.diz("não, agora não");
        assertEquals(Passo.NECESSIDADE, s.e.passo);
        assertTrue(s.texto().contains("sem compromisso"));
        s.diz("não");
        assertEquals(Passo.FIM_NAO, s.e.passo);
        assertTrue(s.fez("MOVER", "Não fechado") && s.fez("TAG", "Não fechado") && s.fez("TEMPERATURA", "Lead Frio"));
        s.diz("oi de novo");
        assertEquals(Passo.NECESSIDADE, s.e.passo);
        assertTrue(s.texto().contains("diagnóstico gratuito"));
    }

    @Test
    void semVagasPassaParaAEquipe() {
        Sim s = nova();
        s.f.semVagas = true;
        s.diz("meu celular não liga");
        s.diz("1");
        s.diz("não acende");
        Decisao d = s.diz("sim");
        assertEquals("sem vagas livres para agendar", d.handoff(), "o nome veio do perfil: já tenta os horários");
        assertTrue(s.f.agendados.isEmpty());
    }

    @Test
    void comUmaLojaSoAPerguntaDeUnidadeEhPulada() {
        Fake f = new Fake();
        f.unidades = List.of(f.unidades.get(0));
        Sim s = new Sim(f, new Config("Lia", false, false));
        s.diz("meu iPhone 11 está com a tela quebrada");
        assertEquals(Passo.TRIAGEM, s.e.passo);
        assertFalse(s.texto().contains("Temos 1 lojas"));
    }

    @Test
    void duasMensagensSeguidasSemEntenderPassamParaAEquipe() {
        Sim s = nova();
        assertNull(s.diz("oi").handoff(), "o primeiro oi é cumprimento, não falha");
        assertNull(s.diz("...").handoff(), "a primeira sem entender pergunta de novo");
        Decisao d = s.diz("???");
        assertEquals("duas mensagens seguidas sem entender", d.handoff());
        assertTrue(s.texto().contains("equipe"));
    }

    @Test
    void entenderAlgoZeraAContagem() {
        Sim s = nova();
        s.diz("oi");
        s.diz("...");
        assertNull(s.diz("minha tela quebrou").handoff());
        assertNull(s.diz("...").handoff(), "a contagem recomeça depois de uma mensagem entendida");
    }

    @Test
    void agradecerDepoisDeAgendarNaoChamaAEquipe() {
        Sim s = nova().agendada();
        assertNull(s.diz("ok").handoff());
        assertNull(s.diz("valeu").handoff());
    }

    @Test
    void depoisDeAgendarAAgenteContinuaRespondendo() {
        Sim s = nova().ateOsHorarios();
        s.diz("o primeiro");
        s.diz("ok obrigado");
        assertTrue(s.texto().contains("Seu horário está marcado") && s.texto().contains("10:00"), s.texto());
    }

    // ---------- passagens para a equipe ----------

    @Test
    void situacoesQueExigemPessoaPassamParaAEquipe() {
        assertEquals("cliente irritado", nova().diz("isso é um absurdo, péssimo atendimento").handoff());
        assertEquals("pedido de desconto", nova().diz("faz mais barato?").handoff());
        assertEquals("assunto de pagamento", nova().diz("aceita pix?").handoff());
        assertEquals("pergunta sobre aparelho que já está na loja", nova().diz("já ficou pronto meu celular?").handoff());
        assertEquals("pergunta de garantia", nova().diz("meu celular está na garantia?").handoff());
        assertEquals("assunto jurídico ou reclamação formal", nova().diz("vou no procon").handoff());
        assertEquals("pedido de remarcar ou cancelar", nova().diz("preciso remarcar").handoff());
        assertEquals("pedido de remarcar ou cancelar", nova().diz("quero cancelar").handoff());
        assertEquals("pedido de remarcar ou cancelar", nova().diz("dá pra antecipar meu horário?").handoff());
    }

    @Test
    void passagemNuncaAplicaPrecoEAvisaOClienteQueUmaPessoaVem() {
        Sim s = nova();
        Decisao d = s.diz("faz mais barato?");
        assertFalse(s.texto().contains("R$"));
        assertTrue(s.texto().contains("equipe"));
        assertTrue(d.acoes().isEmpty(), "a tag e a pausa são aplicadas pelo serviço, não duplicadas aqui");
    }


    // ---------- depois do agendamento ----------

    @Test
    void remarcarOferecePoucasVagasEOutroHorarioEntraNoLugar() {
        Sim s = nova().agendada();
        s.diz("preciso remarcar");
        assertEquals(Passo.REMARCAR, s.e.passo);
        assertTrue(s.texto().contains("11:00") && !s.texto().contains("10:00"), "não oferece o horário que ele já tem: " + s.texto());
        s.diz("o primeiro");
        assertEquals(List.of(U1_B), s.f.remarcados);
        assertEquals(Passo.HUMANO, s.e.passo);
        assertEquals(U1_B.toString(), s.e.agendadoPara);
        assertTrue(s.ultima.acoes().stream().anyMatch(a -> a.tipo().equals("REMARCOU") && a.a().equals("77")));
        assertTrue(s.texto().contains("Remarcado") && s.texto().trim().endsWith("Fica bom pra você?"));
    }

    @Test
    void anteciparSemHorarioMaisCedoDizQueNaoHaEMantemOAgendamento() {
        Sim s = nova().agendada();
        s.diz("dá pra antecipar meu horário?");
        assertTrue(s.texto().contains("Não tenho horário livre antes"), s.texto());
        assertEquals(Passo.HUMANO, s.e.passo);
        assertTrue(s.f.remarcados.isEmpty() && s.f.cancelados.isEmpty());
    }

    @Test
    void cancelarLiberaOHorarioEMarcaOCardComoNaoFechado() {
        Sim s = nova().agendada();
        s.diz("quero cancelar");
        assertEquals(List.of(77L), s.f.cancelados);
        assertEquals(Passo.FIM_NAO, s.e.passo);
        assertNull(s.e.agendamentoId);
        assertTrue(s.ultima.acoes().stream().anyMatch(a -> a.tipo().equals("CANCELOU") && a.a().equals("77")));
        assertTrue(s.fez("MOVER", "Não fechado"));
    }

    @Test
    void confirmarPresencaAgradeceEGuardaNoCard() {
        Sim s = nova().agendada();
        s.diz("Confirmado");
        assertTrue(s.texto().contains("te esperamos"));
        assertTrue(s.ultima.acoes().stream().anyMatch(a -> a.tipo().equals("CAMPO") && a.a().equals("Presença confirmada")));
        assertEquals(Passo.HUMANO, s.e.passo);
    }

    @Test
    void garantiaLocalizadaInformaSomenteOQueEstaNoCadastroEPassaParaAEquipe() {
        Sim s = nova();
        s.f.garantias = List.of(new GarantiaInfo("Troca de tela", LocalDate.of(2027, 3, 1)), new GarantiaInfo("Bateria", LocalDate.of(2026, 1, 10)));
        Decisao d = s.diz("meu celular ainda está na garantia?");
        assertTrue(s.texto().contains("Troca de tela — garantia até 01/03/2027 (vigente)"), s.texto());
        assertTrue(s.texto().contains("Bateria — garantia até 10/01/2026 (vencida)"));
        assertEquals("garantia localizada: a equipe acompanha", d.handoff());
        assertTrue(s.fez("MOVER", "Garantia"));
    }

    // ---------- escopo e horário ----------

    @Test
    void assuntoForaDaLojaEhRecusadoEAPerguntaVolta() {
        Sim s = nova();
        s.diz("meu celular não liga");
        assertEquals(Passo.UNIDADE, s.e.passo);
        s.diz("vocês vão à igreja?");
        assertEquals(Passo.UNIDADE, s.e.passo, "o passo não muda");
        assertTrue(s.texto().contains("só de assuntos da Lojas Andrade") || s.texto().contains("cuido só de assuntos"));
        assertTrue(s.texto().contains("Qual fica mais perto"));
    }

    @Test
    void foraDoHorarioAvisaEContinuaAAgendarParaOProximoDia() {
        Sim s = nova();
        s.f.aberto = false;
        s.diz("meu celular não liga");
        assertTrue(s.texto().contains("fora do horário"));
        assertEquals(Passo.UNIDADE, s.e.passo);
        s.diz("1");
        assertFalse(s.texto().contains("fora do horário"), "avisa uma vez só");
    }

    // ---------- tom e identificação ----------

    @Test
    void soOiCumprimentaPelaHoraEPerguntaEmAberto() {
        Sim s = nova().semNomeNoPerfil();
        s.diz("Bom dia");
        assertTrue(s.texto().contains(Roteiro.cumprimento(s.f.agora())) && s.texto().contains("Oie"));
        assertTrue(s.texto().contains("Com quem eu falo"), "no primeiro oi pergunta o nome");
        assertFalse(s.texto().contains("aparelho"), "não supõe que é conserto");
        s.diz("Carla");
        assertEquals("Carla", s.e.nome);
        assertTrue(s.texto().contains("Prazer, Carla") && s.texto().contains("Em que podemos te ajudar"), s.texto());
        s.diz("minha tela quebrou, é um iPhone 13");
        assertTrue(s.texto().toLowerCase().contains("iphone 13") && s.texto().contains("tela"), s.texto());
        assertFalse(s.texto().contains("Oie"), "cumprimenta uma vez só");
    }

    @Test
    void nomeJuntoComOPedidoSegueOAtendimentoENaoPedeONomeDeNovo() {
        Sim s = nova().semNomeNoPerfil();
        s.diz("oi");
        s.diz("meu nome é Carla, quebrei a tela do meu iPhone 11");
        assertTrue(s.texto().contains("Prazer, Carla") && s.texto().toLowerCase().contains("iphone 11"), s.texto());
        s.diz("a primeira");
        s.diz("tem uma linha na tela");
        s.diz("sim, faz sentido");
        assertFalse(s.texto().contains("qual é o seu nome") || s.texto().contains("Qual é o seu nome"), "já sabe o nome");
        assertTrue(s.texto().contains("Carla, na ") && !s.texto().contains("Prazer"), "oferece os horários sem repetir o prazer: " + s.texto());
    }

    @Test
    void obrigadoSeDespedeSemVoltarAoRoteiro() {
        Sim s = nova();
        s.diz("meu iPhone 12 não liga mais");
        Decisao d = s.diz("obrigado");
        assertTrue(s.texto().contains("Por nada"), s.texto());
        assertFalse(s.texto().contains("diagnóstico") || s.texto().contains("?"), "não puxa o roteiro de volta");
        assertNull(d.handoff());
        assertEquals(Passo.HUMANO, s.e.passo, "não fica esperando resposta: sem reengajamento");

        Sim ag = nova().agendada();
        ag.diz("valeu");
        assertTrue(ag.texto().contains("Por nada") && ag.texto().contains("10:00"), "lembra o horário marcado: " + ag.texto());
    }

    @Test
    void enderecoRespondeSoOEnderecoEPerguntaEmAberto() {
        Sim s = nova();
        s.diz("onde fica a loja?");
        assertFalse(s.texto().contains("Funcionamos"), "endereço não repete o horário: " + s.texto());
        assertTrue(s.texto().contains("Em que mais podemos te ajudar"), s.texto());
    }

    @Test
    void aceitarAOfertaReservaEOMaisBaratoEscolheOMenorPreco() {
        Sim s = nova();
        s.f.produtos = List.of(new ProdutoInfo("Capinha couro", new BigDecimal("55.00"), null), new ProdutoInfo("Capinha semi case", new BigDecimal("20.00"), null));
        s.diz("tem capinha?");
        // a IA de verdade lê "pode separar a mais barata" como PRODUTO + aceitou: a resposta é à oferta, não uma busca nova
        Decisao d = Roteiro.decidir(s.e, new Llm.Extracao(Llm.Intencao.PRODUTO, null, null, null, null, null, true, null, "capinha mais barata", null),
                "5589999990000", s.cfg, s.f);
        assertEquals("separar para retirada: Capinha semi case", d.handoff());
        assertTrue(d.saidas().get(d.saidas().size() - 1).texto().contains("Capinha semi case"));
        assertTrue(s.e.produtosOferecidos.isEmpty());

        // a IA já devolve o nome do escolhido ("Capinha semi case"): vale esse
        assertEquals("CAPINHA SEMI CASE", Roteiro.qualOferecido("Capinha semi case", List.of("CAPINHA CARTEIRA", "CAPINHA EM COURO", "CAPINHA SEMI CASE")));
        assertNull(Roteiro.qualOferecido("capinha", List.of("CAPINHA CARTEIRA", "CAPINHA EM COURO")), "nome genérico não escolhe nenhuma");
    }

    @Test
    void perfilComNomeCumprimentaPeloNomeSemPerguntar() {
        Sim s = nova();
        s.diz("oi");
        assertTrue(s.texto().contains("Oie, Maria! " + Roteiro.cumprimento(s.f.agora()).replace("!", ",")), s.texto());
        assertFalse(s.texto().contains("Com quem eu falo"));
        assertTrue(s.texto().contains("Em que podemos te ajudar"));
    }

    @Test
    void semNomeEContandoOProblemaPerguntaONomeAntesESegueDeOndeParou() {
        Sim s = nova().semNomeNoPerfil();
        s.diz("quebrei a tela do meu iPhone 11");
        assertTrue(s.texto().contains("com quem eu falo"), s.texto());
        assertFalse(s.texto().toLowerCase().contains("iphone 11"), "ainda não seguiu o atendimento");
        s.diz("Carla");
        assertEquals("Carla", s.e.nome);
        assertTrue(s.texto().contains("Prazer, Carla") && s.texto().toLowerCase().contains("iphone 11"), "segue com o que ele já tinha contado: " + s.texto());
    }

    @Test
    void semNomePedindoProdutoRespondeDireto() {
        Sim s = nova().semNomeNoPerfil();
        s.f.produtos = List.of(new ProdutoInfo("Película 3D", new BigDecimal("15.00"), null));
        s.diz("tem película pro iPhone 15?");
        assertTrue(s.texto().contains("Película 3D") && !s.texto().contains("com quem eu falo"), "não atrasa a venda: " + s.texto());
    }

    @Test
    void primeiroNomeDoPerfilSoQuandoPareceNomeDePessoa() {
        assertEquals("Renê", Roteiro.primeiroNome("Renê Filho"));
        assertEquals("Carla", Roteiro.primeiroNome("carla"));
        assertNull(Roteiro.primeiroNome("UseDonaAnna"), "nome de marca colado");
        assertNull(Roteiro.primeiroNome("Cell Center"));
        assertNull(Roteiro.primeiroNome("💕✨"));
        assertNull(Roteiro.primeiroNome("5589999990000"));
        assertNull(Roteiro.primeiroNome(null));
    }

    @Test
    void perguntaDeTelaDeReposicaoEhConsertoENaoProdutoDoCatalogo() {
        Sim s = nova();
        s.f.produtos = List.of(new ProdutoInfo("SMARTWATCH S11 PRO +TELA AMOLED", new BigDecimal("320.00"), null));
        s.diz("a tela do meu iPhone 16 Pro Max quebrou");
        Decisao d = Roteiro.decidir(s.e, new Llm.Extracao(Llm.Intencao.PRODUTO, "celular", "iPhone 16 Pro Max", "tela preta", null, null, null, null, "tela", null),
                "5589999990000", s.cfg, s.f);
        String t = d.saidas().stream().map(Roteiro.Saida::texto).filter(java.util.Objects::nonNull).collect(Collectors.joining("\n"));
        assertFalse(t.contains("SMARTWATCH"), "não oferece relógio para quem pergunta da tela: " + t);
        assertTrue(t.contains("original") && t.contains("compatível") && t.contains("avaliação"), t);
        assertFalse(t.contains("R$"), "valor da peça só na avaliação");
    }

    @Test
    void pecaDeConsertoXAcessorio() {
        assertTrue(Roteiro.ehPecaDeConserto("tela"));
        assertTrue(Roteiro.ehPecaDeConserto("tela original do iPhone 12"));
        assertTrue(Roteiro.ehPecaDeConserto("bateria pro moto g54"));
        assertFalse(Roteiro.ehPecaDeConserto("película de tela"), "película é acessório");
        assertFalse(Roteiro.ehPecaDeConserto("carregador 20w"));
        assertFalse(Roteiro.ehPecaDeConserto(null));
    }

    @Test
    void nomeComMaiusculasCertas() {
        assertEquals("Ana Karine", Roteiro.nomeBonito("Ana karine"));
        assertEquals("Maria das Dores", Roteiro.nomeBonito("MARIA DAS DORES"));
        assertEquals("José", Roteiro.nomeBonito(" josé "));
    }

    static Llm.Extracao extracao(Llm.Intencao i, String modelo, String defeito, String produto) {
        return new Llm.Extracao(i, modelo == null ? null : "celular", modelo, defeito, null, null, null, null, produto, null);
    }

    static String textos(Decisao d) {
        return d.saidas().stream().map(Roteiro.Saida::texto).filter(java.util.Objects::nonNull).collect(Collectors.joining("\n"));
    }

    @Test
    void cumprimentoEhFixoParaAIaNaoTrocarPorTudoBem() {
        Sim s = nova();
        Decisao d = s.diz("oi");
        assertFalse(d.saidas().get(0).reescrever(), "a IA não reescreve o cumprimento");
        assertTrue(d.saidas().get(0).texto().contains("assistente da Lojas Andrade"));
    }

    @Test
    void tudoBemEnquantoEsperaONomeRespondeEContinuaEsperando() {
        Sim s = nova().semNomeNoPerfil();
        s.diz("quebrei a tela do meu iPhone 11");
        s.diz("tudo bem sim e você?");
        assertTrue(s.texto().contains("Tudo ótimo") && s.texto().contains("qual é o seu nome"), s.texto());
        assertTrue(s.e.pediuNome, "continua esperando o nome");
        s.diz("Ana karine");
        assertEquals("Ana Karine", s.e.nome);
        assertTrue(s.texto().contains("Prazer, Ana Karine"), s.texto());
    }

    @Test
    void perguntaDaPecaFeitaAntesDoNomeEhRespondidaDepoisDoNome() {
        Sim s = nova().semNomeNoPerfil();
        Decisao d = Roteiro.decidir(s.e, extracao(Llm.Intencao.PRECO, "iPhone 16 Pro Max", "tela queimada", "tela similar e original"), "5589999990000", s.cfg, s.f);
        assertTrue(textos(d).contains("com quem eu falo"), textos(d));
        s.diz("Ana");
        assertTrue(s.texto().contains("Prazer, Ana") && s.texto().contains("original") && s.texto().contains("compatível"), s.texto());
    }

    @Test
    void defeitoJaDetalhadoPulaAPerguntaDeTriagem() {
        Sim s = nova();
        s.diz("oi");
        Roteiro.decidir(s.e, extracao(Llm.Intencao.ATENDIMENTO, "iPhone 13", "tela queimada, toda preta", null), "5589999990000", s.cfg, s.f);
        s.diz("1"); // escolhe a loja (o cenário de teste tem duas)
        assertFalse(s.texto().contains("mancha"), "já disse que está preta: " + s.texto());
        assertTrue(s.texto().contains("diagnóstico gratuito"), s.texto());
        assertTrue(Roteiro.defeitoJaDetalhado("não aparece nada"));
        assertFalse(Roteiro.defeitoJaDetalhado("tela quebrada"), "só quebrada: ainda pergunta se tem imagem e toque");
        assertFalse(Roteiro.defeitoJaDetalhado("não liga"), "não liga: ainda pergunta se dá algum sinal");
    }

    @Test
    void cumprimentoPelaHora() {
        assertEquals("Bom dia!", Roteiro.cumprimento(LocalDateTime.of(2026, 12, 23, 8, 0)));
        assertEquals("Boa tarde!", Roteiro.cumprimento(LocalDateTime.of(2026, 12, 23, 12, 0)));
        assertEquals("Boa noite!", Roteiro.cumprimento(LocalDateTime.of(2026, 12, 23, 19, 30)));
        assertEquals("Boa noite!", Roteiro.cumprimento(LocalDateTime.of(2026, 12, 23, 2, 0)));
    }

    @Test
    void saudacaoRespeitaNomeEAvisoDeAssistenteVirtual() {
        Sim lia = new Sim(new Fake(), new Config("Lia", true, false));
        lia.diz("oi, meu celular não liga");
        assertTrue(lia.textos.get(0).contains("aqui é a Lia, da Lojas Andrade") && lia.textos.get(0).contains("assistente virtual"));

        Sim sem = new Sim(new Fake(), new Config("Lia", false, false));
        sem.diz("oi, meu celular não liga");
        assertFalse(sem.textos.get(0).contains("assistente virtual"));

        Sim padrao = nova();
        padrao.diz("oi, meu celular não liga");
        assertFalse(padrao.textos.get(0).contains("Lojas Andrade, da Lojas Andrade"));
    }

    // ---------- auxiliares ----------

    @Test
    void resolverUnidadePorNumeroOrdinalNomeEAmbiguidade() {
        List<UnidadeInfo> us = new Fake().unidades();
        assertEquals(2L, Roteiro.resolverUnidade("a 2", us));
        assertEquals(1L, Roteiro.resolverUnidade("a primeira", us));
        assertEquals(2L, Roteiro.resolverUnidade("a da rua Eloi Ferreira", us));
        assertEquals(1L, Roteiro.resolverUnidade("a do centro mesmo", us));
        assertNull(Roteiro.resolverUnidade("qualquer uma", us));
    }

    @Test
    void redacaoDoModeloSoValeSeNaoMudarNumerosNemLinks() {
        List<String> base = List.of("Na Loja Centro tenho 2 horários: 10:00 e 11:00.", "Qual fica melhor?");
        assertTrue(AgenteService.conferem(base, List.of("Tenho 2 horários na Loja Centro: 10:00 e 11:00 😊", "Qual prefere?")));
        assertFalse(AgenteService.conferem(base, List.of("Tenho 2 horários: 10:00 e 12:00", "Qual prefere?")), "horário inventado");
        assertFalse(AgenteService.conferem(base, List.of("Tenho 2 horários: 10:00 e 11:00")), "balões a menos");
        assertFalse(AgenteService.conferem(base, List.of("", "Qual prefere?")), "balão vazio");
        assertFalse(AgenteService.conferem(List.of("Veja https://a.com"), List.of("Veja https://a.com e https://b.com")), "link novo");
    }

    @Test
    void servicoDoDefeitoSoReconheceOQueExisteNaTabela() {
        assertEquals("Troca de tela", Roteiro.servicoDoDefeito("tela quebrada"));
        assertEquals("Troca de bateria", Roteiro.servicoDoDefeito("bateria"));
        assertEquals("Conector de carga", Roteiro.servicoDoDefeito("não carrega"));
        assertNull(Roteiro.servicoDoDefeito("câmera"));
        assertNull(Roteiro.servicoDoDefeito(null));
        Set<String> vistos = new HashSet<>();
        assertTrue(vistos.add("ok"));
    }

    @Test
    void semUnidadeAtivaNaoLancaNpeEPassaParaEquipe() {
        Fake f = new Fake() {
            @Override
            public List<UnidadeInfo> unidades() {
                return List.of();
            }
        };
        Sim s = new Sim(f, new Config("Lia", false, false));
        s.e.passo = Passo.RESERVA_NOME;
        s.e.unidadeId = 1L;
        s.e.nome = "Maria";
        Decisao d = s.diz("Maria");
        assertEquals(Passo.HUMANO, s.e.passo);
        assertEquals("sem unidade ativa", d.handoff());
    }

    // ---------- horário, endereço e repetição ----------

    @Test
    void perguntaDeHorarioRespondeOFuncionamentoEAsLojas() {
        Sim s = nova();
        s.diz("Bom dia, que horas vocês abrem?");
        assertTrue(s.texto().contains("segunda a sexta, das 8h às 12h e das 14h às 18h; sábado, das 8h às 12h"));
        assertTrue(s.texto().contains("Loja Centro — Praça 7 de Setembro, 100") && s.texto().contains("Loja Norte"));
        assertEquals(Passo.ABORDAGEM, s.e.passo);
    }

    @Test
    void horarioNoMeioDoAtendimentoRespondeEVoltaParaAPerguntaPendente() {
        Sim s = nova();
        s.diz("Oi, quebrei a tela do meu iPhone 11");
        assertEquals(Passo.UNIDADE, s.e.passo);
        s.diz("vocês abrem sábado?");
        assertTrue(s.texto().contains("sábado, das 8h às 12h") && s.texto().contains("Qual fica mais perto"));
        assertFalse(s.texto().contains("Não consegui identificar"));
        assertEquals(Passo.UNIDADE, s.e.passo);
        assertEquals(0, s.e.tentativas);
    }

    @Test
    void avisoDaAvaliacaoGratuitaSaiUmaVezSo() {
        Sim s = nova();
        s.diz("quanto custa trocar a tela do iphone 11?");
        assertTrue(s.texto().contains("gratuita"));
        s.diz("mas quanto fica o valor?");
        assertFalse(s.texto().contains("gratuita"), "não repete o aviso");
    }

    @Test
    void semLojaCadastradaNaoFalaEmZeroLojas() {
        Sim s = nova();
        s.f.unidades = List.of();
        s.diz("Oi, quebrei a tela do meu iPhone 11");
        assertFalse(String.join("\n", s.textos).contains("0 lojas"));
        assertEquals(Passo.TRIAGEM, s.e.passo);
    }

    static br.com.marcoslab.lojasandrade.agenda.RegraVaga regra(int dia, int de, int ate) {
        var r = new br.com.marcoslab.lojasandrade.agenda.RegraVaga();
        r.setDiaSemana(dia);
        r.setInicio(java.time.LocalTime.of(de, 0));
        r.setFim(java.time.LocalTime.of(ate, 0));
        return r;
    }

    @Test
    void funcionamentoJuntaOsDiasSeguidosEMostraOIntervaloDoAlmoco() {
        List<br.com.marcoslab.lojasandrade.agenda.RegraVaga> rs = new ArrayList<>();
        for (int d = 1; d <= 5; d++) {
            rs.add(regra(d, 14, 18));
            rs.add(regra(d, 8, 12));
        }
        rs.add(regra(6, 8, 12));
        assertEquals("segunda a sexta, das 8h às 12h e das 14h às 18h; sábado, das 8h às 12h", FerramentasLoja.horarioDa(rs));
    }

    @Test
    void funcionamentoJuntaRegrasEmendadas() {
        assertEquals("segunda, das 8h às 18h", FerramentasLoja.horarioDa(List.of(regra(1, 8, 12), regra(1, 12, 18))));
    }
}
