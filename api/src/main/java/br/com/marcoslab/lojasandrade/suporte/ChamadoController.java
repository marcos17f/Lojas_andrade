package br.com.marcoslab.lojasandrade.suporte;

import br.com.marcoslab.lojasandrade.erro.Erros;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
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

/**
 * Chamados de suporte da loja: abrir (o painel também manda pelo WhatsApp do suporte), anotar o que foi respondido
 * e marcar a situação. Qualquer pessoa logada da equipe.
 */
@RestController
public class ChamadoController {

    public enum Situacao { ABERTO, EM_ANDAMENTO, RESOLVIDO }

    @Entity
    @Table(name = "chamado")
    public static class Chamado {
        @Id
        @GeneratedValue(strategy = GenerationType.IDENTITY)
        Long id;
        @Column(nullable = false)
        String assunto;
        String tela;
        @Column(nullable = false)
        String descricao;
        @Column(nullable = false)
        String situacao = Situacao.ABERTO.name();
        @Column(name = "aberto_por")
        String abertoPor;
        @Column(name = "criado_em", nullable = false)
        LocalDateTime criadoEm;
        @Column(name = "atualizado_em", nullable = false)
        LocalDateTime atualizadoEm;
    }

    @Entity
    @Table(name = "chamado_mensagem")
    public static class ChamadoMensagem {
        @Id
        @GeneratedValue(strategy = GenerationType.IDENTITY)
        Long id;
        @Column(name = "chamado_id", nullable = false)
        Long chamadoId;
        String autor;
        @Column(nullable = false)
        String texto;
        @Column(name = "criada_em", nullable = false)
        LocalDateTime criadaEm;
    }

    public interface ChamadoRepository extends JpaRepository<Chamado, Long> {
        List<Chamado> findTop200ByOrderByAtualizadoEmDesc();
    }

    public interface MensagemRepository extends JpaRepository<ChamadoMensagem, Long> {
        List<ChamadoMensagem> findByChamadoIdOrderById(Long chamadoId);
    }

    public record Entrada(@NotBlank @Size(max = 60) String assunto, @Size(max = 60) String tela, @NotBlank @Size(max = 1500) String descricao) {
    }

    public record Resposta(@NotBlank @Size(max = 1500) String texto) {
    }

    public record MudarSituacao(@NotNull Situacao situacao) {
    }

    public record MensagemDto(Long id, String autor, String texto, LocalDateTime criadaEm) {
    }

    public record ChamadoDto(Long id, String numero, String assunto, String tela, String descricao, Situacao situacao, String abertoPor,
                             LocalDateTime criadoEm, LocalDateTime atualizadoEm, List<MensagemDto> mensagens) {
    }

    private final ChamadoRepository repo;
    private final MensagemRepository mensagens;
    private final Clock clock;

    public ChamadoController(ChamadoRepository repo, MensagemRepository mensagens, Clock clock) {
        this.repo = repo;
        this.mensagens = mensagens;
        this.clock = clock;
    }

    private ChamadoDto dto(Chamado c) {
        return new ChamadoDto(c.id, String.format("CH-%05d", c.id), c.assunto, c.tela, c.descricao, Situacao.valueOf(c.situacao), c.abertoPor, c.criadoEm, c.atualizadoEm,
                mensagens.findByChamadoIdOrderById(c.id).stream().map(m -> new MensagemDto(m.id, m.autor, m.texto, m.criadaEm)).toList());
    }

    private Chamado achar(Long id) {
        return repo.findById(id).orElseThrow(() -> new Erros.NaoEncontrado("Chamado não encontrado."));
    }

    @GetMapping("/api/chamados")
    public List<ChamadoDto> listar() {
        return repo.findTop200ByOrderByAtualizadoEmDesc().stream().map(this::dto).toList();
    }

    @PostMapping("/api/chamados")
    @ResponseStatus(HttpStatus.CREATED)
    public ChamadoDto abrir(@Valid @RequestBody Entrada d, Authentication quem) {
        Chamado c = new Chamado();
        c.assunto = d.assunto().strip();
        c.tela = d.tela() == null || d.tela().isBlank() ? null : d.tela().strip();
        c.descricao = d.descricao().strip();
        c.abertoPor = quem == null ? null : quem.getName();
        c.criadoEm = c.atualizadoEm = LocalDateTime.now(clock);
        return dto(repo.save(c));
    }

    /** Anota uma resposta ou novidade; um chamado resolvido que recebe resposta volta a ficar em andamento. */
    @PostMapping("/api/chamados/{id}/mensagens")
    @Transactional
    public ChamadoDto responder(@PathVariable Long id, @Valid @RequestBody Resposta d, Authentication quem) {
        Chamado c = achar(id);
        ChamadoMensagem m = new ChamadoMensagem();
        m.chamadoId = id;
        m.autor = quem == null ? null : quem.getName();
        m.texto = d.texto().strip();
        m.criadaEm = LocalDateTime.now(clock);
        mensagens.save(m);
        if (Situacao.RESOLVIDO.name().equals(c.situacao)) c.situacao = Situacao.EM_ANDAMENTO.name();
        c.atualizadoEm = m.criadaEm;
        return dto(repo.save(c));
    }

    @PutMapping("/api/chamados/{id}/situacao")
    public ChamadoDto situacao(@PathVariable Long id, @Valid @RequestBody MudarSituacao d) {
        Chamado c = achar(id);
        c.situacao = d.situacao().name();
        c.atualizadoEm = LocalDateTime.now(clock);
        return dto(repo.save(c));
    }
}
