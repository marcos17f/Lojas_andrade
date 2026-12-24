package br.com.marcoslab.lojasandrade.cliente;

import br.com.marcoslab.lojasandrade.cliente.ClienteController.ClienteRepository;
import br.com.marcoslab.lojasandrade.erro.Erros;
import br.com.marcoslab.lojasandrade.garantia.Categoria;
import br.com.marcoslab.lojasandrade.garantia.CategoriaController.CategoriaRepository;
import br.com.marcoslab.lojasandrade.produto.Produto;
import br.com.marcoslab.lojasandrade.produto.ProdutoController.ProdutoRepository;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.text.Normalizer;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Importar planilha (CSV lido no navegador, enviado em lotes de até 1000 linhas). Só o dono (ver SegurancaConfig).
 * Clientes: não duplica o mesmo WhatsApp (com ou sem 55) e entram sem consentimento (LGPD). Produtos: o mesmo nome atualiza preço, custo e mínimo.
 */
@RestController
public class ImportacaoController {

    public record ClienteLinha(String nome, String whatsapp, String email, String documento, String cidade, String uf, String nascimento, String origem,
                               String observacoes, String tipo) {
    }

    public record ProdutoLinha(String nome, String preco, String custo, String categoria, String estoqueMinimo) {
    }

    public record ErroLinha(int linha, String motivo) {
    }

    /** {@code linha} do erro é a da planilha (a 1ª linha de dados é a 2, depois do cabeçalho), somada ao {@code inicio} do lote. */
    public record Resultado(int criados, int atualizados, int ignorados, List<ErroLinha> erros) {
    }

    private static final int MAX_LOTE = 1000;

    private final ClienteRepository clientes;
    private final ProdutoRepository produtos;
    private final CategoriaRepository categorias;

    public ImportacaoController(ClienteRepository clientes, ProdutoRepository produtos, CategoriaRepository categorias) {
        this.clientes = clientes;
        this.produtos = produtos;
        this.categorias = categorias;
    }

    static String norm(String s) {
        return s == null ? "" : Normalizer.normalize(s.trim().toLowerCase(), Normalizer.Form.NFD).replaceAll("\\p{M}", "").replaceAll("\\s+", " ");
    }

    private static String texto(String s, int max) {
        if (s == null || s.isBlank()) return null;
        String t = s.strip();
        return t.length() <= max ? t : t.substring(0, max);
    }

    /** 31/12/1990, 31/12/90 ou 1990-12-31; outra coisa vira null (não derruba a linha). */
    static LocalDate data(String s) {
        if (s == null || s.isBlank()) return null;
        String t = s.trim();
        for (String f : List.of("dd/MM/yyyy", "d/M/yyyy", "yyyy-MM-dd", "dd/MM/yy")) {
            try {
                return LocalDate.parse(t, DateTimeFormatter.ofPattern(f));
            } catch (RuntimeException ignora) {
                // tenta o próximo formato
            }
        }
        return null;
    }

    /** "1.234,56", "1234.56", "1.500", "R$ 19,90" → BigDecimal; vazio → null; inválido → erro. */
    static BigDecimal valor(String s) {
        if (s == null || s.isBlank()) return null;
        String t = s.replaceAll("[^0-9,.-]", "");
        if (t.contains(",")) t = t.replace(".", "").replace(",", ".");
        else if (t.matches("\\d{1,3}(\\.\\d{3})+")) t = t.replace(".", "");
        BigDecimal v = new BigDecimal(t);
        if (v.signum() < 0) throw new NumberFormatException();
        return v.setScale(2, java.math.RoundingMode.HALF_UP);
    }

    private static void limite(List<?> linhas) {
        if (linhas.size() > MAX_LOTE) throw new Erros.Validacao(Map.of("linhas", "Envie até " + MAX_LOTE + " linhas por vez."));
    }

    @PostMapping("/api/importar/clientes")
    @Transactional
    public Resultado clientes(@RequestBody List<ClienteLinha> linhas, @org.springframework.web.bind.annotation.RequestParam(defaultValue = "2") int inicio) {
        limite(linhas);
        Set<String> telefones = new HashSet<>();
        Set<String> nomesSemTelefone = new HashSet<>();
        clientes.findAll().forEach(c -> {
            if (c.getWhatsapp() != null) telefones.addAll(ClienteController.variantesDoTelefone(c.getWhatsapp()));
            else nomesSemTelefone.add(norm(c.getNome()));
        });
        int criados = 0, ignorados = 0;
        List<ErroLinha> erros = new ArrayList<>();
        for (int i = 0; i < linhas.size(); i++) {
            ClienteLinha l = linhas.get(i);
            int n = inicio + i;
            String nome = texto(l.nome(), 120);
            if (nome == null) {
                erros.add(new ErroLinha(n, "sem nome"));
                continue;
            }
            String tel = ClienteController.normalizarTelefone(l.whatsapp());
            if (tel != null && (tel.length() < 10 || tel.length() > 15)) {
                erros.add(new ErroLinha(n, "telefone inválido: " + l.whatsapp()));
                tel = null;
            }
            if (tel != null ? telefones.contains(tel) : nomesSemTelefone.contains(norm(nome))) {
                ignorados++;
                continue;
            }
            Cliente c = new Cliente();
            c.setNome(nome);
            c.setWhatsapp(tel);
            c.setConsentimento(false);
            String tipo = norm(l.tipo());
            c.setTipo(tipo.startsWith("forn") ? "FORNECEDOR" : tipo.startsWith("amb") ? "AMBOS" : "CLIENTE");
            String email = texto(l.email(), 120);
            c.setEmail(email != null && email.matches("[^@\\s]+@[^@\\s]+\\.[^@\\s]+") ? email.toLowerCase() : null);
            c.setDocumento(texto(l.documento() == null ? null : l.documento().replaceAll("[^0-9A-Za-z]", ""), 20));
            c.setCidade(texto(l.cidade(), 80));
            String uf = texto(l.uf(), 2);
            c.setUf(uf == null ? null : uf.toUpperCase());
            c.setNascimento(data(l.nascimento()));
            c.setOrigem(texto(l.origem(), 40));
            c.setObservacoes(texto(l.observacoes(), 1000));
            clientes.save(c);
            criados++;
            if (tel != null) telefones.addAll(ClienteController.variantesDoTelefone(tel));
            else nomesSemTelefone.add(norm(nome));
        }
        return new Resultado(criados, 0, ignorados, erros);
    }

    @PostMapping("/api/importar/produtos")
    @Transactional
    public Resultado produtos(@RequestBody List<ProdutoLinha> linhas, @org.springframework.web.bind.annotation.RequestParam(defaultValue = "2") int inicio) {
        limite(linhas);
        Map<String, Produto> porNome = new HashMap<>();
        produtos.findAll().forEach(p -> porNome.putIfAbsent(norm(p.getNome()), p));
        Map<String, Categoria> cats = new HashMap<>();
        categorias.findAll().forEach(c -> cats.put(norm(c.getNome()), c));
        int criados = 0, atualizados = 0;
        List<ErroLinha> erros = new ArrayList<>();
        for (int i = 0; i < linhas.size(); i++) {
            ProdutoLinha l = linhas.get(i);
            int n = inicio + i;
            String nome = texto(l.nome(), 160);
            if (nome == null) {
                erros.add(new ErroLinha(n, "sem nome"));
                continue;
            }
            BigDecimal preco, custo;
            Integer minimo;
            try {
                preco = valor(l.preco());
                custo = valor(l.custo());
                minimo = l.estoqueMinimo() == null || l.estoqueMinimo().isBlank() ? null : Integer.valueOf(l.estoqueMinimo().trim());
                if (minimo != null && minimo < 0) throw new NumberFormatException();
            } catch (NumberFormatException e) {
                erros.add(new ErroLinha(n, "número inválido (preço, custo ou mínimo)"));
                continue;
            }
            Produto p = porNome.get(norm(nome));
            if (p == null) {
                if (preco == null) {
                    erros.add(new ErroLinha(n, "sem preço"));
                    continue;
                }
                String nomeCat = texto(l.categoria(), 80);
                if (nomeCat == null) nomeCat = "Acessório";
                Categoria cat = cats.get(norm(nomeCat));
                if (cat == null) {
                    cat = categorias.save(new Categoria(nomeCat, 0));
                    cats.put(norm(nomeCat), cat);
                }
                p = new Produto();
                p.setNome(nome);
                p.setCategoriaId(cat.getId());
                p.setPreco(preco);
                p.setAtivo(true);
                p.setPublicado(true);
                criados++;
            } else {
                if (preco != null) p.setPreco(preco);
                atualizados++;
            }
            if (custo != null) p.setCusto(custo);
            if (minimo != null) p.setEstoqueMinimo(minimo);
            porNome.put(norm(nome), produtos.save(p));
        }
        return new Resultado(criados, atualizados, 0, erros);
    }
}
