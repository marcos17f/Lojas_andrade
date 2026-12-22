package br.com.marcoslab.lojasandrade.servico;

import br.com.marcoslab.lojasandrade.erro.Erros;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.util.List;

/** Cadastro de serviços (mão de obra). Todos leem; só o dono cria e edita (ver SegurancaConfig). */
@RestController
public class ServicoController {

    public interface ServicoRepository extends JpaRepository<Servico, Long> {
        boolean existsByNomeIgnoreCase(String nome);
    }

    public record ServicoDto(Long id, @NotBlank @Size(max = 120) String nome, @NotNull @DecimalMin("0.00") BigDecimal preco,
                             @Min(0) int prazoDias, @Min(0) int garantiaDias, boolean ativo) {
        static ServicoDto de(Servico s) {
            return new ServicoDto(s.getId(), s.getNome(), s.getPreco(), s.getPrazoDias(), s.getGarantiaDias(), s.isAtivo());
        }
    }

    private final ServicoRepository servicos;

    public ServicoController(ServicoRepository servicos) {
        this.servicos = servicos;
    }

    private static void copiar(ServicoDto d, Servico s) {
        s.setNome(d.nome().trim());
        s.setPreco(d.preco());
        s.setPrazoDias(d.prazoDias());
        s.setGarantiaDias(d.garantiaDias());
        s.setAtivo(d.ativo());
    }

    @GetMapping("/api/servicos")
    public List<ServicoDto> listar() {
        return servicos.findAll(Sort.by("nome")).stream().map(ServicoDto::de).toList();
    }

    @PostMapping("/api/servicos")
    @ResponseStatus(HttpStatus.CREATED)
    public ServicoDto criar(@Valid @RequestBody ServicoDto d) {
        if (servicos.existsByNomeIgnoreCase(d.nome().trim())) throw new Erros.Conflito("Já existe um serviço com esse nome.");
        Servico s = new Servico();
        copiar(d, s);
        return ServicoDto.de(servicos.save(s));
    }

    @PutMapping("/api/servicos/{id}")
    public ServicoDto editar(@PathVariable Long id, @Valid @RequestBody ServicoDto d) {
        Servico s = servicos.findById(id).orElseThrow(() -> new Erros.NaoEncontrado("Serviço não encontrado."));
        copiar(d, s);
        return ServicoDto.de(servicos.save(s));
    }
}
