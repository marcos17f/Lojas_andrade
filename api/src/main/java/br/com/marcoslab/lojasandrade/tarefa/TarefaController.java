package br.com.marcoslab.lojasandrade.tarefa;

import br.com.marcoslab.lojasandrade.cliente.ClienteController.ClienteRepository;
import br.com.marcoslab.lojasandrade.erro.Erros;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** Tarefas da equipe: abertas (por prazo) e as concluídas recentes. Qualquer perfil logado usa. */
@RestController
public class TarefaController {

    public interface TarefaRepository extends JpaRepository<Tarefa, Long> {
        List<Tarefa> findByConcluidaFalseOrderByPrazoAscIdAsc();

        List<Tarefa> findTop200ByConcluidaTrueOrderByConcluidaEmDesc();
    }

    public record TarefaEntrada(@NotBlank @Size(max = 120) String titulo, @Size(max = 1000) String descricao,
                                @Pattern(regexp = "Ligar|WhatsApp|Visita|Reunião|Cobrança|Outro") String tipo,
                                @Pattern(regexp = "Urgente|Alta|Média|Baixa") String prioridade,
                                @Size(max = 120) String responsavel, LocalDate prazo, Long clienteId) {
    }

    public record TarefaDto(Long id, String titulo, String descricao, String tipo, String prioridade, String responsavel, LocalDate prazo,
                            Long clienteId, String clienteNome, boolean concluida, LocalDateTime concluidaEm, String criadaPor, LocalDateTime criadaEm) {
    }

    private final TarefaRepository repo;
    private final ClienteRepository clientes;
    private final Clock clock;

    public TarefaController(TarefaRepository repo, ClienteRepository clientes, Clock clock) {
        this.repo = repo;
        this.clientes = clientes;
        this.clock = clock;
    }

    @GetMapping("/api/tarefas")
    public List<TarefaDto> listar(@RequestParam(defaultValue = "false") boolean concluidas) {
        List<Tarefa> ts = concluidas ? repo.findTop200ByConcluidaTrueOrderByConcluidaEmDesc() : repo.findByConcluidaFalseOrderByPrazoAscIdAsc();
        Map<Long, String> nomes = new HashMap<>();
        clientes.findAllById(ts.stream().map(Tarefa::getClienteId).filter(java.util.Objects::nonNull).distinct().toList())
                .forEach(c -> nomes.put(c.getId(), c.getNome()));
        return ts.stream().map(t -> dto(t, nomes.get(t.getClienteId()))).toList();
    }

    @PostMapping("/api/tarefas")
    @ResponseStatus(HttpStatus.CREATED)
    public TarefaDto criar(@Valid @RequestBody TarefaEntrada d, Authentication quem) {
        Tarefa t = new Tarefa();
        t.setCriadaPor(quem == null ? null : quem.getName());
        return salvar(t, d);
    }

    @PutMapping("/api/tarefas/{id}")
    public TarefaDto editar(@PathVariable Long id, @Valid @RequestBody TarefaEntrada d) {
        return salvar(achar(id), d);
    }

    /** Marca ou desmarca como concluída. */
    @PostMapping("/api/tarefas/{id}/concluir")
    @Transactional
    public TarefaDto concluir(@PathVariable Long id, @RequestParam(defaultValue = "true") boolean feita) {
        Tarefa t = achar(id);
        t.setConcluida(feita);
        t.setConcluidaEm(feita ? LocalDateTime.now(clock) : null);
        return dto(repo.save(t), nomeCliente(t.getClienteId()));
    }

    @DeleteMapping("/api/tarefas/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void excluir(@PathVariable Long id) {
        repo.delete(achar(id));
    }

    private Tarefa achar(Long id) {
        return repo.findById(id).orElseThrow(() -> new Erros.NaoEncontrado("Tarefa não encontrada."));
    }

    private TarefaDto salvar(Tarefa t, TarefaEntrada d) {
        if (d.clienteId() != null && !clientes.existsById(d.clienteId())) throw new Erros.NaoEncontrado("Cliente não encontrado.");
        t.setTitulo(d.titulo().trim());
        t.setDescricao(d.descricao() == null || d.descricao().isBlank() ? null : d.descricao().trim());
        t.setTipo(d.tipo() == null ? "Outro" : d.tipo());
        t.setPrioridade(d.prioridade() == null ? "Média" : d.prioridade());
        t.setResponsavel(d.responsavel() == null || d.responsavel().isBlank() ? null : d.responsavel().trim());
        t.setPrazo(d.prazo());
        t.setClienteId(d.clienteId());
        return dto(repo.save(t), nomeCliente(d.clienteId()));
    }

    private String nomeCliente(Long id) {
        return id == null ? null : clientes.findById(id).map(c -> c.getNome()).orElse(null);
    }

    private static TarefaDto dto(Tarefa t, String clienteNome) {
        return new TarefaDto(t.getId(), t.getTitulo(), t.getDescricao(), t.getTipo(), t.getPrioridade(), t.getResponsavel(), t.getPrazo(),
                t.getClienteId(), clienteNome, t.isConcluida(), t.getConcluidaEm(), t.getCriadaPor(), t.getCriadaEm());
    }
}
