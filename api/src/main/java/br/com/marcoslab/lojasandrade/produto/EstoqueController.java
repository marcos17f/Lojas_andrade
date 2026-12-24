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
    private final MovimentoEstoque.MovimentoRepository movimentos;

    public EstoqueController(EstoqueService servico, EstoqueRepository estoque, ProdutoRepository produtos, UnidadeRepository unidades,
                             MovimentoEstoque.MovimentoRepository movimentos) {
        this.movimentos = movimentos;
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
    public EstoqueDto definir(@Valid @RequestBody EstoqueDto d, org.springframework.security.core.Authentication quem) {
        existe(d.produtoId(), d.unidadeId());
        return EstoqueDto.de(servico.definir(d.produtoId(), d.unidadeId(), d.quantidade(), quem.getName()));
    }

    private void existe(Long produtoId, Long unidadeId) {
        if (!produtos.existsById(produtoId)) throw new Erros.NaoEncontrado("Produto não encontrado.");
        if (!unidades.existsById(unidadeId)) throw new Erros.NaoEncontrado("Unidade não encontrada.");
    }

    public record MovimentoEntrada(@NotNull Long produtoId, @NotNull Long unidadeId, @NotNull MovimentoEstoque.Tipo tipo, @Min(0) int quantidade,
                                   @jakarta.validation.constraints.Size(max = 200) String motivo) {
    }

    public record MovimentoDto(Long id, Long produtoId, String produto, Long unidadeId, MovimentoEstoque.Tipo tipo, int quantidade, int saldo, String motivo,
                               String usuario, java.time.LocalDateTime criadoEm) {
    }

    /** Lançamento manual: só entrada, saída e balanço (venda e OS são registradas sozinhas). */
    @org.springframework.web.bind.annotation.PostMapping("/api/estoque/movimentos")
    @org.springframework.web.bind.annotation.ResponseStatus(org.springframework.http.HttpStatus.CREATED)
    public EstoqueDto movimentar(@Valid @RequestBody MovimentoEntrada d, org.springframework.security.core.Authentication quem) {
        existe(d.produtoId(), d.unidadeId());
        if (d.tipo() == MovimentoEstoque.Tipo.VENDA || d.tipo() == MovimentoEstoque.Tipo.OS) {
            throw new Erros.Validacao(java.util.Map.of("tipo", "Venda e OS baixam o estoque sozinhas."));
        }
        String motivo = d.motivo() == null || d.motivo().isBlank() ? null : d.motivo().strip();
        return EstoqueDto.de(servico.movimentar(d.produtoId(), d.unidadeId(), d.tipo(), d.quantidade(), motivo, quem.getName()));
    }

    /** Histórico (até 500 linhas) do período, de um produto ou de todos. */
    @GetMapping("/api/estoque/movimentos")
    public List<MovimentoDto> movimentos(@RequestParam(required = false) Long produtoId,
                                         @RequestParam @org.springframework.format.annotation.DateTimeFormat(iso = org.springframework.format.annotation.DateTimeFormat.ISO.DATE) java.time.LocalDate de,
                                         @RequestParam @org.springframework.format.annotation.DateTimeFormat(iso = org.springframework.format.annotation.DateTimeFormat.ISO.DATE) java.time.LocalDate ate) {
        var ini = de.atStartOfDay();
        var fim = ate.plusDays(1).atStartOfDay();
        var lista = produtoId == null ? movimentos.findTop500ByCriadoEmBetweenOrderByIdDesc(ini, fim)
                : movimentos.findTop500ByProdutoIdAndCriadoEmBetweenOrderByIdDesc(produtoId, ini, fim);
        java.util.Map<Long, String> nomes = new java.util.HashMap<>();
        produtos.findAllById(lista.stream().map(MovimentoEstoque::getProdutoId).distinct().toList()).forEach(p -> nomes.put(p.getId(), p.getNome()));
        return lista.stream().map(m -> new MovimentoDto(m.getId(), m.getProdutoId(), nomes.get(m.getProdutoId()), m.getUnidadeId(), m.getTipo(), m.getQuantidade(),
                m.getSaldo(), m.getMotivo(), m.getUsuario(), m.getCriadoEm())).toList();
    }
}
