package br.com.marcoslab.lojasandrade.garantia;

import br.com.marcoslab.lojasandrade.garantia.GarantiaService.StatusGarantia;
import br.com.marcoslab.lojasandrade.loja.LojaRepository;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.Clock;
import java.time.LocalDate;
import java.util.List;

@RestController
public class GarantiaController {

    public record GarantiaDto(Long id, String codigo, String descricao, Long clienteId, LocalDate inicio, LocalDate fim,
                              StatusGarantia status) {
    }

    private final GarantiaRepository repo;
    private final LojaRepository loja;
    private final Clock clock;

    public GarantiaController(GarantiaRepository repo, LojaRepository loja, Clock clock) {
        this.repo = repo;
        this.loja = loja;
        this.clock = clock;
    }

    /** Garantias do painel; sem filtro mostra as de quem ainda está coberto ou venceu há pouco (todas, mais novas primeiro). */
    @GetMapping("/api/garantias")
    public List<GarantiaDto> listar(@RequestParam(required = false) Long clienteId) {
        int aviso = loja.findById(1L).orElseThrow().getDiasAvisoGarantia();
        LocalDate hoje = LocalDate.now(clock);
        List<Garantia> lista = clienteId != null ? repo.findByClienteIdOrderByFimDesc(clienteId)
                : repo.findAll(org.springframework.data.domain.Sort.by(org.springframework.data.domain.Sort.Direction.DESC, "fim"));
        return lista.stream().map(g -> new GarantiaDto(g.getId(), g.getCodigo(), g.getDescricao(), g.getClienteId(),
                g.getInicio(), g.getFim(), GarantiaService.status(g, hoje, aviso))).toList();
    }
}
