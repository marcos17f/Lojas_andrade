package br.com.marcoslab.lojasandrade.preco;

import br.com.marcoslab.lojasandrade.erro.Erros;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.util.Comparator;
import java.util.List;
import java.util.Map;

/** Tabela de preços. O orçamento só sai daqui: sem linha cadastrada, a resposta é "sem preço", nunca uma estimativa. */
@RestController
public class PrecoController {

    public interface PrecoRepository extends JpaRepository<PrecoServico, Long> {
        List<PrecoServico> findByServicoIgnoreCaseAndModeloIgnoreCase(String servico, String modelo);
    }

    public record PrecoDto(Long id, @NotBlank String servico, @NotBlank String modelo, Long unidadeId,
                           @NotNull @DecimalMin("0.00") BigDecimal valorMin, @NotNull BigDecimal valorMax, String observacao) {
        static PrecoDto de(PrecoServico p) {
            return new PrecoDto(p.getId(), p.getServico(), p.getModelo(), p.getUnidadeId(), p.getValorMin(), p.getValorMax(), p.getObservacao());
        }
    }

    /** {@code encontrado = false} quando não há linha: quem chama diz que o técnico confirma na avaliação. */
    public record Orcamento(boolean encontrado, PrecoDto preco) {
    }

    private final PrecoRepository precos;

    public PrecoController(PrecoRepository precos) {
        this.precos = precos;
    }

    private PrecoServico aplicar(PrecoServico p, PrecoDto d) {
        if (d.valorMax().compareTo(d.valorMin()) < 0) {
            throw new Erros.Validacao(Map.of("valorMax", "O valor máximo não pode ser menor que o mínimo."));
        }
        p.setServico(d.servico().trim());
        p.setModelo(d.modelo().trim());
        p.setUnidadeId(d.unidadeId());
        p.setValorMin(d.valorMin());
        p.setValorMax(d.valorMax());
        p.setObservacao(d.observacao() == null || d.observacao().isBlank() ? null : d.observacao().trim());
        return precos.save(p);
    }

    @GetMapping("/api/precos")
    public List<PrecoDto> listar() {
        return precos.findAll().stream().map(PrecoDto::de).toList();
    }

    @PostMapping("/api/precos")
    @ResponseStatus(HttpStatus.CREATED)
    public PrecoDto criar(@Valid @RequestBody PrecoDto d) {
        return PrecoDto.de(aplicar(new PrecoServico(), d));
    }

    @PutMapping("/api/precos/{id}")
    public PrecoDto editar(@PathVariable Long id, @Valid @RequestBody PrecoDto d) {
        var p = precos.findById(id).orElseThrow(() -> new Erros.NaoEncontrado("Preço não encontrado."));
        return PrecoDto.de(aplicar(p, d));
    }

    /** A linha da unidade pedida vence a linha geral (sem unidade). */
    @GetMapping("/api/precos/consulta")
    public Orcamento consultar(@RequestParam String servico, @RequestParam String modelo, @RequestParam(required = false) Long unidadeId) {
        return precos.findByServicoIgnoreCaseAndModeloIgnoreCase(servico.trim(), modelo.trim()).stream()
                .filter(p -> p.getUnidadeId() == null || p.getUnidadeId().equals(unidadeId))
                .max(Comparator.comparing(p -> p.getUnidadeId() != null))
                .map(p -> new Orcamento(true, PrecoDto.de(p)))
                .orElse(new Orcamento(false, null));
    }
}
