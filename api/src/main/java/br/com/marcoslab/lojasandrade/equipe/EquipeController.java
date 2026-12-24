package br.com.marcoslab.lojasandrade.equipe;

import br.com.marcoslab.lojasandrade.config.FiltroSessao;
import br.com.marcoslab.lojasandrade.config.SessaoService;
import br.com.marcoslab.lojasandrade.erro.Erros;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;
import java.util.Optional;

/** Equipe da loja: só o dono mexe (regra em SegurancaConfig). Login e papel de quem está logado vêm de /api/me. */
@RestController
public class EquipeController {

    public interface UsuarioRepository extends JpaRepository<Usuario, Long> {
        Optional<Usuario> findByLogin(String login);
    }

    public record UsuarioDto(Long id, String nome, String login, Papel papel, boolean ativo, String email, String telefone, String cargo, String equipe) {
        static UsuarioDto de(Usuario u) {
            return new UsuarioDto(u.getId(), u.getNome(), u.getLogin(), u.getPapel(), u.isAtivo(), null, null, null, u.getEquipe());
        }

        UsuarioDto com(Perfil p) {
            return p == null ? this : new UsuarioDto(id, p.getNome(), login, papel, ativo, p.getEmail(), p.getTelefone(), p.getCargo(), equipe);
        }
    }

    /** O que a pessoa edita em "Minha conta": login, papel e acesso continuam com o dono, em Equipe. */
    public record PerfilEntrada(@NotBlank @Size(max = 120) String nome, @jakarta.validation.constraints.Email @Size(max = 120) String email,
                                @Size(max = 20) String telefone, @Size(max = 60) String cargo) {
    }

    public record UsuarioEntrada(@NotBlank @Size(max = 120) String nome,
                                 @Pattern(regexp = "[a-z0-9._-]{3,30}", message = "Use de 3 a 30 letras minúsculas, números, ponto, hífen ou _.") String login,
                                 @NotNull Papel papel, boolean ativo, String senha,
                                 @Size(max = 60) String equipe, @Size(max = 60) String cargo) {
    }

    private static final String SENHA_CURTA = "A senha precisa ter pelo menos 8 caracteres.";

    private final UsuarioRepository repo;
    private final PasswordEncoder encoder;
    private final String loginDoDono;
    private final SessaoService sessoes;
    private final Perfil.PerfilRepository perfis;

    public EquipeController(UsuarioRepository repo, PasswordEncoder encoder, @Value("${app.painel.usuario}") String loginDoDono, SessaoService sessoes,
                            Perfil.PerfilRepository perfis) {
        this.perfis = perfis;
        this.repo = repo;
        this.encoder = encoder;
        this.loginDoDono = loginDoDono;
        this.sessoes = sessoes;
    }

    @GetMapping("/api/me")
    public UsuarioDto eu(Authentication a) {
        return repo.findByLogin(a.getName()).map(UsuarioDto::de)
                .orElse(new UsuarioDto(0L, "Dono da loja", a.getName(), Papel.DONO, true, null, null, null, null))
                .com(perfis.findById(a.getName()).orElse(null));
    }

    /** Cada um edita os próprios dados; o nome novo também vale na lista da equipe e no chat. */
    @org.springframework.web.bind.annotation.PutMapping("/api/me")
    public UsuarioDto editarPerfil(@Valid @RequestBody PerfilEntrada d, Authentication a) {
        Perfil p = perfis.findById(a.getName()).orElseGet(() -> new Perfil(a.getName()));
        p.setNome(d.nome().strip());
        p.setEmail(d.email() == null || d.email().isBlank() ? null : d.email().strip().toLowerCase());
        String tel = d.telefone() == null ? "" : d.telefone().replaceAll("\\D", "");
        p.setTelefone(tel.isEmpty() ? null : tel);
        p.setCargo(d.cargo() == null || d.cargo().isBlank() ? null : d.cargo().strip());
        perfis.save(p);
        repo.findByLogin(a.getName()).ifPresent(u -> {
            u.setNome(p.getNome());
            repo.save(u);
        });
        return eu(a);
    }

    public record TrocaSenha(@NotBlank String atual, @NotBlank String nova) {
    }

    /** Cada usuário troca a própria senha (confere a atual). A do dono principal vem da instalação. */
    @org.springframework.web.bind.annotation.PostMapping("/api/me/senha")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void trocarSenha(@Valid @RequestBody TrocaSenha d, Authentication a, HttpServletRequest req) {
        Usuario u = repo.findByLogin(a.getName())
                .orElseThrow(() -> new Erros.Conflito("A senha do dono principal é definida na instalação do sistema. Fale com o suporte para trocar."));
        if (!encoder.matches(d.atual(), u.getSenhaHash())) throw new Erros.Validacao(Map.of("atual", "A senha atual não confere."));
        if (d.nova().length() < 8) throw new Erros.Validacao(Map.of("nova", SENHA_CURTA));
        u.setSenhaHash(encoder.encode(d.nova()));
        repo.save(u);
        // derruba os outros aparelhos logados com a senha antiga, mantendo a sessão atual
        sessoes.revogarOutras(u.getLogin(), FiltroSessao.lerCookie(req));
    }

    @GetMapping("/api/usuarios")
    public List<UsuarioDto> listar() {
        Map<String, Perfil> p = new java.util.HashMap<>();
        perfis.findAll().forEach(x -> p.put(x.getLogin(), x));
        return repo.findAll(Sort.by("nome")).stream().map(u -> UsuarioDto.de(u).com(p.get(u.getLogin()))).toList();
    }

    @PostMapping("/api/usuarios")
    @ResponseStatus(HttpStatus.CREATED)
    public UsuarioDto criar(@Valid @RequestBody UsuarioEntrada d) {
        if (d.login() == null || d.login().isBlank()) throw new Erros.Validacao(Map.of("login", "Informe o login."));
        if (d.senha() == null || d.senha().length() < 8) throw new Erros.Validacao(Map.of("senha", SENHA_CURTA));
        if (d.login().equals(loginDoDono) || repo.findByLogin(d.login()).isPresent()) {
            throw new Erros.Conflito("Esse login já está em uso.");
        }
        Usuario u = new Usuario();
        u.setLogin(d.login());
        u.setSenhaHash(encoder.encode(d.senha()));
        aplicar(u, d);
        Usuario salvo = repo.save(u);
        return UsuarioDto.de(salvo).com(perfil(salvo, d));
    }

    /** O login não muda. Senha em branco mantém a atual. */
    @PutMapping("/api/usuarios/{id}")
    public UsuarioDto editar(@PathVariable Long id, @Valid @RequestBody UsuarioEntrada d) {
        Usuario u = repo.findById(id).orElseThrow(() -> new Erros.NaoEncontrado("Usuário não encontrado."));
        boolean trocouSenha = d.senha() != null && !d.senha().isEmpty();
        if (trocouSenha) {
            if (d.senha().length() < 8) throw new Erros.Validacao(Map.of("senha", SENHA_CURTA));
            u.setSenhaHash(encoder.encode(d.senha()));
        }
        aplicar(u, d);
        Usuario salvo = repo.save(u);
        // senha nova derruba as sessões abertas com a antiga (ex.: funcionário que saiu da loja)
        if (trocouSenha) sessoes.revogarTodas(salvo.getLogin());
        return UsuarioDto.de(salvo).com(perfil(salvo, d));
    }

    private static void aplicar(Usuario u, UsuarioEntrada d) {
        u.setNome(d.nome().trim());
        u.setPapel(d.papel());
        u.setAtivo(d.ativo());
        if (d.equipe() != null) u.setEquipe(d.equipe().isBlank() ? null : d.equipe().strip());
    }

    /** A função (cargo) fica no perfil da pessoa; o nome do perfil acompanha o que o dono salvou. cargo null = não mexe. */
    private Perfil perfil(Usuario u, UsuarioEntrada d) {
        Perfil p = perfis.findById(u.getLogin()).orElse(null);
        if (p == null && (d.cargo() == null || d.cargo().isBlank())) return null;
        if (p == null) p = new Perfil(u.getLogin());
        p.setNome(u.getNome());
        if (d.cargo() != null) p.setCargo(d.cargo().isBlank() ? null : d.cargo().strip());
        return perfis.save(p);
    }
}
