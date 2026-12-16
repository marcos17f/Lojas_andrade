package br.com.marcoslab.lojasandrade.garantia;

import br.com.marcoslab.lojasandrade.cliente.Cliente;
import br.com.marcoslab.lojasandrade.cliente.ClienteController.ClienteRepository;
import br.com.marcoslab.lojasandrade.config.Tokens;
import br.com.marcoslab.lojasandrade.erro.Erros;
import br.com.marcoslab.lojasandrade.garantia.GarantiaService.StatusGarantia;
import br.com.marcoslab.lojasandrade.loja.LojaRepository;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import java.time.Clock;
import java.time.Duration;
import java.time.LocalDate;
import java.util.Optional;

/**
 * Consulta pública: o cliente digita o código da garantia e os 4 últimos dígitos do telefone. Só devolve o status;
 * código inexistente e dígitos errados dão a mesma resposta, para ninguém descobrir quais códigos existem.
 */
@RestController
public class ConsultaPublicaController {

    public record Consulta(@NotBlank String codigo, @NotBlank @Pattern(regexp = "\\d{4}") String ultimos4) {
    }

    public record Resposta(String item, LocalDate fim, StatusGarantia status) {
    }

    private static final String NAO_ENCONTRADA = "Garantia não encontrada. Confira o código e os 4 últimos dígitos do telefone.";

    private final GarantiaRepository garantias;
    private final ClienteRepository clientes;
    private final LojaRepository loja;
    private final Clock clock;
    private final LimitePorEndereco limite;

    public ConsultaPublicaController(GarantiaRepository garantias, ClienteRepository clientes, LojaRepository loja, Clock clock) {
        this.garantias = garantias;
        this.clientes = clientes;
        this.loja = loja;
        this.clock = clock;
        this.limite = new LimitePorEndereco(20, Duration.ofMinutes(15), clock);
    }

    @PostMapping("/api/publico/garantia")
    public Resposta consultar(@Valid @RequestBody Consulta d, HttpServletRequest req) {
        if (!limite.permitir(req.getRemoteAddr())) {
            throw new Erros.MuitasTentativas("Muitas consultas seguidas. Tente de novo em alguns minutos.");
        }
        Optional<Garantia> achada = garantias.findByCodigo(d.codigo().trim().toUpperCase());
        Optional<Cliente> dono = achada.map(Garantia::getClienteId).flatMap(clientes::findById);
        boolean confere = dono.map(Cliente::getWhatsapp)
                .filter(w -> w.length() >= 4 && Tokens.iguais(w.substring(w.length() - 4), d.ultimos4())).isPresent();
        if (achada.isEmpty() || !confere) throw new Erros.NaoEncontrado(NAO_ENCONTRADA);
        Garantia g = achada.get();
        int aviso = loja.findById(1L).orElseThrow().getDiasAvisoGarantia();
        return new Resposta(g.getDescricao(), g.getFim(), GarantiaService.status(g, LocalDate.now(clock), aviso));
    }
}
