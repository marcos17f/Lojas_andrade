package br.com.marcoslab.lojasandrade.produto;

import br.com.marcoslab.lojasandrade.erro.Erros;
import br.com.marcoslab.lojasandrade.garantia.CategoriaController.CategoriaRepository;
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
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

/** Produtos do painel e o catálogo público (só ativos e publicados). */
@RestController
public class ProdutoController {

    public interface ProdutoRepository extends JpaRepository<Produto, Long> {
        List<Produto> findByAtivoTrueAndPublicadoTrueOrderByNome();
    }

    public record ProdutoDto(Long id, @NotBlank String nome, @NotNull Long categoriaId,
                             @NotNull @DecimalMin("0.00") BigDecimal preco, String fotoUrl, boolean ativo, boolean publicado,
                             @DecimalMin("0.00") BigDecimal custo, @jakarta.validation.constraints.Min(0) Integer estoqueMinimo) {
        static ProdutoDto de(Produto p) {
            return new ProdutoDto(p.getId(), p.getNome(), p.getCategoriaId(), p.getPreco(), p.getFotoUrl(), p.isAtivo(), p.isPublicado(), p.getCusto(), p.getEstoqueMinimo());
        }

        /** Para o site: sem o custo. */
        static ProdutoDto vitrine(Produto p) {
            return new ProdutoDto(p.getId(), p.getNome(), p.getCategoriaId(), p.getPreco(), p.getFotoUrl(), p.isAtivo(), p.isPublicado(), null, null);
        }
    }

    private final ProdutoRepository repo;
    private final CategoriaRepository categorias;

    public ProdutoController(ProdutoRepository repo, CategoriaRepository categorias) {
        this.repo = repo;
        this.categorias = categorias;
    }

    @GetMapping("/api/publico/catalogo")
    public List<ProdutoDto> catalogo() {
        return repo.findByAtivoTrueAndPublicadoTrueOrderByNome().stream().map(ProdutoDto::vitrine).toList();
    }

    @GetMapping("/api/produtos")
    public List<ProdutoDto> listar() {
        return repo.findAll().stream().map(ProdutoDto::de).toList();
    }

    @PostMapping("/api/produtos")
    @ResponseStatus(HttpStatus.CREATED)
    public ProdutoDto criar(@Valid @RequestBody ProdutoDto d) {
        return ProdutoDto.de(repo.save(aplicar(new Produto(), d)));
    }

    @PutMapping("/api/produtos/{id}")
    public ProdutoDto editar(@PathVariable Long id, @Valid @RequestBody ProdutoDto d) {
        Produto p = repo.findById(id).orElseThrow(() -> new Erros.NaoEncontrado("Produto não encontrado."));
        return ProdutoDto.de(repo.save(aplicar(p, d)));
    }

    private Produto aplicar(Produto p, ProdutoDto d) {
        if (!categorias.existsById(d.categoriaId())) throw new Erros.NaoEncontrado("Categoria não encontrada.");
        String foto = d.fotoUrl() == null || d.fotoUrl().isBlank() ? null : d.fotoUrl().trim();
        if (foto != null && !foto.startsWith("http://") && !foto.startsWith("https://") && !foto.startsWith("/")) {
            throw new Erros.Validacao(Map.of("fotoUrl", "O link da foto deve começar com http://, https:// ou /."));
        }
        p.setNome(d.nome().trim());
        p.setCategoriaId(d.categoriaId());
        p.setPreco(d.preco());
        p.setFotoUrl(foto);
        p.setAtivo(d.ativo());
        p.setPublicado(d.publicado());
        p.setCusto(d.custo());
        p.setEstoqueMinimo(d.estoqueMinimo());
        return p;
    }
}
