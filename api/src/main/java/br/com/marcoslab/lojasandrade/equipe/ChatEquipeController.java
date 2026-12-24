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

    @Entity(name = "MensagemEquipe")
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
        /** Nulo = canal geral; preenchido = conversa direta com essa pessoa. */
        @Column(name = "destinatario_login")
        private String destinatarioLogin;
    }

    public interface MensagemEquipeRepository extends JpaRepository<MensagemEquipe, Long> {
        List<MensagemEquipe> findTop200ByDestinatarioLoginIsNullOrderByIdDesc();

        List<MensagemEquipe> findTop200ByDestinatarioLoginIsNullAndIdGreaterThanOrderByIdAsc(Long id);

        @org.springframework.data.jpa.repository.Query("select m from MensagemEquipe m where m.id > :depois and "
                + "((m.autorLogin = :eu and m.destinatarioLogin = :outro) or (m.autorLogin = :outro and m.destinatarioLogin = :eu)) order by m.id desc")
        List<MensagemEquipe> direta(@org.springframework.data.repository.query.Param("eu") String eu,
                                    @org.springframework.data.repository.query.Param("outro") String outro,
                                    @org.springframework.data.repository.query.Param("depois") long depois,
                                    org.springframework.data.domain.Pageable pagina);
    }

    public record MensagemDto(Long id, String autorLogin, String autorNome, String texto, LocalDateTime criadaEm, String destinatarioLogin) {
        static MensagemDto de(MensagemEquipe m) {
            return new MensagemDto(m.id, m.autorLogin, m.autorNome, m.texto, m.criadaEm, m.destinatarioLogin);
        }
    }

    /** {@code para} em branco = canal geral. */
    public record NovaMensagem(@NotBlank @Size(max = 2000) String texto, String para) {
    }

    public record Pessoa(String login, String nome) {
    }

    private final MensagemEquipeRepository repo;
    private final UsuarioRepository usuarios;
    private final Clock clock;
    private final String loginDoDono;
    private final Perfil.PerfilRepository perfis;

    public ChatEquipeController(MensagemEquipeRepository repo, UsuarioRepository usuarios, Clock clock, Perfil.PerfilRepository perfis,
                                @org.springframework.beans.factory.annotation.Value("${app.painel.usuario}") String loginDoDono) {
        this.repo = repo;
        this.usuarios = usuarios;
        this.clock = clock;
        this.loginDoDono = loginDoDono;
        this.perfis = perfis;
    }

    /** Com quem dá para conversar direto: os usuários ativos e o dono, menos eu. */
    @GetMapping("/api/chat-equipe/pessoas")
    public List<Pessoa> pessoas(Authentication quem) {
        List<Pessoa> lista = new ArrayList<>();
        if (!loginDoDono.equals(quem.getName())) lista.add(new Pessoa(loginDoDono, perfis.findById(loginDoDono).map(Perfil::getNome).orElse("Dono da loja")));
        usuarios.findAll(org.springframework.data.domain.Sort.by("nome")).stream()
                .filter(u -> u.isAtivo() && !u.getLogin().equals(quem.getName()) && !u.getLogin().equals(loginDoDono))
                .forEach(u -> lista.add(new Pessoa(u.getLogin(), u.getNome())));
        return lista;
    }

    /** As últimas 200 mensagens, da mais antiga à mais nova; com {@code depois}, só as que chegaram depois desse id. */
    @GetMapping("/api/chat-equipe")
    public List<MensagemDto> listar(@RequestParam(defaultValue = "0") long depois, @RequestParam(required = false) String com, Authentication quem) {
        List<MensagemEquipe> ms;
        if (com != null && !com.isBlank()) {
            ms = new ArrayList<>(repo.direta(quem.getName(), com, depois, org.springframework.data.domain.PageRequest.of(0, 200)));
            Collections.reverse(ms);
        } else if (depois > 0) {
            ms = repo.findTop200ByDestinatarioLoginIsNullAndIdGreaterThanOrderByIdAsc(depois);
        } else {
            ms = new ArrayList<>(repo.findTop200ByDestinatarioLoginIsNullOrderByIdDesc());
            Collections.reverse(ms);
        }
        return ms.stream().map(MensagemDto::de).toList();
    }

    @PostMapping("/api/chat-equipe")
    @ResponseStatus(HttpStatus.CREATED)
    public MensagemDto enviar(@Valid @RequestBody NovaMensagem d, Authentication quem) {
        MensagemEquipe m = new MensagemEquipe();
        m.autorLogin = quem.getName();
        m.autorNome = perfis.findById(quem.getName()).map(Perfil::getNome)
                .orElseGet(() -> usuarios.findByLogin(quem.getName()).map(Usuario::getNome).orElse("Dono da loja"));
        m.texto = d.texto().strip();
        if (d.para() != null && !d.para().isBlank()) {
            String para = d.para().strip();
            boolean existe = para.equals(loginDoDono) || usuarios.findByLogin(para).map(Usuario::isAtivo).orElse(false);
            if (!existe || para.equals(quem.getName())) throw new br.com.marcoslab.lojasandrade.erro.Erros.NaoEncontrado("Pessoa não encontrada na equipe.");
            m.destinatarioLogin = para;
        }
        m.criadaEm = LocalDateTime.now(clock);
        return MensagemDto.de(repo.save(m));
    }
}
