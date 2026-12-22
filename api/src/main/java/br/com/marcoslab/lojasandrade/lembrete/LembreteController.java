package br.com.marcoslab.lojasandrade.lembrete;

import br.com.marcoslab.lojasandrade.cliente.Cliente;
import br.com.marcoslab.lojasandrade.cliente.ClienteController.ClienteRepository;
import br.com.marcoslab.lojasandrade.erro.Erros;
import br.com.marcoslab.lojasandrade.garantia.Garantia;
import br.com.marcoslab.lojasandrade.garantia.GarantiaRepository;
import br.com.marcoslab.lojasandrade.loja.LojaRepository;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

/** Lembrete de garantia: lista as que vencem em breve e ainda não foram avisadas (envio simulado: o painel abre o WhatsApp). */
@RestController
public class LembreteController {

    public enum Canal { SIMULADO, OFICIAL }

    @Entity
    @Table(name = "lembrete_enviado")
    public static class LembreteEnviado {
        @Id
        @GeneratedValue(strategy = GenerationType.IDENTITY)
        private Long id;
        @Column(name = "garantia_id", nullable = false, unique = true)
        private Long garantiaId;
        @Enumerated(EnumType.STRING)
        @Column(nullable = false)
        private Canal canal;
        @Column(name = "enviado_em", nullable = false)
        private LocalDateTime enviadoEm = LocalDateTime.now();

        public LembreteEnviado() {
        }

        LembreteEnviado(Long garantiaId, Canal canal) {
            this.garantiaId = garantiaId;
            this.canal = canal;
        }

        public Long getGarantiaId() { return garantiaId; }
    }

    public interface LembreteEnviadoRepository extends JpaRepository<LembreteEnviado, Long> {
        boolean existsByGarantiaId(Long garantiaId);

        List<LembreteEnviado> findByGarantiaIdIn(java.util.Collection<Long> ids);
    }

    public record LembreteDto(Long garantiaId, Long clienteId, String clienteNome, String whatsapp, String descricao,
                              LocalDate fim, String mensagem, String link, boolean semTelefone) {
    }

    public record Enviado(@NotNull Long garantiaId, @NotNull Canal canal) {
    }

    private static final DateTimeFormatter DIA_MES = DateTimeFormatter.ofPattern("dd/MM");

    private final GarantiaRepository garantias;
    private final ClienteRepository clientes;
    private final LojaRepository loja;
    private final LembreteEnviadoRepository enviados;
    private final Clock clock;

    public LembreteController(GarantiaRepository garantias, ClienteRepository clientes, LojaRepository loja,
                              LembreteEnviadoRepository enviados, Clock clock) {
        this.garantias = garantias;
        this.clientes = clientes;
        this.loja = loja;
        this.enviados = enviados;
        this.clock = clock;
    }

    /** DDD + número viram link do WhatsApp; sem DDI, assume Brasil (55). */
    static String telefoneParaLink(String digitos) {
        return digitos.startsWith("55") && digitos.length() >= 12 ? digitos : "55" + digitos;
    }

    static String mensagem(String nome, String item, LocalDate fim, String lojaNome) {
        return "Olá, " + nome + "! A garantia do seu " + item + " vence em " + fim.format(DIA_MES)
                + ". Qualquer problema, é só chamar a " + lojaNome + ".";
    }

    @GetMapping("/api/lembretes")
    public List<LembreteDto> listar() {
        var l = loja.findById(1L).orElseThrow();
        LocalDate hoje = LocalDate.now(clock);
        List<Garantia> vencendo = garantias.findByFimGreaterThanEqualAndFimLessThanEqualOrderByFim(hoje, hoje.plusDays(l.getDiasAvisoGarantia()));
        if (vencendo.isEmpty()) return List.of();
        Set<Long> jaAvisadas = enviados.findByGarantiaIdIn(vencendo.stream().map(Garantia::getId).toList())
                .stream().map(LembreteEnviado::getGarantiaId).collect(Collectors.toSet());
        List<Garantia> pendentes = vencendo.stream().filter(g -> !jaAvisadas.contains(g.getId()) && g.getClienteId() != null).toList();
        java.util.Map<Long, Cliente> clientesPorId = clientes.findAllById(pendentes.stream().map(Garantia::getClienteId).distinct().toList())
                .stream().collect(Collectors.toMap(Cliente::getId, c -> c));
        return pendentes.stream().map(g -> {
            Cliente c = clientesPorId.get(g.getClienteId());
            if (c == null) throw new IllegalStateException("Cliente da garantia não encontrado: " + g.getClienteId());
            String msg = mensagem(c.getNome(), g.getDescricao(), g.getFim(), l.getNome());
            boolean semTel = c.getWhatsapp() == null;
            String link = semTel ? null : "https://wa.me/" + telefoneParaLink(c.getWhatsapp()) + "?text="
                    + URLEncoder.encode(msg, StandardCharsets.UTF_8).replace("+", "%20");
            return new LembreteDto(g.getId(), c.getId(), c.getNome(), c.getWhatsapp(), g.getDescricao(), g.getFim(), msg, link, semTel);
        }).toList();
    }

    @PostMapping("/api/lembretes/enviados")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public void marcarEnviado(@Valid @RequestBody Enviado d) {
        if (!garantias.existsById(d.garantiaId())) throw new Erros.NaoEncontrado("Garantia não encontrada.");
        if (enviados.existsByGarantiaId(d.garantiaId())) throw new Erros.Conflito("Esse lembrete já foi marcado como enviado.");
        enviados.save(new LembreteEnviado(d.garantiaId(), d.canal()));
    }
}
