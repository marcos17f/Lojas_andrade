package br.com.marcoslab.lojasandrade.crm;

import br.com.marcoslab.lojasandrade.crm.CrmRepos.ConversaRepository;
import br.com.marcoslab.lojasandrade.crm.CrmRepos.MensagemRepository;
import br.com.marcoslab.lojasandrade.crm.Mensagem.Autor;
import br.com.marcoslab.lojasandrade.crm.Mensagem.Direcao;
import br.com.marcoslab.lojasandrade.crm.Mensagem.Tipo;
import br.com.marcoslab.lojasandrade.erro.Erros;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.time.Clock;
import java.time.LocalDateTime;
import java.util.List;

/** Linha do tempo da conversa e a passagem para atendimento humano. Acesso só de DONO e ATENDENTE. */
@RestController
public class ConversaController {

    public record ConversaDto(Long id, String nome, String whatsapp, boolean iaPausada, boolean aguardandoHumano,
                              LocalDateTime janelaExpiraEm, boolean janelaAberta) {
    }

    public record ItemDto(Long id, Tipo tipo, Direcao direcao, Autor autor, String texto, String midiaUrl, String contextoWamid,
                          LocalDateTime criadaEm) {
        static ItemDto de(Mensagem m) {
            return new ItemDto(m.getId(), m.getTipo(), m.getDirecao(), m.getAutor(), m.getTexto(), m.getMidiaUrl(), m.getContextoWamid(),
                    m.getCriadaEm());
        }
    }

    public record Resposta(@NotBlank @Size(max = 4000) String texto) {
    }

    private final CrmService crm;
    private final ConversaRepository conversas;
    private final MensagemRepository mensagens;
    private final Clock clock;

    public ConversaController(CrmService crm, ConversaRepository conversas, MensagemRepository mensagens, Clock clock) {
        this.crm = crm;
        this.conversas = conversas;
        this.mensagens = mensagens;
        this.clock = clock;
    }

    private Conversa buscar(Long id) {
        return conversas.findById(id).orElseThrow(() -> new Erros.NaoEncontrado("Conversa não encontrada."));
    }

    private ConversaDto dto(Conversa c) {
        boolean aberta = c.getJanelaExpiraEm() != null && c.getJanelaExpiraEm().isAfter(LocalDateTime.now(clock));
        return new ConversaDto(c.getId(), c.getNome(), c.getWhatsapp(), c.isIaPausada(), c.isAguardandoHumano(), c.getJanelaExpiraEm(), aberta);
    }

    @GetMapping("/api/conversas/{id}")
    public ConversaDto ver(@PathVariable Long id) {
        return dto(buscar(id));
    }

    @GetMapping("/api/conversas/{id}/timeline")
    public List<ItemDto> timeline(@PathVariable Long id) {
        buscar(id);
        return mensagens.findByConversaIdOrderByCriadaEmAscIdAsc(id).stream().map(ItemDto::de).toList();
    }

    @PostMapping("/api/conversas/{id}/mensagens")
    @ResponseStatus(HttpStatus.CREATED)
    public ItemDto responder(@PathVariable Long id, @Valid @RequestBody Resposta d, Authentication auth) {
        return ItemDto.de(crm.registrarSaidaEquipe(buscar(id), d.texto().trim(), auth.getName()));
    }

    @PutMapping("/api/conversas/{id}/aceitar")
    public ConversaDto aceitar(@PathVariable Long id, Authentication auth) {
        Conversa c = buscar(id);
        crm.pausarIa(c, auth.getName() + " assumiu o atendimento");
        return dto(c);
    }

    @PutMapping("/api/conversas/{id}/retomar-ia")
    public ConversaDto retomarIa(@PathVariable Long id, Authentication auth) {
        Conversa c = buscar(id);
        crm.retomarIa(c, auth.getName());
        return dto(c);
    }
}
