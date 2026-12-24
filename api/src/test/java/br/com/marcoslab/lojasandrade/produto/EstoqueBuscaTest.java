package br.com.marcoslab.lojasandrade.produto;

import br.com.marcoslab.lojasandrade.produto.EstoqueService.EstoqueRepository;
import br.com.marcoslab.lojasandrade.produto.ProdutoController.ProdutoRepository;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/** Busca do estoque que a agente usa: o número do modelo decide. */
class EstoqueBuscaTest {

    static Produto produto(String nome) {
        Produto p = new Produto();
        p.setNome(nome);
        p.setPreco(BigDecimal.ZERO);
        p.setAtivo(true);
        return p;
    }

    final ProdutoRepository produtos = mock(ProdutoRepository.class);
    final EstoqueService servico = new EstoqueService(produtos, mock(EstoqueRepository.class), mock(MovimentoEstoque.MovimentoRepository.class));

    List<String> busca(String consulta) {
        return servico.buscar(consulta).stream().map(EstoqueService.ProdutoEmEstoque::nome).toList();
    }

    @Test
    void numeroDoModeloEscolheOProdutoCerto() {
        when(produtos.findAll()).thenReturn(List.of(produto("Capinha iPhone 11"), produto("Capinha iPhone 13"),
                produto("Capinha iPhone 15"), produto("Película 3D iPhone 15"), produto("Capinha Galaxy A16")));
        assertEquals("Capinha iPhone 15", busca("tem capinha pro iphone 15?").get(0));
        assertEquals(List.of("Capinha Galaxy A16"), busca("capinha do a16"));
    }

    @Test
    void modeloQueNaoTemNaoDevolveOutroModelo() {
        when(produtos.findAll()).thenReturn(List.of(produto("Capinha iPhone 11"), produto("Capinha iPhone 13")));
        assertTrue(busca("capinha iphone 15").isEmpty());
    }

    @Test
    void semNumeroContinuaBuscandoPorPalavra() {
        when(produtos.findAll()).thenReturn(List.of(produto("Caixinha de som JBL Go 4"), produto("Capinha iPhone 11")));
        assertEquals(List.of("Caixinha de som JBL Go 4"), busca("tem caixinha jbl?"));
    }

    @Test
    void modeloInteiroPrecisaBaterProMaxENaoConfundeComOutraMarca() {
        when(produtos.findAll()).thenReturn(List.of(produto("Capinha iPhone 14"), produto("Película 3D iPhone 14"), produto("Capinha Redmi Note 14")));
        assertTrue(busca("Vcs tem capinha pra celular iPhone 14 Pro Max?").isEmpty());
    }

    @Test
    void proAntesDoModeloEParaOEDepoisEParteDoModelo() {
        when(produtos.findAll()).thenReturn(List.of(produto("Capinha iPhone 16 Pro Max"), produto("Capinha iPhone 16")));
        assertEquals("Capinha iPhone 16", busca("tem capinha pro iphone 16?").get(0));
        assertEquals(List.of("Capinha iPhone 16 Pro Max"), busca("capinha pro iphone 16 pro max"));
    }

    @Test
    void semFioEBluetooth() {
        when(produtos.findAll()).thenReturn(List.of(produto("Fone de ouvido com fio P2"), produto("Fone Bluetooth TWS"), produto("Fone de ouvido com fio USB-C")));
        assertEquals(List.of("Fone Bluetooth TWS"), busca("Tem fone de ouvido sem fio?"));
    }

    @Test
    void semProdutoDoModeloValeOGenericoMasNuncaOutroModelo() {
        when(produtos.findAll()).thenReturn(List.of(produto("PELÍCULA 3D VIDRO"), produto("Película 3D iPhone 13"), produto("CAPINHA SEMI CASE")));
        assertEquals(List.of("PELÍCULA 3D VIDRO"), busca("tem pelicula de vidro pro iphone 15?"));
    }

    static Produto produto(long id, String nome) {
        Produto p = produto(nome);
        org.springframework.test.util.ReflectionTestUtils.setField(p, "id", id);
        return p;
    }

    @Test
    void especificacaoQueNaoTemNaoViraOutroProduto() {
        when(produtos.findAll()).thenReturn(List.of(produto("FONTE TURBO 65W HOMOLOGADA"), produto("FONTE 1 USB 2.1A")));
        assertTrue(busca("carregador 20w").isEmpty(), "quem pede 20W não recebe o de 65W");
    }

    @Test
    void virgulaDecimalNaoSeparaPedidos() {
        when(produtos.findAll()).thenReturn(List.of(produto("FONTE 2 USB 2.4A"), produto("FONTE 1 USB 3A")));
        assertEquals(List.of("FONTE 2 USB 2.4A"), busca("fonte 2,4a"));
    }

    @Test
    void estoqueZeradoNaoEscondeOQueTem() {
        EstoqueRepository estoque = mock(EstoqueRepository.class);
        EstoqueService s = new EstoqueService(produtos, estoque, mock(MovimentoEstoque.MovimentoRepository.class));
        when(produtos.findAll()).thenReturn(List.of(produto(1, "Fone A"), produto(2, "Fone B"), produto(3, "Fone C"), produto(4, "Fone com estoque")));
        when(estoque.findAll()).thenReturn(List.of(new EstoqueUnidade(1L, 1L, 0), new EstoqueUnidade(2L, 1L, 0), new EstoqueUnidade(3L, 1L, 0),
                new EstoqueUnidade(4L, 1L, 2)));
        var achados = s.buscar("fone");
        assertEquals(List.of("Fone com estoque"), achados.stream().map(EstoqueService.ProdutoEmEstoque::nome).toList());
        assertEquals(2, achados.get(0).quantidade());
    }

    @Test
    void doisPedidosBuscamCadaUmSeparado() {
        when(produtos.findAll()).thenReturn(List.of(produto("FONE DE OUVIDO BLUETOOTH TM03"), produto("FONE DE OUVIDO BLUETOOTH TWS08"),
                produto("FONE DE OUVIDO COM FIO P2"), produto("CAPINHA SEMI CASE")));
        List<String> achados = busca("fone de ouvido, capinha para iPhone 15 pro Max");
        assertTrue(achados.contains("CAPINHA SEMI CASE"), "a capinha não some atrás dos fones");
        assertEquals(3, achados.size());
    }

    @Test
    void nomesDoHiperComSinonimos() {
        when(produtos.findAll()).thenReturn(List.of(produto("FONTE USB C 20W FAM FCA-PD52"), produto("CAIXA DE SOM BLUETOOTH A6001M1"),
                produto("CABO MICRO USB/V8 FAM FCA-S812N"), produto("CARTÃO DE MEMORIA SANDISK 64GB")));
        assertEquals(List.of("FONTE USB C 20W FAM FCA-PD52"), busca("carregador 20w"));
        assertEquals(List.of("CAIXA DE SOM BLUETOOTH A6001M1"), busca("tem caixinha de som?"));
        assertEquals("CABO MICRO USB/V8 FAM FCA-S812N", busca("cabo v8").get(0));
    }

    @Test
    void capinhaEPeliculaDoMesmoModelo() {
        when(produtos.findAll()).thenReturn(List.of(produto("Capinha iPhone 15"), produto("Película 3D iPhone 15"), produto("Capinha iPhone 13")));
        assertEquals(List.of("Capinha iPhone 15", "Película 3D iPhone 15"), busca("tem capinha e película pro iphone 15?").stream().sorted().toList());
    }
}
