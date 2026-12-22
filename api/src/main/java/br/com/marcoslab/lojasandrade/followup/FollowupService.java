package br.com.marcoslab.lojasandrade.followup;

import br.com.marcoslab.lojasandrade.agenda.Agendamento;
import br.com.marcoslab.lojasandrade.agenda.Agendamento.Estado;
import br.com.marcoslab.lojasandrade.agenda.AgendamentoController.AgendamentoRepository;
import br.com.marcoslab.lojasandrade.cliente.Cliente;
import br.com.marcoslab.lojasandrade.cliente.ClienteController;
import br.com.marcoslab.lojasandrade.cliente.ClienteController.ClienteRepository;
import br.com.marcoslab.lojasandrade.crm.Conversa;
import br.com.marcoslab.lojasandrade.crm.CrmRepos.ConversaRepository;
import br.com.marcoslab.lojasandrade.crm.MensagemRecebida;
import br.com.marcoslab.lojasandrade.followup.FollowupJob.Status;
import br.com.marcoslab.lojasandrade.followup.FollowupJob.Tipo;
import br.com.marcoslab.lojasandrade.followup.FollowupRepos.JobRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import java.time.Clock;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

/** Agenda e cancela as tarefas de follow-up. Quem executa é o {@link FollowupRunner}. */
@Service
public class FollowupService {

    /** Intervalos entre a última resposta da agente e cada tentativa de reengajar quem sumiu. */
    static final List<Duration> DEGRAUS = List.of(Duration.ofMinutes(5), Duration.ofMinutes(15), Duration.ofHours(1), Duration.ofDays(1), Duration.ofDays(3));

    private final JobRepository jobs;
    private final ConversaRepository conversas;
    private final AgendamentoRepository agendamentos;
    private final ClienteRepository clientes;
    private final Clock clock;
    private final int diasPosVenda;

    public FollowupService(JobRepository jobs, ConversaRepository conversas, AgendamentoRepository agendamentos, ClienteRepository clientes, Clock clock,
                           @Value("${app.followup.pos-venda-dias:3}") int diasPosVenda) {
        this.jobs = jobs;
        this.conversas = conversas;
        this.agendamentos = agendamentos;
        this.clientes = clientes;
        this.clock = clock;
        this.diasPosVenda = diasPosVenda;
    }

    private LocalDateTime agora() {
        return LocalDateTime.now(clock);
    }

    private FollowupJob criar(Long conversaId, Tipo tipo, LocalDateTime quando, Long agendamentoId, Long ordemId) {
        FollowupJob j = new FollowupJob();
        j.setConversaId(conversaId);
        j.setTipo(tipo);
        j.setExecutarEm(quando);
        j.setAgendamentoId(agendamentoId);
        j.setOrdemId(ordemId);
        j.setCriadoEm(agora());
        return jobs.save(j);
    }

    private void cancelar(List<FollowupJob> lista, String motivo) {
        for (FollowupJob j : lista) {
            j.setStatus(Status.CANCELADO);
            j.setDetalhe(motivo);
            j.setExecutadoEm(agora());
            jobs.save(j);
        }
    }

    // ---------- reengajamento ----------

    /** A agente acabou de perguntar algo: se o cliente sumir, volta a chamar em degraus (5 min, 15 min, 1 h, 1 dia, 3 dias). */
    @Transactional
    public void reengajar(Long conversaId) {
        cancelarReengajamento(conversaId);
        LocalDateTime base = agora();
        for (int i = 0; i < DEGRAUS.size(); i++) criar(conversaId, Tipo.valueOf("REENGAJAMENTO_" + (i + 1)), base.plus(DEGRAUS.get(i)), null, null);
    }

    @Transactional
    public void cancelarReengajamento(Long conversaId) {
        cancelar(jobs.findByConversaIdAndStatus(conversaId, Status.PENDENTE.name()).stream().filter(j -> j.getTipo().reengajamento()).toList(),
                "o cliente respondeu ou o atendimento mudou");
    }

    /** Qualquer mensagem do cliente encerra a cadência de reengajamento. */
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void aoReceber(MensagemRecebida e) {
        cancelarReengajamento(e.conversaId());
    }

    // ---------- lembretes e no-show ----------

    private Optional<Conversa> conversaDoCliente(Long clienteId) {
        return clientes.findById(clienteId).map(Cliente::getWhatsapp).filter(w -> w != null && !w.isBlank())
                .flatMap(w -> conversas.findFirstByWhatsappIn(ClienteController.variantesDoTelefone(w)));
    }

    /** Véspera às 10h, manhã do dia às 8h (se for depois das 10h), 1 h antes, 10 min antes; e a checagem de falta 15 min depois. Recria tudo ao remarcar. */
    @Transactional
    public void agendarLembretes(Long agendamentoId) {
        cancelarDoAgendamento(agendamentoId);
        Agendamento a = agendamentos.findById(agendamentoId).orElse(null);
        if (a == null || a.getEstado() != Estado.AGENDADO) return;
        Optional<Conversa> conversa = conversaDoCliente(a.getClienteId());
        if (conversa.isEmpty()) return;
        Long c = conversa.get().getId();
        LocalDateTime t = a.getInicio();
        LocalDateTime agora = agora();
        agendarSeFuturo(c, Tipo.LEMBRETE_VESPERA, t.toLocalDate().minusDays(1).atTime(10, 0), agora, agendamentoId);
        if (t.getHour() >= 10) agendarSeFuturo(c, Tipo.LEMBRETE_MANHA, t.toLocalDate().atTime(8, 0), agora, agendamentoId);
        agendarSeFuturo(c, Tipo.LEMBRETE_1H, t.minusHours(1), agora, agendamentoId);
        agendarSeFuturo(c, Tipo.LEMBRETE_10MIN, t.minusMinutes(10), agora, agendamentoId);
        criar(c, Tipo.NO_SHOW_15MIN, t.plusMinutes(15), agendamentoId, null);
    }

    private void agendarSeFuturo(Long conversaId, Tipo tipo, LocalDateTime quando, LocalDateTime agora, Long agendamentoId) {
        if (quando.isAfter(agora)) criar(conversaId, tipo, quando, agendamentoId, null);
    }

    @Transactional
    public void cancelarDoAgendamento(Long agendamentoId) {
        cancelar(jobs.findByAgendamentoIdAndStatus(agendamentoId, Status.PENDENTE.name()), "agendamento cancelado ou remarcado");
    }

    /** A falta ainda sem resposta: pergunta de novo, um dia depois. */
    @Transactional
    public void agendarFaltaNoDiaSeguinte(Long conversaId, Long agendamentoId) {
        criar(conversaId, Tipo.NO_SHOW_1DIA, agora().plusDays(1), agendamentoId, null);
    }

    // ---------- ordem de serviço ----------

    /** Mensagem ligada a uma OS (orçamento enviado, pronto, esquecido), agora ou no futuro. */
    @Transactional
    public void agendarDaOrdem(Long conversaId, Long ordemId, Tipo tipo, java.time.Duration daqui) {
        criar(conversaId, tipo, agora().plus(daqui), null, ordemId);
    }

    /** Cancela as mensagens pendentes da OS dos tipos dados (ex.: avisos de esquecido quando o cliente retira). */
    @Transactional
    public void cancelarDaOrdem(Long ordemId, java.util.Set<Tipo> tipos, String motivo) {
        cancelar(jobs.findByOrdemIdAndStatus(ordemId, Status.PENDENTE.name()).stream().filter(j -> tipos.contains(j.getTipo())).toList(), motivo);
    }

    // ---------- pós-venda ----------

    @Transactional
    public void agendarPosVenda(Long conversaId, Long ordemId) {
        criar(conversaId, Tipo.POS_VENDA, agora().plusDays(diasPosVenda), null, ordemId);
    }
}
