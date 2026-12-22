package br.com.marcoslab.lojasandrade.cliente;

import br.com.marcoslab.lojasandrade.erro.Erros;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

@RestController
public class ClienteController {

    public interface ClienteRepository extends JpaRepository<Cliente, Long> {
        @Query("select c from Cliente c where lower(c.nome) like lower(concat('%', :q, '%')) "
                + "or (:d <> '' and c.whatsapp like concat('%', :d, '%')) order by c.nome")
        List<Cliente> buscar(@Param("q") String q, @Param("d") String digitos);

        Optional<Cliente> findFirstByWhatsappIn(Collection<String> whatsapps);

        /** Público das campanhas: tem WhatsApp e aceitou receber. */
        List<Cliente> findByConsentimentoTrueAndWhatsappIsNotNullOrderByNome();
    }

    public interface AparelhoRepository extends JpaRepository<Aparelho, Long> {
        List<Aparelho> findByClienteId(Long clienteId);
    }

    public record AparelhoDto(Long id, @NotBlank String marca, @NotBlank String modelo, String imei) {
        static AparelhoDto de(Aparelho a) {
            return new AparelhoDto(a.getId(), a.getMarca(), a.getModelo(), a.getImei());
        }
    }

    public record ClienteDto(Long id, @NotBlank String nome, String whatsapp, boolean consentimento) {
        static ClienteDto de(Cliente c) {
            return new ClienteDto(c.getId(), c.getNome(), c.getWhatsapp(), c.isConsentimento());
        }
    }

    private final ClienteRepository clientes;
    private final AparelhoRepository aparelhos;

    public ClienteController(ClienteRepository clientes, AparelhoRepository aparelhos) {
        this.clientes = clientes;
        this.aparelhos = aparelhos;
    }

    /** Só os dígitos do telefone; vazio vira null. */
    public static String normalizarTelefone(String telefone) {
        if (telefone == null) return null;
        String d = telefone.replaceAll("\\D", "");
        return d.isEmpty() ? null : d;
    }

    /** Telefone obrigatório com DDD (10 a 15 dígitos, aceitando ou não DDI 55). */
    public static String validarTelefoneComDdd(String telefone) {
        String d = normalizarTelefone(telefone);
        if (d == null || d.length() < 10 || d.length() > 15) {
            throw new Erros.Validacao(Map.of("whatsapp", "Informe o telefone com DDD."));
        }
        return d;
    }

    /** O mesmo número com ou sem o 55 do Brasil é o mesmo telefone. */
    public static Set<String> variantesDoTelefone(String digitos) {
        String outra = digitos.startsWith("55") && digitos.length() >= 12 ? digitos.substring(2) : "55" + digitos;
        return Set.of(digitos, outra);
    }

    @PostMapping("/api/clientes")
    @ResponseStatus(HttpStatus.CREATED)
    public ClienteDto criar(@Valid @RequestBody ClienteDto d) {
        Cliente c = new Cliente();
        c.setNome(d.nome().trim());
        c.setWhatsapp(d.whatsapp() == null || d.whatsapp().isBlank() ? null : validarTelefoneComDdd(d.whatsapp()));
        c.setConsentimento(d.consentimento());
        return ClienteDto.de(clientes.save(c));
    }

    @GetMapping("/api/clientes")
    public List<ClienteDto> buscar(@RequestParam(defaultValue = "") String q) {
        String digitos = normalizarTelefone(q);
        return clientes.buscar(q.trim(), digitos == null ? "" : digitos).stream().map(ClienteDto::de).toList();
    }

    @PostMapping("/api/clientes/{id}/aparelhos")
    @ResponseStatus(HttpStatus.CREATED)
    public AparelhoDto novoAparelho(@PathVariable Long id, @Valid @RequestBody AparelhoDto d) {
        if (!clientes.existsById(id)) throw new Erros.NaoEncontrado("Cliente não encontrado.");
        return AparelhoDto.de(aparelhos.save(new Aparelho(id, d.marca().trim(), d.modelo().trim(), d.imei())));
    }

    @GetMapping("/api/clientes/{id}/aparelhos")
    public List<AparelhoDto> aparelhosDoCliente(@PathVariable Long id) {
        return aparelhos.findByClienteId(id).stream().map(AparelhoDto::de).toList();
    }
}
