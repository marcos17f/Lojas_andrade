package br.com.marcoslab.lojasandrade.equipe;

import br.com.marcoslab.lojasandrade.equipe.EquipeController.UsuarioRepository;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.time.Clock;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/** Chat interno da equipe: um canal geral para quem usa o painel. Qualquer perfil logado lê e escreve. */
@RestController
public class ChatEquipeController {

    @Entity
    @Table(name = "mensagem_equipe")
    public static class MensagemEquipe {
        @Id
        @GeneratedValue(strategy = GenerationType.IDENTITY)
        private Long id;
        @Column(name = "autor_login", nullable = false)
        private String autorLogin;
        @Column(name = "autor_nome", nullable = false)
        private String autorNome;
        @Column(nullable = false)
        private String texto;
        @Column(name = "criada_em", nullable = false)
        private LocalDateTime criadaEm;
    }

    public interface MensagemEquipeRepository extends JpaRepository<MensagemEquipe, Long> {
        List<MensagemEquipe> findTop200ByOrderByIdDesc();

        List<MensagemEquipe> findTop200ByIdGreaterThanOrderByIdAsc(Long id);
    }

    public record MensagemDto(Long id, String autorLogin, String autorNome, String texto, LocalDateTime criadaEm) {
        static MensagemDto de(MensagemEquipe m) {
            return new MensagemDto(m.id, m.autorLogin, m.autorNome, m.texto, m.criadaEm);
        }
    }

    public record NovaMensagem(@NotBlank @Size(max = 2000) String texto) {
    }

    private final MensagemEquipeRepository repo;
    private final UsuarioRepository usuarios;
    private final Clock clock;

    public ChatEquipeController(MensagemEquipeRepository repo, UsuarioRepository usuarios, Clock clock) {
        this.repo = repo;
        this.usuarios = usuarios;
        this.clock = clock;
    }

    /** As últimas 200 mensagens, da mais antiga à mais nova; com {@code depois}, só as que chegaram depois desse id. */
    @GetMapping("/api/chat-equipe")
    public List<MensagemDto> listar(@RequestParam(defaultValue = "0") long depois) {
        List<MensagemEquipe> ms;
        if (depois > 0) {
            ms = repo.findTop200ByIdGreaterThanOrderByIdAsc(depois);
        } else {
            ms = new ArrayList<>(repo.findTop200ByOrderByIdDesc());
            Collections.reverse(ms);
        }
        return ms.stream().map(MensagemDto::de).toList();
    }

    @PostMapping("/api/chat-equipe")
    @ResponseStatus(HttpStatus.CREATED)
    public MensagemDto enviar(@Valid @RequestBody NovaMensagem d, Authentication quem) {
        MensagemEquipe m = new MensagemEquipe();
        m.autorLogin = quem.getName();
        m.autorNome = usuarios.findByLogin(quem.getName()).map(Usuario::getNome).orElse("Dono da loja");
        m.texto = d.texto().strip();
        m.criadaEm = LocalDateTime.now(clock);
        return MensagemDto.de(repo.save(m));
    }
}
