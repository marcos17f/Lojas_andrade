package br.com.marcoslab.lojasandrade.followup;

import br.com.marcoslab.lojasandrade.ordem.OrdemMensagens;
import br.com.marcoslab.lojasandrade.agenda.Agendamento;
import br.com.marcoslab.lojasandrade.agenda.Agendamento.Estado;
import br.com.marcoslab.lojasandrade.agenda.AgendamentoController.AgendamentoRepository;
import br.com.marcoslab.lojasandrade.agenda.Unidade;
import br.com.marcoslab.lojasandrade.agenda.UnidadeController.UnidadeRepository;
import br.com.marcoslab.lojasandrade.agente.AgenteRepos.ConfigRepository;
import br.com.marcoslab.lojasandrade.agente.ConfigAgente;
import br.com.marcoslab.lojasandrade.agente.ConfigAgente.Modo;
import br.com.marcoslab.lojasandrade.agente.FerramentasLoja;
import br.com.marcoslab.lojasandrade.agente.JanelaEnvio;
import br.com.marcoslab.lojasandrade.agente.Roteiro;
import br.com.marcoslab.lojasandrade.agente.Roteiro.Passo;
import br.com.marcoslab.lojasandrade.crm.Card;
import br.com.marcoslab.lojasandrade.crm.Conversa;
import br.com.marcoslab.lojasandrade.crm.CrmRepos.CardRepository;
import br.com.marcoslab.lojasandrade.crm.CrmRepos.ConversaRepository;
import br.com.marcoslab.lojasandrade.crm.CrmRepos.MensagemRepository;
import br.com.marcoslab.lojasandrade.crm.CrmService;
import br.com.marcoslab.lojasandrade.crm.Mensagem;
import br.com.marcoslab.lojasandrade.crm.Mensagem.Autor;
import br.com.marcoslab.lojasandrade.crm.Mensagem.Direcao;
import br.com.marcoslab.lojasandrade.followup.FollowupJob.Status;
import br.com.marcoslab.lojasandrade.followup.FollowupRepos.JobRepository;
import br.com.marcoslab.lojasandrade.followup.FollowupRepos.ModeloRepository;
import br.com.marcoslab.lojasandrade.ordem.OrdemController.OrdemRepository;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;

/**
 * Executa o que venceu: lembretes de horário, reengajamento de quem sumiu, falta e pós-venda. Só roda com a agente ligada e fora do
 * modo sombra. Dentro da janela de 24 h sai texto; fora dela, só modelo aprovado pela Meta (sem modelo aprovado a tarefa falha com aviso).
 */
@Component
public class FollowupRunner {

    private static final Logger log = LoggerFactory.getLogger(FollowupRunner.class);
    private static final DateTimeFormatter HORA = DateTimeFormatter.ofPattern("HH:mm");

    /** O modelo de mensagem não existe ou ainda não foi aprovado na Meta. */
    static class ModeloIndisponivel extends RuntimeException {
        ModeloIndisponivel(String m) {
            super(m);
        }
    }

    private final JobRepository jobs;
    private final ModeloRepository modelos;
    private final ConfigRepository config;
    private final ConversaRepository conversas;
    private final MensagemRepository mensagens;
    private final AgendamentoRepository agendamentos;
    private final UnidadeRepository unidades;
    private final OrdemRepository ordens;
    private final CardRepository cards;
    private final CrmService crm;
    private final FollowupService servico;
    private final FerramentasLoja ferramentas;
    private final ObjectMapper json;
    private final Clock clock;
    private final String linkAvaliacao;
    private final OrdemMensagens ordemMensagens;
    private final br.com.marcoslab.lojasandrade.campanha.CampanhaController.CampanhaRepository campanhas;
    private final br.com.marcoslab.lojasandrade.cliente.ClienteController.ClienteRepository clientes;

    public FollowupRunner(JobRepository jobs, ModeloRepository modelos, ConfigRepository config, ConversaRepository conversas, MensagemRepository mensagens,
                          AgendamentoRepository agendamentos, UnidadeRepository unidades, OrdemRepository ordens, CardRepository cards,
                          CrmService crm, FollowupService servico, FerramentasLoja ferramentas, ObjectMapper json, Clock clock,
                          @Value("${app.agente.link-avaliacao:}") String linkAvaliacao, OrdemMensagens ordemMensagens,
                          br.com.marcoslab.lojasandrade.campanha.CampanhaController.CampanhaRepository campanhas,
                          br.com.marcoslab.lojasandrade.cliente.ClienteController.ClienteRepository clientes) {
        this.ordemMensagens = ordemMensagens;
        this.campanhas = campanhas;
        this.clientes = clientes;
        this.jobs = jobs;
        this.modelos = modelos;
        this.config = config;
        this.conversas = conversas;
        this.mensagens = mensagens;
        this.agendamentos = agendamentos;
        this.unidades = unidades;
        this.ordens = ordens;
        this.cards = cards;
        this.crm = crm;
        this.servico = servico;
        this.ferramentas = ferramentas;
        this.json = json;
        this.clock = clock;
        this.linkAvaliacao = linkAvaliacao;
    }

    @Scheduled(cron = "${app.followup.cron:0/30 * * * * *}")
    public void executarVencidos() {
        for (FollowupJob j : jobs.findByStatusAndExecutarEmLessThanEqualOrderByExecutarEm(Status.PENDENTE.name(), LocalDateTime.now(clock))) {
            try {
                executar(j);
            } catch (ModeloIndisponivel e) {
                falhar(j, e.getMessage(), true);
            } catch (RuntimeException e) {
                log.warn("Falha no follow-up {} ({})", j.getTipo(), e.getClass().getSimpleName());
                falhar(j, e.getClass().getSimpleName() + ": " + e.getMessage(), false);
            }
        }
    }

    private void encerrar(FollowupJob j, Status s, String detalhe) {
        j.setStatus(s);
        j.setDetalhe(detalhe);
        j.setExecutadoEm(LocalDateTime.now(clock));
        jobs.save(j);
    }

    private void falhar(FollowupJob j, String motivo, boolean avisarEquipe) {
        encerrar(j, Status.FALHOU, motivo);
        if (avisarEquipe) crm.evento(j.getConversaId(), "Não foi possível enviar o follow-up (" + j.getTipo().name().toLowerCase().replace('_', ' ') + "): " + motivo);
    }

    /** Por que não enviar agora, ou null se pode. */
    private String bloqueio(ConfigAgente cfg, FollowupJob.Tipo tipo) {
        if (!cfg.isAtiva()) return "agente desligada";
        if (cfg.getModo() == Modo.SOMBRA) return "modo sombra: follow-up só no piloto ou automático";
        if (comercial(tipo) && cfg.getModo() == Modo.PILOTO && cfg.isPilotoForaDoHorario() && ferramentas.abertoAgora()) return "piloto em horário comercial";
        return null;
    }

    /** Mensagens comerciais seguem Horário e limites; lembrete de horário, falta e avisos da OS saem na hora. */
    public static boolean comercialPublico(FollowupJob.Tipo t) {
        return comercial(t);
    }

    static boolean comercial(FollowupJob.Tipo t) {
        return t.name().startsWith("REENGAJAMENTO") || t == FollowupJob.Tipo.POS_VENDA || t.name().startsWith("ESQUECIDO");
    }

    /** Fora da janela ou com o limite do cliente no dia: a mensagem não se perde, vai para o próximo horário permitido. */
    private boolean adiar(FollowupJob j, ConfigAgente cfg) {
        LocalDateTime agora = LocalDateTime.now(clock);
        JanelaEnvio janela = cfg.janela();
        LocalDateTime quando = janela.proximo(agora);
        if (quando.equals(agora)) {
            long hoje = jobs.findByConversaIdOrderByIdDesc(j.getConversaId()).stream()
                    .filter(x -> x.getStatus() == Status.ENVIADO && comercial(x.getTipo()) && x.getExecutadoEm() != null
                            && x.getExecutadoEm().toLocalDate().equals(agora.toLocalDate()))
                    .count();
            if (hoje < cfg.getMaxAutoClienteDia()) return false;
            quando = janela.proximo(agora.toLocalDate().plusDays(1).atTime(janela.abre()));
        }
        j.setExecutarEm(quando);
        jobs.save(j);
        return true;
    }

    void executar(FollowupJob j) {
        // disparo é mensagem da loja, não da agente: vale mesmo com a agente desligada ou em sombra
        if (j.getTipo() == FollowupJob.Tipo.DISPARO) {
            disparo(j);
            return;
        }
        ConfigAgente cfg = config.findById(1L).orElseGet(ConfigAgente::new);
        String bloqueio = bloqueio(cfg, j.getTipo());
        if (bloqueio != null) {
            encerrar(j, Status.CANCELADO, bloqueio);
            return;
        }
        Conversa c = conversas.findById(j.getConversaId()).orElse(null);
        if (c == null) {
            encerrar(j, Status.CANCELADO, "conversa não existe");
            return;
        }
        if (comercial(j.getTipo()) && adiar(j, cfg)) return;
        switch (j.getTipo()) {
            case REENGAJAMENTO_1, REENGAJAMENTO_2, REENGAJAMENTO_3, REENGAJAMENTO_4, REENGAJAMENTO_5 -> reengajar(j, c);
            case LEMBRETE_VESPERA, LEMBRETE_MANHA, LEMBRETE_1H, LEMBRETE_10MIN -> lembrar(j, c);
            case NO_SHOW_15MIN, NO_SHOW_1DIA -> falta(j, c);
            case POS_VENDA -> posVenda(j, c);
            case ORCAMENTO_ENVIADO, OS_PRONTA, ESQUECIDO_3D, ESQUECIDO_7D, ESQUECIDO_30D -> daOrdem(j, c);
            case DISPARO -> disparo(j);
        }
    }

    // ---------- envio ----------

    private void enviar(Conversa c, String textoLivre, String chaveModelo, List<String> parametros, boolean livrePermitido) {
        if (livrePermitido && crm.janelaAberta(c)) {
            crm.enviarTexto(c, Autor.IA, textoLivre);
            return;
        }
        ModeloWhatsapp m = modelos.findByChave(chaveModelo).orElseThrow(() -> new ModeloIndisponivel("o modelo '" + chaveModelo + "' não existe"));
        if (!m.aprovado()) throw new ModeloIndisponivel("o modelo \"" + m.getDescricao() + "\" ainda não foi aprovado na Meta (cadastre o nome aprovado)");
        crm.enviarModelo(c, m.getNomeMeta(), parametros, m.renderizar(parametros));
    }

    private static String primeiroNome(Conversa c) {
        return c.getNome() == null || c.getNome().isBlank() ? "tudo bem" : c.getNome().strip().split("\\s+")[0];
    }

    private void moverPara(Conversa c, String coluna) {
        Card card = cards.findByConversaId(c.getId()).orElse(null);
        if (card == null) return;
        crm.etapa(coluna).ifPresent(col -> crm.mover(card, col, "agente"));
    }

    // ---------- reengajamento ----------

    private Roteiro.Estado estado(Conversa c) {
        if (c.getEstadoIa() == null || c.getEstadoIa().isBlank()) return new Roteiro.Estado();
        try {
            return json.readValue(c.getEstadoIa(), Roteiro.Estado.class);
        } catch (JsonProcessingException e) {
            return new Roteiro.Estado();
        }
    }

    private boolean clienteRespondeuDepois(Conversa c, LocalDateTime criadoEm) {
        return mensagens.findByConversaIdOrderByCriadaEmAscIdAsc(c.getId()).stream()
                .anyMatch((Mensagem m) -> m.getDirecao() == Direcao.ENTRADA && m.getCriadaEm().isAfter(criadoEm));
    }

    private void reengajar(FollowupJob j, Conversa c) {
        Roteiro.Estado e = estado(c);
        if (c.isIaPausada() || c.isAguardandoHumano() || e.passo == Passo.HUMANO || e.passo == Passo.FIM_NAO) {
            encerrar(j, Status.CANCELADO, "o atendimento já está com a equipe ou terminou");
            return;
        }
        if (clienteRespondeuDepois(c, j.getCriadoEm())) {
            encerrar(j, Status.CANCELADO, "o cliente respondeu");
            return;
        }
        String nome = primeiroNome(c);
        String texto = switch (j.getTipo()) {
            case REENGAJAMENTO_1 -> "Conseguiu ver a minha mensagem? 😊";
            case REENGAJAMENTO_2 -> "Tô por aqui quando você puder 😄 " + Roteiro.perguntaDoPasso(e, ferramentas.unidades());
            case REENGAJAMENTO_3 -> "Ainda posso te ajudar" + (e.aparelho == null ? "" : " com o seu " + e.aparelho) + "? Se preferir, me diz um horário que fique bom pra você.";
            default -> "Oi " + nome + ", ainda posso te ajudar com o seu aparelho?";
        };
        enviar(c, texto, "reengajamento", List.of(nome), j.getTipo().ordinal() <= FollowupJob.Tipo.REENGAJAMENTO_3.ordinal());
        encerrar(j, Status.ENVIADO, null);
    }

    // ---------- lembretes ----------

    private Agendamento agendamentoAtivo(FollowupJob j) {
        return j.getAgendamentoId() == null ? null : agendamentos.findById(j.getAgendamentoId()).filter(a -> a.getEstado() == Estado.AGENDADO).orElse(null);
    }

    private void lembrar(FollowupJob j, Conversa c) {
        Agendamento a = agendamentoAtivo(j);
        if (a == null) {
            encerrar(j, Status.CANCELADO, "agendamento cancelado ou concluído");
            return;
        }
        String loja = unidades.findById(a.getUnidadeId()).map(Unidade::getNome).orElse("loja");
        String nome = primeiroNome(c);
        String hora = HORA.format(a.getInicio());
        if (j.getTipo() == FollowupJob.Tipo.LEMBRETE_VESPERA) {
            enviar(c, "Oi " + nome + "! Amanhã às " + hora + " temos o seu diagnóstico na " + loja + ". Está tudo certo?", "lembrete_dia_anterior", List.of(nome, hora, loja), true);
        } else {
            enviar(c, "Oi " + nome + "! Seu diagnóstico na " + loja + " é hoje às " + hora + ". Te esperamos!", "lembrete_proximo", List.of(nome, loja, hora), true);
        }
        encerrar(j, Status.ENVIADO, null);
    }

    // ---------- falta ----------

    private void falta(FollowupJob j, Conversa c) {
        Agendamento a = agendamentoAtivo(j);
        boolean compareceu = a == null || a.getOrdemId() == null || ordens.findById(a.getOrdemId()).map(o -> !o.isRascunho()).orElse(true);
        if (compareceu) {
            encerrar(j, Status.CANCELADO, "o cliente compareceu, remarcou ou cancelou");
            return;
        }
        String nome = primeiroNome(c);
        if (j.getTipo() == FollowupJob.Tipo.NO_SHOW_15MIN) {
            enviar(c, "Oi " + nome + ", aconteceu algo? Quer reagendar o seu diagnóstico?", "no_show", List.of(nome), true);
            crm.evento(c.getId(), "Cliente não apareceu no horário agendado: vale ligar para ele");
            servico.agendarFaltaNoDiaSeguinte(c.getId(), a.getId());
        } else {
            enviar(c, "Oi " + nome + ", ontem não conseguimos te ver na loja. Quer que eu veja outro horário pra você?", "no_show", List.of(nome), true);
        }
        encerrar(j, Status.ENVIADO, null);
    }

    // ---------- pós-venda ----------

    private void posVenda(FollowupJob j, Conversa c) {
        if (linkAvaliacao.isBlank()) throw new ModeloIndisponivel("o link de avaliação do Google ainda não foi configurado (AGENTE_LINK_AVALIACAO)");
        String nome = primeiroNome(c);
        enviar(c, "Oi " + nome + "! Tudo certo com o seu aparelho? Se puder, conta pra gente como foi: " + linkAvaliacao, "pos_venda", List.of(nome, linkAvaliacao), false);
        moverPara(c, "Pós-venda");
        encerrar(j, Status.ENVIADO, null);
    }

    // ---------- disparos em massa ----------

    private void disparo(FollowupJob j) {
        LocalDateTime agora = LocalDateTime.now(clock);
        LocalDateTime permitido = br.com.marcoslab.lojasandrade.campanha.CampanhaController.proximoHorario(agora);
        if (permitido.isAfter(agora)) {
            j.setExecutarEm(permitido); // atrasou para fora do horário (ex.: servidor desligado): espera a próxima janela
            jobs.save(j);
            return;
        }
        var cliente = clientes.findById(j.getClienteId()).orElse(null);
        if (cliente == null || !cliente.isConsentimento()) {
            encerrar(j, Status.CANCELADO, "o cliente não aceita mais receber mensagens");
            return;
        }
        var campanha = campanhas.findById(j.getCampanhaId()).orElse(null);
        Conversa c = conversas.findById(j.getConversaId()).orElse(null);
        if (campanha == null || c == null) {
            encerrar(j, Status.CANCELADO, "disparo ou conversa não existe mais");
            return;
        }
        crm.enviarTexto(c, Autor.EQUIPE, br.com.marcoslab.lojasandrade.campanha.CampanhaController.texto(campanha.getTexto(), cliente.getNome()));
        encerrar(j, Status.ENVIADO, null);
    }

    // ---------- ordem de serviço (spec 006) ----------

    private void daOrdem(FollowupJob j, Conversa c) {
        var m = ordemMensagens.para(j.getTipo().name(), j.getOrdemId(), primeiroNome(c)).orElse(null);
        if (m == null) {
            encerrar(j, Status.CANCELADO, "a ordem de serviço já mudou de situação");
            return;
        }
        enviar(c, m.texto(), m.chaveModelo(), m.parametros(), true);
        encerrar(j, Status.ENVIADO, null);
    }
}
