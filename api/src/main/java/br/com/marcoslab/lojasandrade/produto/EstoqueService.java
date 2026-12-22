package br.com.marcoslab.lojasandrade.produto;

import br.com.marcoslab.lojasandrade.erro.Erros;
import br.com.marcoslab.lojasandrade.produto.ProdutoController.ProdutoRepository;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.text.Normalizer;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;
import java.util.Set;

/** Consulta e ajuste do estoque por unidade. Produto sem linha de estoque tem quantidade 0: nunca se afirma que tem. */
@Service
public class EstoqueService {

    public interface EstoqueRepository extends JpaRepository<EstoqueUnidade, Long> {
        List<EstoqueUnidade> findByProdutoId(Long produtoId);

        Optional<EstoqueUnidade> findByProdutoIdAndUnidadeId(Long produtoId, Long unidadeId);

        @Lock(LockModeType.PESSIMISTIC_WRITE)
        @Query("select e from EstoqueUnidade e where e.produtoId = :produtoId and e.unidadeId = :unidadeId")
        Optional<EstoqueUnidade> travar(@Param("produtoId") Long produtoId, @Param("unidadeId") Long unidadeId);

        List<EstoqueUnidade> findByUnidadeId(Long unidadeId);
    }

    public record ProdutoEmEstoque(Long produtoId, String nome, BigDecimal preco, int quantidade) {
    }

    private static final Set<String> PALAVRAS_VAZIAS = Set.of("tem", "voces", "voce", "quero", "queria", "comprar", "uma", "uns", "para", "que", "preco",
            "valor", "quanto", "custa", "gostaria", "algum", "alguma", "pra", "com", "por", "favor", "aqui", "loja", "disponivel", "estoque");

    private final ProdutoRepository produtos;
    private final EstoqueRepository estoque;

    public EstoqueService(ProdutoRepository produtos, EstoqueRepository estoque) {
        this.produtos = produtos;
        this.estoque = estoque;
    }

    static String norm(String s) {
        return Normalizer.normalize(s == null ? "" : s.toLowerCase(), Normalizer.Form.NFD).replaceAll("\\p{M}", "");
    }

    /** Até 3 produtos ativos cujo nome combina com as palavras da consulta, do que mais combina para o que menos. */
    public List<ProdutoEmEstoque> buscar(String consulta) {
        List<String> palavras = java.util.Arrays.stream(norm(consulta).split("\\W+")).filter(w -> w.length() >= 4 && !PALAVRAS_VAZIAS.contains(w)).toList();
        if (palavras.isEmpty()) return List.of();
        record Pontuado(Produto p, long pontos) {
        }
        return produtos.findAll().stream().filter(Produto::isAtivo)
                .map(p -> new Pontuado(p, palavras.stream().filter(w -> norm(p.getNome()).contains(w)).count()))
                .filter(x -> x.pontos() > 0)
                .sorted(Comparator.comparingLong(Pontuado::pontos).reversed().thenComparing(x -> x.p().getNome()))
                .limit(3)
                .map(x -> new ProdutoEmEstoque(x.p().getId(), x.p().getNome(), x.p().getPreco(), quantidade(x.p().getId()))).toList();
    }

    public int quantidade(Long produtoId) {
        return estoque.findByProdutoId(produtoId).stream().mapToInt(EstoqueUnidade::getQuantidade).sum();
    }

    @Transactional
    public EstoqueUnidade definir(Long produtoId, Long unidadeId, int quantidade) {
        EstoqueUnidade e = estoque.findByProdutoIdAndUnidadeId(produtoId, unidadeId).orElseGet(() -> new EstoqueUnidade(produtoId, unidadeId, 0));
        e.setQuantidade(quantidade);
        return estoque.save(e);
    }

    /** Se houver controle de estoque para o produto na unidade, trava a linha e abate a quantidade vendida. */
    @Transactional
    public void baixar(Long produtoId, Long unidadeId, int quantidade) {
        if (unidadeId == null || quantidade <= 0) return;
        estoque.travar(produtoId, unidadeId).ifPresent(e -> {
            if (e.getQuantidade() < quantidade) {
                throw new Erros.Conflito("Estoque insuficiente para a venda.");
            }
            e.setQuantidade(e.getQuantidade() - quantidade);
            estoque.save(e);
        });
    }
}
