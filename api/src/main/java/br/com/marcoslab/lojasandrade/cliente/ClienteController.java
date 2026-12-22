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

    /** Os campos além de nome, WhatsApp e consentimento são opcionais (cadastro em etapas). */
    public record ClienteDto(Long id, @NotBlank @jakarta.validation.constraints.Size(max = 120) String nome, String whatsapp, boolean consentimento,
                             @jakarta.validation.constraints.Pattern(regexp = "CLIENTE|FORNECEDOR|AMBOS") String tipo,
                             @jakarta.validation.constraints.Size(max = 20) String documento,
                             @jakarta.validation.constraints.Email @jakarta.validation.constraints.Size(max = 120) String email,
                             java.time.LocalDate nascimento, @jakarta.validation.constraints.Size(max = 9) String cep,
                             @jakarta.validation.constraints.Size(max = 200) String endereco, @jakarta.validation.constraints.Size(max = 20) String numero,
                             @jakarta.validation.constraints.Size(max = 80) String bairro, @jakarta.validation.constraints.Size(max = 80) String cidade,
                             @jakarta.validation.constraints.Size(max = 2) String uf, @jakarta.validation.constraints.Size(max = 40) String origem,
                             java.time.LocalDate proximoContato, Boolean liberado, @jakarta.validation.constraints.Size(max = 1000) String observacoes,
                             java.time.LocalDateTime criadoEm) {
        public static ClienteDto de(Cliente c) {
            return new ClienteDto(c.getId(), c.getNome(), c.getWhatsapp(), c.isConsentimento(), c.getTipo(), c.getDocumento(), c.getEmail(),
                    c.getNascimento(), c.getCep(), c.getEndereco(), c.getNumero(), c.getBairro(), c.getCidade(), c.getUf(), c.getOrigem(),
                    c.getProximoContato(), c.isLiberado(), c.getObservacoes(), c.getCriadoEm());
        }
    }

    private static String limpo(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }

    private static void copiar(ClienteDto d, Cliente c) {
        c.setNome(d.nome().trim());
        c.setWhatsapp(d.whatsapp() == null || d.whatsapp().isBlank() ? null : validarTelefoneComDdd(d.whatsapp()));
        c.setConsentimento(d.consentimento());
        c.setTipo(d.tipo() == null ? "CLIENTE" : d.tipo());
        c.setDocumento(limpo(d.documento()));
        c.setEmail(limpo(d.email()));
        c.setNascimento(d.nascimento());
        c.setCep(limpo(d.cep()));
        c.setEndereco(limpo(d.endereco()));
        c.setNumero(limpo(d.numero()));
        c.setBairro(limpo(d.bairro()));
        c.setCidade(limpo(d.cidade()));
        c.setUf(d.uf() == null || d.uf().isBlank() ? null : d.uf().trim().toUpperCase());
        c.setOrigem(limpo(d.origem()));
        c.setProximoContato(d.proximoContato());
        c.setLiberado(Boolean.TRUE.equals(d.liberado()));
        c.setObservacoes(limpo(d.observacoes()));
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
        copiar(d, c);
        return ClienteDto.de(clientes.save(c));
    }

    @org.springframework.web.bind.annotation.PutMapping("/api/clientes/{id}")
    public ClienteDto editar(@PathVariable Long id, @Valid @RequestBody ClienteDto d) {
        Cliente c = clientes.findById(id).orElseThrow(() -> new Erros.NaoEncontrado("Cliente não encontrado."));
        copiar(d, c);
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
