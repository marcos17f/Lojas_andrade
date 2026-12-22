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

    private static boolean temDigito(String w) {
        return w.chars().anyMatch(Character::isDigit);
    }

    /** Palavras que fazem parte do nome do modelo: com o número, precisam bater todas ("iPhone 14 Pro Max" não é "iPhone 14"). */
    private static final Set<String> MARCAS_DE_MODELO = Set.of("iphone", "galaxy", "moto", "redmi", "note", "poco", "edge");
    /** Só contam depois do número ("iPhone 15 pro max"): antes dele, "pro" é "para o" ("capinha pro iPhone 15"). */
    private static final Set<String> SUFIXOS_DE_MODELO = Set.of("pro", "max", "plus", "ultra", "mini", "lite");

    /** As palavras do modelo pedido (marca, número e sufixos depois do número); vazio se a consulta não tem número. */
    static List<String> modeloDa(List<String> palavras) {
        int numero = -1;
        for (int i = 0; i < palavras.size(); i++) if (temDigito(palavras.get(i))) { numero = i; break; }
        if (numero < 0) return List.of();
        List<String> m = new java.util.ArrayList<>();
        for (int i = 0; i < palavras.size(); i++) {
            String w = palavras.get(i);
            if (temDigito(w) || MARCAS_DE_MODELO.contains(w) || (i > numero && SUFIXOS_DE_MODELO.contains(w))) m.add(w);
        }
        return m;
    }

    /**
     * Até 3 produtos ativos cujo nome combina com as palavras da consulta, do que mais combina para o que menos.
     * Se a consulta traz um número de modelo ("15", "a16", "g24"), o produto precisa ter o modelo inteiro (número e palavras como
     * "pro max", "note"): quem pede capinha do iPhone 14 Pro Max não recebe a do iPhone 14 nem a do Redmi Note 14.
     * "Sem fio" vira bluetooth e tira os produtos "com fio".
     */
    public List<ProdutoEmEstoque> buscar(String consulta) {
        String q = norm(consulta);
        boolean semFio = q.contains("sem fio");
        if (semFio) q = q.replace("sem fio", "bluetooth");
        List<String> palavras = java.util.Arrays.stream(q.split("\\W+"))
                .filter(w -> (w.length() >= 4 || temDigito(w) || SUFIXOS_DE_MODELO.contains(w)) && !PALAVRAS_VAZIAS.contains(w)).toList();
        if (palavras.isEmpty()) return List.of();
        List<String> modelo = modeloDa(palavras);
        record Pontuado(Produto p, long pontos) {
        }
        return produtos.findAll().stream().filter(Produto::isAtivo)
                .filter(p -> !(semFio && norm(p.getNome()).contains("com fio")))
                .filter(p -> {
                    List<String> doNome = List.of(norm(p.getNome()).split("\\W+"));
                    return doNome.containsAll(modelo);
                })
                .map(p -> {
                    String nome = norm(p.getNome());
                    List<String> doNome = List.of(nome.split("\\W+"));
                    return new Pontuado(p, palavras.stream().filter(w -> modelo.contains(w) ? doNome.contains(w) : !SUFIXOS_DE_MODELO.contains(w) && nome.contains(w)).count());
                })
                .filter(x -> x.pontos() > 0)
                // empate: o nome mais curto é o modelo exato ("iPhone 16" antes de "iPhone 16 Pro Max")
                .sorted(Comparator.comparingLong(Pontuado::pontos).reversed().thenComparing(x -> x.p().getNome().length()).thenComparing(x -> x.p().getNome()))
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

    /**
     * Para a entrega da OS: abate o que der sem lançar erro (um erro aqui desfaria a entrega inteira).
     * Devolve false quando faltou peça; o estoque nunca fica negativo.
     */
    @Transactional
    public boolean baixarSePuder(Long produtoId, Long unidadeId, int quantidade) {
        if (unidadeId == null || quantidade <= 0) return true;
        var linha = estoque.travar(produtoId, unidadeId);
        if (linha.isEmpty()) return true; // sem controle de estoque para esse produto nessa loja
        EstoqueUnidade e = linha.get();
        boolean deu = e.getQuantidade() >= quantidade;
        e.setQuantidade(Math.max(0, e.getQuantidade() - quantidade));
        estoque.save(e);
        return deu;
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
