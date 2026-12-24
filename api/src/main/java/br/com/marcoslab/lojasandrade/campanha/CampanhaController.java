package br.com.marcoslab.lojasandrade.campanha;

import br.com.marcoslab.lojasandrade.cliente.Cliente;
import br.com.marcoslab.lojasandrade.cliente.ClienteController;
import br.com.marcoslab.lojasandrade.cliente.ClienteController.ClienteDto;
import br.com.marcoslab.lojasandrade.cliente.ClienteController.ClienteRepository;
import br.com.marcoslab.lojasandrade.crm.CrmRepos.ConversaRepository;
import br.com.marcoslab.lojasandrade.crm.CrmService;
import br.com.marcoslab.lojasandrade.crm.Mensagem;
import br.com.marcoslab.lojasandrade.crm.CrmRepos.MensagemRepository;
import br.com.marcoslab.lojasandrade.crm.MensagemRecebida;
import br.com.marcoslab.lojasandrade.erro.Erros;
import br.com.marcoslab.lojasandrade.followup.FollowupJob;
import br.com.marcoslab.lojasandrade.followup.FollowupRepos.JobRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.text.Normalizer;
import java.time.Clock;
import java.time.DayOfWeek;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Random;

/**
 * Disparos em massa pelo WhatsApp. Só para quem tem WhatsApp e aceitou receber (LGPD); cada destinatário vira um envio
 * na fila (FollowupJob DISPARO), com ritmo seguro: 90 a 180 s entre mensagens; janela e limite por dia em Automações › Horário e limites.
 * Quem responder SAIR ou PARAR perde o consentimento e sai dos envios pendentes.
 */
@RestController
public class CampanhaController {

    public static final String RODAPE = "\n\nResponda SAIR para não receber mais mensagens como esta.";

    public interface CampanhaRepository extends JpaRepository<Campanha, Long> {
    }

    public record CampanhaEntrada(@NotBlank @Size(max = 80) String titulo, @NotBlank @Size(max = 1000) String texto,
                                  @NotEmpty List<Long> clienteIds, LocalDateTime agendarPara) {
    }

    public record CampanhaDto(Long id, String titulo, String texto, LocalDateTime criadaEm, LocalDateTime agendadaPara, int destinatarios,
                              long pendentes, long enviados, long falhas, long cancelados) {
    }

    public record Destinatario(Long clienteId, String nome, String status, LocalDateTime executarEm, LocalDateTime executadoEm, String detalhe) {
    }

    private final CampanhaRepository repo;
    private final ClienteRepository clientes;
    private final JobRepository jobs;
    private final CrmService crm;
    private final ConversaRepository conversas;
    private final MensagemRepository mensagens;
    private final Clock clock;
    private final Random sorteio = new Random();
    private final br.com.marcoslab.lojasandrade.agente.AgenteRepos.ConfigRepository config;

    public CampanhaController(CampanhaRepository repo, ClienteRepository clientes, JobRepository jobs, CrmService crm,
                              ConversaRepository conversas, MensagemRepository mensagens, Clock clock,
                              br.com.marcoslab.lojasandrade.agente.AgenteRepos.ConfigRepository config) {
        this.config = config;
        this.repo = repo;
        this.clientes = clientes;
        this.jobs = jobs;
        this.crm = crm;
        this.conversas = conversas;
        this.mensagens = mensagens;
        this.clock = clock;
    }

    @GetMapping("/api/campanhas/publico")
    public List<ClienteDto> publico() {
        return clientes.findByConsentimentoTrueAndWhatsappIsNotNullOrderByNome().stream().map(ClienteDto::de).toList();
    }

    @GetMapping("/api/campanhas")
    public List<CampanhaDto> listar() {
        return repo.findAll(Sort.by(Sort.Direction.DESC, "id")).stream().limit(100).map(this::dto).toList();
    }

    @GetMapping("/api/campanhas/{id}/destinatarios")
    public List<Destinatario> destinatarios(@PathVariable Long id) {
        if (!repo.existsById(id)) throw new Erros.NaoEncontrado("Disparo não encontrado.");
        List<FollowupJob> js = jobs.findByCampanhaId(id);
        Map<Long, String> nomes = new HashMap<>();
        clientes.findAllById(js.stream().map(FollowupJob::getClienteId).distinct().toList()).forEach(c -> nomes.put(c.getId(), c.getNome()));
        return js.stream().map(j -> new Destinatario(j.getClienteId(), nomes.get(j.getClienteId()), j.getStatus().name(),
                j.getExecutarEm(), j.getExecutadoEm(), j.getDetalhe())).toList();
    }

    @PostMapping("/api/campanhas")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public CampanhaDto criar(@Valid @RequestBody CampanhaEntrada d) {
        Map<Long, Cliente> aptos = new HashMap<>();
        clientes.findByConsentimentoTrueAndWhatsappIsNotNullOrderByNome().forEach(c -> aptos.put(c.getId(), c));
        List<Cliente> escolhidos = new LinkedHashSet<>(d.clienteIds()).stream().map(aptos::get).toList();
        if (escolhidos.contains(null)) throw new Erros.Conflito("Só dá para enviar para quem tem WhatsApp e aceitou receber mensagens.");
        LocalDateTime agora = LocalDateTime.now(clock);
        if (d.agendarPara() != null && d.agendarPara().isBefore(agora.minusMinutes(1))) throw new Erros.Conflito("O horário agendado já passou.");

        Campanha c = new Campanha(d.titulo().trim(), d.texto().trim(), escolhidos.size());
        c.setAgendadaPara(d.agendarPara());
        c = repo.save(c);
        LocalDateTime t = d.agendarPara() == null ? agora : d.agendarPara();
        Map<java.time.LocalDate, Integer> porDia = new HashMap<>();
        // horário e limite vêm de Automações › Horário e limites
        var cfg = config.findById(1L).orElseGet(br.com.marcoslab.lojasandrade.agente.ConfigAgente::new);
        var janela = cfg.janela();
        boolean primeiro = true;
        for (Cliente cl : escolhidos) {
            if (!primeiro) t = t.plusSeconds(90 + sorteio.nextInt(91));
            primeiro = false;
            t = janela.proximo(t);
            while (porDia.getOrDefault(t.toLocalDate(), 0) >= cfg.getDisparosPorDia()) t = janela.proximo(t.toLocalDate().plusDays(1).atTime(janela.abre()));
            porDia.merge(t.toLocalDate(), 1, Integer::sum);
            FollowupJob j = new FollowupJob();
            j.setConversaId(crm.obterConversa(cl.getWhatsapp(), cl.getNome(), null).getId());
            j.setTipo(FollowupJob.Tipo.DISPARO);
            j.setExecutarEm(t);
            j.setCampanhaId(c.getId());
            j.setClienteId(cl.getId());
            jobs.save(j);
        }
        return dto(c);
    }

    @PostMapping("/api/campanhas/{id}/cancelar")
    @Transactional
    public CampanhaDto cancelar(@PathVariable Long id) {
        Campanha c = repo.findById(id).orElseThrow(() -> new Erros.NaoEncontrado("Disparo não encontrado."));
        LocalDateTime agora = LocalDateTime.now(clock);
        jobs.findByCampanhaId(id).stream().filter(j -> j.getStatus() == FollowupJob.Status.PENDENTE).forEach(j -> {
            j.setStatus(FollowupJob.Status.CANCELADO);
            j.setDetalhe("disparo cancelado pela loja");
            j.setExecutadoEm(agora);
            jobs.save(j);
        });
        return dto(c);
    }

    /** O horário permitido mais próximo na janela padrão (segunda a sábado, 8h às 18h). */
    public static LocalDateTime proximoHorario(LocalDateTime t) {
        return br.com.marcoslab.lojasandrade.agente.JanelaEnvio.PADRAO.proximo(t);
    }

    /** {nome} vira o primeiro nome do cliente; o rodapé de saída vai sempre no fim. */
    public static String texto(String modelo, String nomeCliente) {
        String primeiro = nomeCliente == null || nomeCliente.isBlank() ? "" : nomeCliente.strip().split("\\s+")[0];
        return modelo.replace("{nome}", primeiro).replaceAll(" +([,!?.])", "$1").strip() + RODAPE;
    }

    /** Quem responde SAIR ou PARAR deixa de receber disparos (perde o consentimento e sai da fila). */
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void aoReceber(MensagemRecebida e) {
        Mensagem m = mensagens.findById(e.mensagemId()).orElse(null);
        if (m == null || m.getTexto() == null) return;
        String t = Normalizer.normalize(m.getTexto(), Normalizer.Form.NFD).replaceAll("\\p{M}", "").strip().toUpperCase().replaceAll("[^A-Z]", "");
        if (!t.equals("SAIR") && !t.equals("PARAR")) return;
        conversas.findById(e.conversaId()).ifPresent(c ->
                clientes.findFirstByWhatsappIn(ClienteController.variantesDoTelefone(c.getWhatsapp())).ifPresent(cl -> {
                    cl.setConsentimento(false);
                    clientes.save(cl);
                    jobs.findByClienteIdAndTipoAndStatus(cl.getId(), FollowupJob.Tipo.DISPARO.name(), FollowupJob.Status.PENDENTE.name()).forEach(j -> {
                        j.setStatus(FollowupJob.Status.CANCELADO);
                        j.setDetalhe("o cliente pediu para sair");
                        jobs.save(j);
                    });
                    crm.evento(c.getId(), "Cliente pediu para não receber mais disparos (respondeu " + t + ")");
                }));
    }

    private CampanhaDto dto(Campanha c) {
        Map<FollowupJob.Status, Long> n = new HashMap<>();
        jobs.findByCampanhaId(c.getId()).forEach(j -> n.merge(j.getStatus(), 1L, Long::sum));
        return new CampanhaDto(c.getId(), c.getTitulo(), c.getTexto(), c.getCriadaEm(), c.getAgendadaPara(), c.getDestinatarios(),
                n.getOrDefault(FollowupJob.Status.PENDENTE, 0L), n.getOrDefault(FollowupJob.Status.ENVIADO, 0L),
                n.getOrDefault(FollowupJob.Status.FALHOU, 0L), n.getOrDefault(FollowupJob.Status.CANCELADO, 0L));
    }
}
