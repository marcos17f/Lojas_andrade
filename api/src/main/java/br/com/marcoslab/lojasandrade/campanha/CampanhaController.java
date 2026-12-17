package br.com.marcoslab.lojasandrade.campanha;

import br.com.marcoslab.lojasandrade.cliente.ClienteController.ClienteDto;
import br.com.marcoslab.lojasandrade.cliente.ClienteController.ClienteRepository;
import br.com.marcoslab.lojasandrade.erro.Erros;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.List;

/**
 * Campanhas de promoção. O público é sempre quem tem WhatsApp e aceitou receber (LGPD).
 * shortcut: só registra a campanha e conta o público; o envio automático pelo WhatsApp ainda não existe,
 * ligar quando houver um canal de envio (o lembrete de garantia também é manual).
 */
@RestController
public class CampanhaController {

    public interface CampanhaRepository extends JpaRepository<Campanha, Long> {
    }

    public record CampanhaEntrada(@NotBlank @Size(max = 80) String titulo, @NotBlank @Size(max = 1000) String texto) {
    }

    public record CampanhaDto(Long id, String titulo, String texto, LocalDate data, int destinatarios) {
        static CampanhaDto de(Campanha c) {
            return new CampanhaDto(c.getId(), c.getTitulo(), c.getTexto(), c.getCriadaEm().toLocalDate(), c.getDestinatarios());
        }
    }

    private final CampanhaRepository repo;
    private final ClienteRepository clientes;

    public CampanhaController(CampanhaRepository repo, ClienteRepository clientes) {
        this.repo = repo;
        this.clientes = clientes;
    }

    @GetMapping("/api/campanhas/publico")
    public List<ClienteDto> publico() {
        return clientes.findByConsentimentoTrueAndWhatsappIsNotNullOrderByNome().stream()
                .map(c -> new ClienteDto(c.getId(), c.getNome(), c.getWhatsapp(), c.isConsentimento())).toList();
    }

    @GetMapping("/api/campanhas")
    public List<CampanhaDto> listar() {
        return repo.findAll(Sort.by(Sort.Direction.DESC, "id")).stream().limit(50).map(CampanhaDto::de).toList();
    }

    @PostMapping("/api/campanhas")
    @ResponseStatus(HttpStatus.CREATED)
    public CampanhaDto criar(@Valid @RequestBody CampanhaEntrada d) {
        int n = clientes.findByConsentimentoTrueAndWhatsappIsNotNullOrderByNome().size();
        if (n == 0) throw new Erros.Conflito("Nenhum cliente aceitou receber promoções.");
        return CampanhaDto.de(repo.save(new Campanha(d.titulo().trim(), d.texto().trim(), n)));
    }
}
