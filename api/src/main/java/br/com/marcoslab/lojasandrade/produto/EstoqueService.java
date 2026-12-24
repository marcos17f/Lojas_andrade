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

/** Consulta e ajuste do estoque por unidade. Produto sem linha de estoque não tem quantidade controlada: nunca se afirma que tem. */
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

    /** quantidade nula = sem linha de estoque (a loja não controla a quantidade desse produto). */
    public record ProdutoEmEstoque(Long produtoId, String nome, BigDecimal preco, Integer quantidade) {
    }

    private static final Set<String> PALAVRAS_VAZIAS = Set.of("tem", "voces", "voce", "quero", "queria", "comprar", "uma", "uns", "para", "que", "preco",
            "valor", "quanto", "custa", "gostaria", "algum", "alguma", "pra", "com", "por", "favor", "aqui", "loja", "disponivel", "estoque");

    private final ProdutoRepository produtos;
    private final EstoqueRepository estoque;
    private final MovimentoEstoque.MovimentoRepository movimentos;

    public EstoqueService(ProdutoRepository produtos, EstoqueRepository estoque, MovimentoEstoque.MovimentoRepository movimentos) {
        this.produtos = produtos;
        this.estoque = estoque;
        this.movimentos = movimentos;
    }

    private void registrar(EstoqueUnidade e, MovimentoEstoque.Tipo tipo, int delta, String motivo, String usuario) {
        movimentos.save(new MovimentoEstoque(e.getProdutoId(), e.getUnidadeId(), tipo, delta, e.getQuantidade(), motivo, usuario, java.time.LocalDateTime.now()));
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

    /** Como o cliente fala → como o produto aparece no cadastro (nomes vindos do Hiper: "FONTE", "CAIXA DE SOM", "V8"). */
    private static final java.util.Map<String, List<String>> SINONIMOS = java.util.Map.ofEntries(
            java.util.Map.entry("carregador", List.of("fonte", "carregador")),
            java.util.Map.entry("caixinha", List.of("caixa", "caixinha")),
            java.util.Map.entry("capa", List.of("capinha", "capa")),
            java.util.Map.entry("capinhas", List.of("capinha")),
            java.util.Map.entry("peliculas", List.of("pelicula")),
            java.util.Map.entry("relogio", List.of("relogio", "smartwatch", "watch")),
            java.util.Map.entry("smartwatch", List.of("smartwatch", "relogio", "watch")),
            java.util.Map.entry("micro", List.of("micro", "v8")),
            java.util.Map.entry("lightning", List.of("lightning", "iphone")),
            java.util.Map.entry("memoria", List.of("memoria", "cartao")),
            java.util.Map.entry("fones", List.of("fone")));

    private static boolean nomeTem(String nome, String palavra) {
        return SINONIMOS.getOrDefault(palavra, List.of(palavra)).stream().anyMatch(nome::contains);
    }

    /** Especificação técnica, não modelo de aparelho: 20w, 128gb, 2m, 3.1a, 10000mah. */
    static boolean ehEspecificacao(String w) {
        return w.matches("\\d+([.,]\\d+)?(w|gb|tb|mb|mah|m|cm|mm|v|a)");
    }

    /** O nome fala de um aparelho específico ("Capinha iPhone 11", "Galaxy A16"): não serve como produto genérico para outro modelo. */
    static boolean nomeDeOutroModelo(List<String> doNome) {
        for (int i = 0; i + 1 < doNome.size(); i++) if (MARCAS_DE_MODELO.contains(doNome.get(i)) && temDigito(doNome.get(i + 1))) return true;
        return false;
    }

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
     * Se nenhum produto tem o modelo no nome, vale o produto genérico do cadastro ("PELÍCULA 3D VIDRO" serve para o iPhone 15),
     * mas nunca o de outro modelo. "Sem fio" vira bluetooth e tira os produtos "com fio".
     */
    public List<ProdutoEmEstoque> buscar(String consulta) {
        // "fone de ouvido, capinha pro iPhone 15": cada pedido busca sozinho e os resultados se alternam
        String[] pedidos = consulta == null ? new String[0] : consulta.split(";|,(?!\\d)");
        if (pedidos.length > 1) {
            List<List<ProdutoEmEstoque>> listas = java.util.Arrays.stream(pedidos).map(this::buscarUm).filter(l -> !l.isEmpty()).toList();
            List<ProdutoEmEstoque> juntos = new java.util.ArrayList<>();
            int maior = listas.stream().mapToInt(List::size).max().orElse(0);
            for (int i = 0; i < maior; i++) for (List<ProdutoEmEstoque> l : listas) if (i < l.size() && juntos.size() < 3 && !juntos.contains(l.get(i))) juntos.add(l.get(i));
            return juntos;
        }
        return buscarUm(consulta);
    }

    private List<ProdutoEmEstoque> buscarUm(String consulta) {
        String q = norm(consulta);
        boolean semFio = q.contains("sem fio");
        if (semFio) q = q.replace("sem fio", "bluetooth");
        List<String> palavras = java.util.Arrays.stream(q.split("\\W+"))
                .filter(w -> (w.length() >= 4 || temDigito(w) || SUFIXOS_DE_MODELO.contains(w)) && !PALAVRAS_VAZIAS.contains(w)).toList();
        if (palavras.isEmpty()) return List.of();
        List<String> modelo = modeloDa(palavras);
        List<Produto> ativos = produtos.findAll().stream().filter(Produto::isAtivo)
                .filter(p -> !(semFio && norm(p.getNome()).contains("com fio"))).toList();
        java.util.Map<Long, Integer> saldo = new java.util.HashMap<>();
        estoque.findAll().forEach(l -> saldo.merge(l.getProdutoId(), l.getQuantidade(), Integer::sum));
        ativos = ativos.stream().filter(p -> !Integer.valueOf(0).equals(saldo.get(p.getId()))).toList();
        List<ProdutoEmEstoque> doModelo = pontuar(ativos.stream().filter(p -> List.of(norm(p.getNome()).split("\\W+")).containsAll(modelo)).toList(), palavras, modelo, saldo);
        // sem o modelo no nome vale o genérico, mas não se o pedido traz especificação: quem pede 20W não recebe o de 65W
        if (!doModelo.isEmpty() || modelo.isEmpty() || modelo.stream().anyMatch(EstoqueService::ehEspecificacao)) return doModelo;
        // genérico: conta só as palavras do produto ("película", "vidro"), não o número do modelo pedido
        List<String> doProduto = palavras.stream().filter(w -> !temDigito(w) && !MARCAS_DE_MODELO.contains(w)).toList();
        if (doProduto.isEmpty()) return List.of();
        return pontuar(ativos.stream().filter(p -> !nomeDeOutroModelo(List.of(norm(p.getNome()).split("\\W+")))).toList(), doProduto, List.of(), saldo);
    }

    /** {@code saldo}: quantidade por produto; produto fora do mapa não tem estoque controlado. */
    private List<ProdutoEmEstoque> pontuar(List<Produto> candidatos, List<String> palavras, List<String> modelo, java.util.Map<Long, Integer> saldo) {
        record Pontuado(Produto p, long pontos) {
        }
        return candidatos.stream()
                .map(p -> {
                    String nome = norm(p.getNome());
                    List<String> doNome = List.of(nome.split("\\W+"));
                    return new Pontuado(p, palavras.stream().filter(w -> modelo.contains(w) ? doNome.contains(w) : !SUFIXOS_DE_MODELO.contains(w) && nomeTem(nome, w)).count());
                })
                .filter(x -> x.pontos() > 0)
                // empate: o nome mais curto é o modelo exato ("iPhone 16" antes de "iPhone 16 Pro Max")
                .sorted(Comparator.comparingLong(Pontuado::pontos).reversed().thenComparing(x -> x.p().getNome().length()).thenComparing(x -> x.p().getNome()))
                .limit(3)
                .map(x -> new ProdutoEmEstoque(x.p().getId(), x.p().getNome(), x.p().getPreco(), saldo.get(x.p().getId()))).toList();
    }

    public int quantidade(Long produtoId) {
        return estoque.findByProdutoId(produtoId).stream().mapToInt(EstoqueUnidade::getQuantidade).sum();
    }

    @Transactional
    public EstoqueUnidade definir(Long produtoId, Long unidadeId, int quantidade, String usuario) {
        return movimentar(produtoId, unidadeId, MovimentoEstoque.Tipo.BALANCO, quantidade, "Balanço", usuario);
    }

    /**
     * Entrada soma, saída tira (sem deixar negativo) e balanço define o saldo contado. Trava a linha da loja, então duas pessoas lançando ao
     * mesmo tempo não se atropelam; o movimento fica no histórico com o saldo que ficou.
     */
    @Transactional
    public EstoqueUnidade movimentar(Long produtoId, Long unidadeId, MovimentoEstoque.Tipo tipo, int quantidade, String motivo, String usuario) {
        if (quantidade < 0 || (tipo != MovimentoEstoque.Tipo.BALANCO && quantidade == 0)) throw new Erros.Validacao(java.util.Map.of("quantidade", "Informe uma quantidade maior que zero."));
        EstoqueUnidade e = estoque.travar(produtoId, unidadeId).orElseGet(() -> estoque.save(new EstoqueUnidade(produtoId, unidadeId, 0)));
        int antes = e.getQuantidade();
        int depois = switch (tipo) {
            case ENTRADA -> antes + quantidade;
            case SAIDA -> antes - quantidade;
            default -> quantidade;
        };
        if (depois < 0) throw new Erros.Conflito("Saída maior que o saldo (" + antes + ").");
        e.setQuantidade(depois);
        estoque.save(e);
        registrar(e, tipo, depois - antes, motivo, usuario);
        return e;
    }

    /**
     * Para a entrega da OS: abate o que der sem lançar erro (um erro aqui desfaria a entrega inteira).
     * Devolve false quando faltou peça; o estoque nunca fica negativo.
     */
    @Transactional
    public boolean baixarSePuder(Long produtoId, Long unidadeId, int quantidade, String referencia) {
        if (unidadeId == null || quantidade <= 0) return true;
        var linha = estoque.travar(produtoId, unidadeId);
        if (linha.isEmpty()) return true; // sem controle de estoque para esse produto nessa loja
        EstoqueUnidade e = linha.get();
        int antes = e.getQuantidade();
        boolean deu = antes >= quantidade;
        e.setQuantidade(Math.max(0, antes - quantidade));
        estoque.save(e);
        if (e.getQuantidade() != antes) registrar(e, MovimentoEstoque.Tipo.OS, e.getQuantidade() - antes, referencia, null);
        return deu;
    }

    /** Venda cancelada: devolve ao estoque da loja (só se a loja controla a quantidade desse produto). */
    @Transactional
    public void devolver(Long produtoId, Long unidadeId, int quantidade, String referencia, String usuario) {
        if (unidadeId == null || quantidade <= 0) return;
        estoque.travar(produtoId, unidadeId).ifPresent(e -> {
            e.setQuantidade(e.getQuantidade() + quantidade);
            estoque.save(e);
            registrar(e, MovimentoEstoque.Tipo.ENTRADA, quantidade, referencia, usuario);
        });
    }

    /** Se houver controle de estoque para o produto na unidade, trava a linha e abate a quantidade vendida. */
    @Transactional
    public void baixar(Long produtoId, Long unidadeId, int quantidade, String referencia) {
        if (unidadeId == null || quantidade <= 0) return;
        estoque.travar(produtoId, unidadeId).ifPresent(e -> {
            if (e.getQuantidade() < quantidade) {
                throw new Erros.Conflito("Estoque insuficiente para a venda.");
            }
            e.setQuantidade(e.getQuantidade() - quantidade);
            estoque.save(e);
            registrar(e, MovimentoEstoque.Tipo.VENDA, -quantidade, referencia, null);
        });
    }
}
