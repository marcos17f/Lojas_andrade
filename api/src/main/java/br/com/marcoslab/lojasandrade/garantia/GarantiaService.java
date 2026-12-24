package br.com.marcoslab.lojasandrade.garantia;

import org.springframework.stereotype.Service;

import java.security.SecureRandom;
import java.time.LocalDate;

@Service
public class GarantiaService {

    public enum StatusGarantia { VIGENTE, VENCENDO, VENCIDA }

    /** Sem 0/O, 1/I/L: o código é lido e digitado pelo cliente. */
    private static final String ALFABETO = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
    private static final SecureRandom ALEATORIO = new SecureRandom();

    private final GarantiaRepository repo;

    public GarantiaService(GarantiaRepository repo) {
        this.repo = repo;
    }

    /** Prazo ajustado na hora (se houver) vale só para este item; senão vale o da categoria. */
    public static int prazoEfetivo(Categoria categoria, Integer diasAjustados) {
        return diasAjustados != null ? diasAjustados : categoria.getGarantiaDias();
    }

    public static Garantia montar(Garantia.Origem origem, Long origemId, Long clienteId, String descricao, int dias, LocalDate inicio) {
        Garantia g = new Garantia();
        g.setOrigem(origem);
        g.setOrigemId(origemId);
        g.setClienteId(clienteId);
        g.setDescricao(descricao);
        g.setInicio(inicio);
        g.setFim(inicio.plusDays(dias));
        return g;
    }

    /** Cria e grava a garantia; devolve null quando o prazo efetivo é 0 (sem garantia). */
    public Garantia gerar(Garantia.Origem origem, Long origemId, Long clienteId, String descricao, Categoria categoria,
                          LocalDate inicio, Integer diasAjustados) {
        int dias = prazoEfetivo(categoria, diasAjustados);
        if (dias <= 0) return null;
        Garantia g = montar(origem, origemId, clienteId, descricao, dias, inicio);
        String codigo;
        do {
            codigo = novoCodigo();
        } while (repo.existsByCodigo(codigo));
        g.setCodigo(codigo);
        return repo.save(g);
    }

    /** Vigente; vencendo quando faltam {@code diasAviso} dias ou menos (inclusive o último dia); vencida no dia seguinte ao fim. */
    /** A venda foi cancelada: as garantias dela acabam ontem (ficam no histórico, mas vencidas e sem lembrete). */
    public void encerrar(Garantia.Origem origem, Long origemId, LocalDate hoje) {
        for (Garantia g : repo.findByOrigemAndOrigemId(origem, origemId)) {
            if (g.getFim().isBefore(hoje)) continue;
            g.setFim(hoje.minusDays(1));
            if (!g.getDescricao().endsWith("(cancelada)")) g.setDescricao(g.getDescricao() + " (cancelada)");
            repo.save(g);
        }
    }

    public static StatusGarantia status(Garantia g, LocalDate hoje, int diasAviso) {
        if (hoje.isAfter(g.getFim())) return StatusGarantia.VENCIDA;
        if (!hoje.plusDays(diasAviso).isBefore(g.getFim())) return StatusGarantia.VENCENDO;
        return StatusGarantia.VIGENTE;
    }

    public static String novoCodigo() {
        StringBuilder sb = new StringBuilder(8);
        for (int i = 0; i < 8; i++) sb.append(ALFABETO.charAt(ALEATORIO.nextInt(ALFABETO.length())));
        return sb.toString();
    }
}
