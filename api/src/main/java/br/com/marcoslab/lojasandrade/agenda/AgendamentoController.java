package br.com.marcoslab.lojasandrade.agenda;

import br.com.marcoslab.lojasandrade.agenda.Agendamento.Estado;
import br.com.marcoslab.lojasandrade.agenda.AgendamentoService.Agendado;
import br.com.marcoslab.lojasandrade.agenda.UnidadeController.UnidadeRepository;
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
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;

/** Vagas livres e agendamentos de diagnóstico. Agendar reserva a vaga e já abre o rascunho da OS. */
@RestController
public class AgendamentoController {

    public interface AgendamentoRepository extends JpaRepository<Agendamento, Long> {
        @Query("select a from Agendamento a where a.unidadeId = :unidade and a.estado = 'AGENDADO' and a.inicio >= :de and a.inicio < :ate")
        List<Agendamento> ativosNoDia(@Param("unidade") Long unidade, @Param("de") LocalDateTime de, @Param("ate") LocalDateTime ate);

        List<Agendamento> findByEstadoOrderByInicio(String estado);

        Optional<Agendamento> findByOrdemId(Long ordemId);
    }

    public record NovoAgendamento(@NotNull Long unidadeId, @NotBlank String nome, @NotBlank String whatsapp, String marca,
                                  @NotBlank String modelo, @NotBlank String defeito, @NotNull LocalDateTime inicio) {
    }

    public record Remarcacao(@NotNull LocalDateTime inicio) {
    }

    public record AgendamentoDto(Long id, Long unidadeId, Long clienteId, Long aparelhoId, Long ordemId, String numeroOs,
                                 String defeito, LocalDateTime inicio, Estado estado) {
    }

    private final AgendamentoRepository agendamentos;
    private final UnidadeRepository unidades;
    private final OrdemRepository ordens;
    private final AgendaService agenda;
    private final AgendamentoService servico;

    public AgendamentoController(AgendamentoRepository agendamentos, UnidadeRepository unidades, OrdemRepository ordens,
                                 AgendaService agenda, AgendamentoService servico) {
        this.agendamentos = agendamentos;
        this.unidades = unidades;
        this.ordens = ordens;
        this.agenda = agenda;
        this.servico = servico;
    }

    private AgendamentoDto dto(Agendamento a) {
        String numero = ordens.findById(a.getOrdemId()).map(OrdemServico::getNumero).orElse(null);
        return new AgendamentoDto(a.getId(), a.getUnidadeId(), a.getClienteId(), a.getAparelhoId(), a.getOrdemId(), numero,
                a.getDefeito(), a.getInicio(), a.getEstado());
    }

    @GetMapping("/api/vagas")
    public List<LocalDateTime> vagas(@RequestParam Long unidadeId, @RequestParam(defaultValue = "2") int quantidade) {
        if (!unidades.existsById(unidadeId)) throw new Erros.NaoEncontrado("Unidade não encontrada.");
        return agenda.proximasVagas(unidadeId, Math.max(1, Math.min(quantidade, 10)));
    }

    @GetMapping("/api/agendamentos")
    public List<AgendamentoDto> listar() {
        List<Agendamento> lista = agendamentos.findByEstadoOrderByInicio(Estado.AGENDADO.name());
        if (lista.isEmpty()) return List.of();
        Map<Long, String> numeros = ordens.findAllById(lista.stream().map(Agendamento::getOrdemId).distinct().toList())
                .stream().collect(Collectors.toMap(OrdemServico::getId, OrdemServico::getNumero));
        return lista.stream().map(a -> new AgendamentoDto(a.getId(), a.getUnidadeId(), a.getClienteId(), a.getAparelhoId(), a.getOrdemId(),
                numeros.get(a.getOrdemId()), a.getDefeito(), a.getInicio(), a.getEstado())).toList();
    }

    @PostMapping("/api/agendamentos")
    @ResponseStatus(HttpStatus.CREATED)
    public AgendamentoDto agendar(@Valid @RequestBody NovoAgendamento d) {
        Agendado r = servico.agendar(d.unidadeId(), d.nome(), d.whatsapp(), d.marca(), d.modelo(), d.defeito(), d.inicio());
        return new AgendamentoDto(r.agendamento().getId(), r.agendamento().getUnidadeId(), r.agendamento().getClienteId(),
                r.agendamento().getAparelhoId(), r.agendamento().getOrdemId(), r.numeroOs(), r.agendamento().getDefeito(),
                r.agendamento().getInicio(), r.agendamento().getEstado());
    }

    @PutMapping("/api/agendamentos/{id}/cancelar")
    public AgendamentoDto cancelar(@PathVariable Long id) {
        return dto(servico.cancelar(id));
    }

    @PutMapping("/api/agendamentos/{id}/remarcar")
    public AgendamentoDto remarcar(@PathVariable Long id, @Valid @RequestBody Remarcacao d) {
        return dto(servico.remarcar(id, d.inicio()));
    }
}
