package br.com.marcoslab.lojasandrade.agente;

import br.com.marcoslab.lojasandrade.agente.AgenteRepos.RunRepository;
import br.com.marcoslab.lojasandrade.crm.Conversa;
import br.com.marcoslab.lojasandrade.crm.CrmRepos.ConversaRepository;
import br.com.marcoslab.lojasandrade.crm.CrmRepos.MensagemRepository;
import br.com.marcoslab.lojasandrade.crm.CrmService;
import br.com.marcoslab.lojasandrade.crm.Mensagem;
import br.com.marcoslab.lojasandrade.erro.Erros;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import java.time.Duration;
import java.util.List;
import java.util.UUID;

/**
 * Simulador da agente: o dono conversa com ela como se fosse um cliente, com a IA, o roteiro e o cadastro reais,
 * mas pelo número fictício da sessão (DDD 00): nada sai pelo WhatsApp. Agendamentos e cards criados aqui são reais.
 */
@RestController
public class SimuladorController {

    /** DDD 00 não existe: o envio para esses números é sempre simulado (ver {@link CrmService}). */
    public static final String PREFIXO = "5500000000";

    public static boolean ehSimulado(String whatsapp) {
        return whatsapp != null && whatsapp.startsWith(PREFIXO);
    }

    public record Pergunta(@Min(1) @Max(99) int sessao, @NotBlank @Size(max = 1000) String texto) {
    }

    public record Resposta(List<String> baloes, String passo, String entendeu, boolean chamouEquipe, String erro) {
    }

    private final CrmService crm;
    private final AgenteService agente;
    private final ConversaRepository conversas;
    private final MensagemRepository mensagens;
    private final RunRepository runs;

    public SimuladorController(CrmService crm, AgenteService agente, ConversaRepository conversas, MensagemRepository mensagens, RunRepository runs) {
        this.crm = crm;
        this.agente = agente;
        this.conversas = conversas;
        this.mensagens = mensagens;
        this.runs = runs;
    }

    static String telefone(int sessao) {
        return PREFIXO + String.format("%03d", sessao);
    }

    /** Manda a mensagem e espera a agente responder (até 90 s): devolve os balões e o que ela entendeu. */
    @PostMapping("/api/agente/simulador")
    public Resposta conversar(@Valid @RequestBody Pergunta p) {
        CrmService.Registro r = crm.registrarEntrada(new CrmService.Entrada(telefone(p.sessao()), "Simulador " + p.sessao(), "sim." + UUID.randomUUID(),
                Mensagem.Tipo.TEXTO, p.texto().strip(), null, null, null));
        if (!agente.aguardarOcioso(Duration.ofSeconds(90))) throw new Erros.Indisponivel("A agente demorou demais para responder.");
        Long conversaId = r.conversa().getId();
        long desde = r.mensagem().getId();
        List<String> baloes = mensagens.findByConversaIdOrderByCriadaEmAscIdAsc(conversaId).stream()
                .filter(m -> m.getId() > desde && m.getDirecao() == Mensagem.Direcao.SAIDA)
                .map(m -> m.getTexto() != null ? m.getTexto() : "[imagem] " + m.getMidiaUrl()).toList();
        AgenteRun run = runs.findTop50ByConversaIdOrderByIdDesc(conversaId).stream().findFirst().orElse(null);
        return new Resposta(baloes, run == null ? null : run.getPassoDepois(), run == null ? null : run.getExtraido(), run != null && run.isHandoff(),
                run == null ? null : run.getErro());
    }

    /** Começa a conversa da sessão do zero (a agente esquece o passo, o defeito e os produtos oferecidos). */
    @PostMapping("/api/agente/simulador/{sessao}/reiniciar")
    public void reiniciar(@PathVariable int sessao) {
        conversas.findFirstByWhatsappIn(List.of(telefone(sessao))).ifPresent((Conversa c) -> {
            c.setEstadoIa(null);
            conversas.save(c);
        });
    }
}
