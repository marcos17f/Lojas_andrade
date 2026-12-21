package br.com.marcoslab.lojasandrade.agenda;

import br.com.marcoslab.lojasandrade.agenda.Agendamento.Estado;
import br.com.marcoslab.lojasandrade.agenda.UnidadeController.UnidadeRepository;
import br.com.marcoslab.lojasandrade.cliente.Aparelho;
import br.com.marcoslab.lojasandrade.cliente.Cliente;
import br.com.marcoslab.lojasandrade.cliente.ClienteController;
import br.com.marcoslab.lojasandrade.cliente.ClienteController.AparelhoRepository;
import br.com.marcoslab.lojasandrade.cliente.ClienteController.ClienteRepository;
import br.com.marcoslab.lojasandrade.erro.Erros;
import br.com.marcoslab.lojasandrade.ordem.OrdemController.OrdemRepository;
import br.com.marcoslab.lojasandrade.ordem.OrdemServico;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

/** Vagas livres e agendamentos de diagnóstico. Agendar reserva a vaga e já abre o rascunho da OS. */
@RestController
public class AgendamentoController {

    public interface AgendamentoRepository extends JpaRepository<Agendamento, Long> {
        @Query("select a from Agendamento a where a.unidadeId = :unidade and a.estado = 'AGENDADO' and a.inicio >= :de and a.inicio < :ate")
        List<Agendamento> ativosNoDia(@Param("unidade") Long unidade, @Param("de") LocalDateTime de, @Param("ate") LocalDateTime ate);

        List<Agendamento> findByEstadoOrderByInicio(String estado);
    }

    public record NovoAgendamento(@NotNull Long unidadeId, @NotBlank String nome, @NotBlank String whatsapp, String marca,
                                  @NotBlank String modelo, @NotBlank String defeito, @NotNull LocalDateTime inicio) {
    }

    public record Remarcacao(@NotNull LocalDateTime inicio) {
    }

    public record AgendamentoDto(Long id, Long unidadeId, Long clienteId, Long aparelhoId, Long ordemId, String numeroOs,
                                 String defeito, LocalDateTime inicio, Estado estado) {
    }

    private static final DateTimeFormatter HORA = DateTimeFormatter.ofPattern("dd/MM 'às' HH:mm");

    private final AgendamentoRepository agendamentos;
    private final UnidadeRepository unidades;
    private final ClienteRepository clientes;
    private final AparelhoRepository aparelhos;
    private final OrdemRepository ordens;
    private final AgendaService agenda;

    public AgendamentoController(AgendamentoRepository agendamentos, UnidadeRepository unidades, ClienteRepository clientes,
                                 AparelhoRepository aparelhos, OrdemRepository ordens, AgendaService agenda) {
        this.agendamentos = agendamentos;
        this.unidades = unidades;
        this.clientes = clientes;
        this.aparelhos = aparelhos;
        this.ordens = ordens;
        this.agenda = agenda;
    }

    private AgendamentoDto dto(Agendamento a) {
        String numero = ordens.findById(a.getOrdemId()).map(OrdemServico::getNumero).orElse(null);
        return new AgendamentoDto(a.getId(), a.getUnidadeId(), a.getClienteId(), a.getAparelhoId(), a.getOrdemId(), numero,
                a.getDefeito(), a.getInicio(), a.getEstado());
    }

    private Agendamento buscar(Long id) {
        return agendamentos.findById(id).orElseThrow(() -> new Erros.NaoEncontrado("Agendamento não encontrado."));
    }

    @GetMapping("/api/vagas")
    public List<LocalDateTime> vagas(@RequestParam Long unidadeId, @RequestParam(defaultValue = "2") int quantidade) {
        if (!unidades.existsById(unidadeId)) throw new Erros.NaoEncontrado("Unidade não encontrada.");
        return agenda.proximasVagas(unidadeId, Math.max(1, Math.min(quantidade, 10)));
    }

    @GetMapping("/api/agendamentos")
    public List<AgendamentoDto> listar() {
        return agendamentos.findByEstadoOrderByInicio(Estado.AGENDADO.name()).stream().map(this::dto).toList();
    }

    /** O mesmo número com ou sem o 55 do Brasil é o mesmo cliente. */
    private static Set<String> variantes(String digitos) {
        String outra = digitos.startsWith("55") && digitos.length() >= 12 ? digitos.substring(2) : "55" + digitos;
        return Set.of(digitos, outra);
    }

    /** Trava a unidade e confere a vaga; sem vaga, recusa já dizendo quais as próximas. */
    private void reservar(Long unidadeId, LocalDateTime inicio) {
        var unidade = unidades.travar(unidadeId).orElseThrow(() -> new Erros.NaoEncontrado("Unidade não encontrada."));
        if (!unidade.isAtiva()) throw new Erros.Conflito("Essa unidade não está atendendo.");
        if (!agenda.temVaga(unidadeId, inicio)) {
            String proximas = agenda.proximasVagas(unidadeId, 2).stream().map(HORA::format).collect(Collectors.joining(" ou "));
            throw new Erros.Conflito("Esse horário não está livre." + (proximas.isEmpty() ? "" : " Próximas vagas: " + proximas + "."));
        }
    }

    @PostMapping("/api/agendamentos")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public AgendamentoDto agendar(@Valid @RequestBody NovoAgendamento d) {
        String digitos = ClienteController.normalizarTelefone(d.whatsapp());
        if (digitos == null) throw new Erros.Validacao(java.util.Map.of("whatsapp", "Informe o telefone com DDD."));
        reservar(d.unidadeId(), d.inicio());

        Cliente cliente = clientes.findFirstByWhatsappIn(variantes(digitos)).orElseGet(() -> {
            Cliente novo = new Cliente();
            novo.setNome(d.nome().trim());
            novo.setWhatsapp(digitos);
            return clientes.save(novo);
        });
        String modelo = d.modelo().trim();
        Aparelho aparelho = aparelhos.findByClienteId(cliente.getId()).stream()
                .filter(a -> a.getModelo().equalsIgnoreCase(modelo)).findFirst()
                .orElseGet(() -> aparelhos.save(new Aparelho(cliente.getId(),
                        d.marca() == null || d.marca().isBlank() ? "Não informada" : d.marca().trim(), modelo, null)));

        OrdemServico os = new OrdemServico();
        os.setClienteId(cliente.getId());
        os.setAparelhoId(aparelho.getId());
        os.setDefeito(d.defeito().trim());
        os.setRascunho(true);
        os.setOrigem("AGENDAMENTO");
        os = ordens.save(os);

        Agendamento a = new Agendamento();
        a.setUnidadeId(d.unidadeId());
        a.setClienteId(cliente.getId());
        a.setAparelhoId(aparelho.getId());
        a.setOrdemId(os.getId());
        a.setDefeito(d.defeito().trim());
        a.setInicio(d.inicio());
        return dto(agendamentos.save(a));
    }

    @PutMapping("/api/agendamentos/{id}/cancelar")
    public AgendamentoDto cancelar(@PathVariable Long id) {
        Agendamento a = buscar(id);
        if (a.getEstado() != Estado.AGENDADO) throw new Erros.Conflito("Esse agendamento não está mais ativo.");
        a.setEstado(Estado.CANCELADO);
        return dto(agendamentos.save(a));
    }

    @PutMapping("/api/agendamentos/{id}/remarcar")
    @Transactional
    public AgendamentoDto remarcar(@PathVariable Long id, @Valid @RequestBody Remarcacao d) {
        Agendamento a = buscar(id);
        if (a.getEstado() != Estado.AGENDADO) throw new Erros.Conflito("Esse agendamento não está mais ativo.");
        reservar(a.getUnidadeId(), d.inicio());
        a.setInicio(d.inicio());
        return dto(agendamentos.save(a));
    }
}
