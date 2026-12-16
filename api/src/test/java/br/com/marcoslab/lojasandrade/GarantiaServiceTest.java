package br.com.marcoslab.lojasandrade;

import br.com.marcoslab.lojasandrade.garantia.Categoria;
import br.com.marcoslab.lojasandrade.garantia.Garantia;
import br.com.marcoslab.lojasandrade.garantia.GarantiaService;
import br.com.marcoslab.lojasandrade.garantia.GarantiaService.StatusGarantia;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.util.HashSet;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

class GarantiaServiceTest {

    private static final LocalDate INICIO = LocalDate.of(2026, 12, 16);

    private Garantia com(int dias) {
        return GarantiaService.montar(Garantia.Origem.VENDA, 1L, 1L, "Celular", dias, INICIO);
    }

    @Test
    void prazoVemDaCategoria() {
        int dias = GarantiaService.prazoEfetivo(new Categoria("Reparo", 90), null);
        assertEquals(LocalDate.of(2027, 3, 16), com(dias).getFim());
    }

    @Test
    void ajusteNaoAlteraCategoria() {
        Categoria reparo = new Categoria("Reparo", 90);
        assertEquals(30, GarantiaService.prazoEfetivo(reparo, 30));
        assertEquals(90, reparo.getGarantiaDias());
    }

    @Test
    void prazoZeroNaoGeraGarantia() {
        GarantiaService servico = new GarantiaService(null); // sem repositório: não deve nem tentar gravar
        assertNull(servico.gerar(Garantia.Origem.VENDA, 1L, null, "Película", new Categoria("Película", 0), INICIO, null));
        assertNull(servico.gerar(Garantia.Origem.VENDA, 1L, 1L, "Celular", new Categoria("Celular", 365), INICIO, 0));
    }

    @Test
    void statusVencendoNosUltimos15Dias() {
        Garantia g = com(90); // fim 2027-03-16
        assertEquals(StatusGarantia.VIGENTE, GarantiaService.status(g, LocalDate.of(2027, 3, 1).minusDays(1), 15));
        assertEquals(StatusGarantia.VENCENDO, GarantiaService.status(g, LocalDate.of(2027, 3, 1), 15));
    }

    @Test
    void venceNoUltimoDiaAindaVale() {
        Garantia g = com(90);
        assertEquals(StatusGarantia.VENCENDO, GarantiaService.status(g, g.getFim(), 15));
        assertEquals(StatusGarantia.VENCIDA, GarantiaService.status(g, g.getFim().plusDays(1), 15));
    }

    @Test
    void codigosSaoUnicosESemCaracteresAmbiguos() {
        Set<String> vistos = new HashSet<>();
        for (int i = 0; i < 1000; i++) {
            String c = GarantiaService.novoCodigo();
            assertEquals(8, c.length());
            assertEquals(false, c.matches(".*[01OIL].*"));
            vistos.add(c);
        }
        assertEquals(1000, vistos.size());
    }
}
