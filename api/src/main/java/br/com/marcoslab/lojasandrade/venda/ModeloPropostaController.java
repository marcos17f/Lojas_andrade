package br.com.marcoslab.lojasandrade.venda;

import br.com.marcoslab.lojasandrade.erro.Erros;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDateTime;
import java.util.List;

/** Modelos de proposta (DONO e ATENDENTE, como as propostas): título, itens, observações e validade para reaproveitar. */
@RestController
public class ModeloPropostaController {

    @Entity
    @Table(name = "modelo_proposta")
    public static class ModeloProposta {
        @Id
        @GeneratedValue(strategy = GenerationType.IDENTITY)
        Long id;
        @Column(nullable = false)
        String nome;
        @Column(nullable = false)
        String titulo;
        String observacoes;
        @Column(name = "validade_dias", nullable = false)
        int validadeDias;
        /** [{produtoId, qtd}] em JSON. */
        @Column(nullable = false)
        String itens;
        @Column(name = "criado_em", nullable = false)
        LocalDateTime criadoEm = LocalDateTime.now();
    }

    public interface ModeloRepository extends JpaRepository<ModeloProposta, Long> {
    }

    public record Item(@NotNull Long produtoId, @Min(1) int qtd) {
    }

    public record ModeloEntrada(@NotBlank @Size(max = 80) String nome, @NotBlank @Size(max = 120) String titulo, @Size(max = 1000) String observacoes,
                                @Min(0) @Max(365) int validadeDias, @NotEmpty @Size(max = 100) List<@Valid Item> itens) {
    }

    public record ModeloDto(Long id, String nome, String titulo, String observacoes, int validadeDias, List<Item> itens) {
    }

    private final ModeloRepository repo;
    private final ObjectMapper json;

    public ModeloPropostaController(ModeloRepository repo, ObjectMapper json) {
        this.repo = repo;
        this.json = json;
    }

    private ModeloDto dto(ModeloProposta m) {
        try {
            return new ModeloDto(m.id, m.nome, m.titulo, m.observacoes, m.validadeDias, json.readValue(m.itens, new TypeReference<List<Item>>() { }));
        } catch (JsonProcessingException e) {
            return new ModeloDto(m.id, m.nome, m.titulo, m.observacoes, m.validadeDias, List.of());
        }
    }

    @GetMapping("/api/propostas/modelos")
    public List<ModeloDto> listar() {
        return repo.findAll(Sort.by("nome")).stream().map(this::dto).toList();
    }

    @PostMapping("/api/propostas/modelos")
    @ResponseStatus(HttpStatus.CREATED)
    public ModeloDto criar(@Valid @RequestBody ModeloEntrada d) throws JsonProcessingException {
        ModeloProposta m = new ModeloProposta();
        m.nome = d.nome().strip();
        m.titulo = d.titulo().strip();
        m.observacoes = d.observacoes() == null || d.observacoes().isBlank() ? null : d.observacoes().strip();
        m.validadeDias = d.validadeDias();
        m.itens = json.writeValueAsString(d.itens());
        return dto(repo.save(m));
    }

    @DeleteMapping("/api/propostas/modelos/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void excluir(@PathVariable Long id) {
        if (!repo.existsById(id)) throw new Erros.NaoEncontrado("Modelo não encontrado.");
        repo.deleteById(id);
    }
}
