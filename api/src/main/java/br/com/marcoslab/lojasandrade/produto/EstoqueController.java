package br.com.marcoslab.lojasandrade.produto;

import br.com.marcoslab.lojasandrade.agenda.UnidadeController.UnidadeRepository;
import br.com.marcoslab.lojasandrade.erro.Erros;
import br.com.marcoslab.lojasandrade.produto.EstoqueService.EstoqueRepository;
import br.com.marcoslab.lojasandrade.produto.ProdutoController.ProdutoRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/** Estoque por unidade (leitura e ajuste). Acesso de DONO e ATENDENTE (ver SegurancaConfig). */
@RestController
public class EstoqueController {

    public record EstoqueDto(@NotNull Long produtoId, @NotNull Long unidadeId, @Min(0) int quantidade) {
        static EstoqueDto de(EstoqueUnidade e) {
            return new EstoqueDto(e.getProdutoId(), e.getUnidadeId(), e.getQuantidade());
        }
    }

    private final EstoqueService servico;
    private final EstoqueRepository estoque;
    private final ProdutoRepository produtos;
    private final UnidadeRepository unidades;

    public EstoqueController(EstoqueService servico, EstoqueRepository estoque, ProdutoRepository produtos, UnidadeRepository unidades) {
        this.servico = servico;
        this.estoque = estoque;
        this.produtos = produtos;
        this.unidades = unidades;
    }

    @GetMapping("/api/estoque")
    public List<EstoqueDto> listar(@RequestParam(required = false) Long unidadeId) {
        return (unidadeId == null ? estoque.findAll() : estoque.findByUnidadeId(unidadeId)).stream().map(EstoqueDto::de).toList();
    }

    @PutMapping("/api/estoque")
    public EstoqueDto definir(@Valid @RequestBody EstoqueDto d) {
        if (!produtos.existsById(d.produtoId())) throw new Erros.NaoEncontrado("Produto não encontrado.");
        if (!unidades.existsById(d.unidadeId())) throw new Erros.NaoEncontrado("Unidade não encontrada.");
        return EstoqueDto.de(servico.definir(d.produtoId(), d.unidadeId(), d.quantidade()));
    }
}
