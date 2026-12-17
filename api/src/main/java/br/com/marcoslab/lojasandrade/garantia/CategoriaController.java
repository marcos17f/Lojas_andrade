package br.com.marcoslab.lojasandrade.garantia;

import br.com.marcoslab.lojasandrade.erro.Erros;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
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

import java.util.List;

@RestController
public class CategoriaController {

    public interface CategoriaRepository extends JpaRepository<Categoria, Long> {
    }

    public record CategoriaDto(Long id, @NotBlank String nome, @Min(0) int garantiaDias) {
        static CategoriaDto de(Categoria c) {
            return new CategoriaDto(c.getId(), c.getNome(), c.getGarantiaDias());
        }
    }

    private final CategoriaRepository repo;

    public CategoriaController(CategoriaRepository repo) {
        this.repo = repo;
    }

    @GetMapping("/api/categorias")
    public List<CategoriaDto> listar() {
        return repo.findAll(Sort.by("nome")).stream().map(CategoriaDto::de).toList();
    }

    /** O site público precisa dos nomes das categorias do catálogo. */
    @GetMapping("/api/publico/categorias")
    public List<CategoriaDto> listarPublicas() {
        return listar();
    }

    @PostMapping("/api/categorias")
    @ResponseStatus(HttpStatus.CREATED)
    public CategoriaDto criar(@Valid @RequestBody CategoriaDto d) {
        return CategoriaDto.de(repo.save(new Categoria(d.nome(), d.garantiaDias())));
    }

    @PutMapping("/api/categorias/{id}")
    public CategoriaDto editar(@PathVariable Long id, @Valid @RequestBody CategoriaDto d) {
        Categoria c = repo.findById(id).orElseThrow(() -> new Erros.NaoEncontrado("Categoria não encontrada."));
        c.setNome(d.nome());
        c.setGarantiaDias(d.garantiaDias());
        return CategoriaDto.de(repo.save(c));
    }
}
