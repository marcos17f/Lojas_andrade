package br.com.marcoslab.lojasandrade.config;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.Optional;

/** Cria, valida e revoga sessões opacas de login (cookie HttpOnly). */
@Service
public class SessaoService {

    public static final String COOKIE = "la_sessao";
    public static final Duration DURACAO = Duration.ofDays(7);

    public interface SessaoRepository extends JpaRepository<Sessao, String> {
        @Modifying
        @Query("delete from Sessao s where s.expiraEm < :agora")
        int removerExpiradas(@Param("agora") LocalDateTime agora);

        @Modifying
        @Query("delete from Sessao s where s.login = :login")
        int removerDoLogin(@Param("login") String login);

        java.util.List<Sessao> findByLoginOrderByCriadaEmDesc(String login);
    }

    /** "Chrome no Windows", "Safari no iPhone"... a partir do User-Agent (sem guardar o texto inteiro). */
    static String aparelhoDe(String ua) {
        if (ua == null || ua.isBlank()) return "Aparelho desconhecido";
        String nav = ua.contains("Edg/") ? "Edge" : ua.contains("OPR/") ? "Opera" : ua.contains("SamsungBrowser") ? "Samsung Internet"
                : ua.contains("Chrome/") ? "Chrome" : ua.contains("Firefox/") ? "Firefox" : ua.contains("Safari/") ? "Safari" : "Navegador";
        String so = ua.contains("iPhone") ? "iPhone" : ua.contains("iPad") ? "iPad" : ua.contains("Android") ? "Android" : ua.contains("Windows") ? "Windows"
                : ua.contains("Mac OS") ? "Mac" : ua.contains("Linux") ? "Linux" : "outro sistema";
        return nav + " no " + so;
    }

    private final SessaoRepository repo;
    private final Clock clock;

    public SessaoService(SessaoRepository repo, Clock clock) {
        this.repo = repo;
        this.clock = clock;
    }

    /** Gera token aleatório de 256 bits e guarda apenas o SHA-256 no banco. */
    @Transactional
    public String criar(String login) {
        return criar(login, null);
    }

    @Transactional
    public String criar(String login, String userAgent) {
        String token = Tokens.aleatorio(32);
        LocalDateTime agora = LocalDateTime.now(clock);
        Sessao s = new Sessao(Tokens.sha256(token), login, agora.plus(DURACAO), agora);
        s.setAparelho(aparelhoDe(userAgent));
        repo.save(s);
        return token;
    }

    public record SessaoDto(String id, String aparelho, LocalDateTime criadaEm, LocalDateTime expiraEm, boolean atual) {
    }

    /** As sessões ativas de quem está logado; {@code id} é o começo do hash (o token nunca sai daqui). */
    public java.util.List<SessaoDto> doLogin(String login, String tokenAtual) {
        String atual = tokenAtual == null ? "" : Tokens.sha256(tokenAtual);
        LocalDateTime agora = LocalDateTime.now(clock);
        return repo.findByLoginOrderByCriadaEmDesc(login).stream().filter(s -> s.getExpiraEm().isAfter(agora))
                .map(s -> new SessaoDto(s.getTokenHash().substring(0, 16), s.getAparelho() == null ? "Aparelho desconhecido" : s.getAparelho(),
                        s.getCriadaEm(), s.getExpiraEm(), s.getTokenHash().equals(atual))).toList();
    }

    /** Encerra uma sessão do próprio login pelo id curto; não mexe nas de outras pessoas. */
    @Transactional
    public void revogarDoLogin(String login, String id) {
        repo.findByLoginOrderByCriadaEmDesc(login).stream().filter(s -> s.getTokenHash().startsWith(id)).forEach(repo::delete);
    }

    /** "Sair de todos os outros aparelhos": fica só a sessão atual. */
    @Transactional
    public int revogarOutras(String login, String tokenAtual) {
        String atual = tokenAtual == null ? "" : Tokens.sha256(tokenAtual);
        var outras = repo.findByLoginOrderByCriadaEmDesc(login).stream().filter(s -> !s.getTokenHash().equals(atual)).toList();
        repo.deleteAll(outras);
        return outras.size();
    }

    /** Devolve o login se o token existir e não tiver expirado. */
    public Optional<String> loginValido(String token) {
        if (token == null || token.isBlank()) return Optional.empty();
        LocalDateTime agora = LocalDateTime.now(clock);
        return repo.findById(Tokens.sha256(token))
                .filter(s -> s.getExpiraEm().isAfter(agora))
                .map(Sessao::getLogin);
    }

    @Transactional
    public void revogar(String token) {
        if (token == null || token.isBlank()) return;
        repo.deleteById(Tokens.sha256(token));
    }

    /** Encerra todas as sessões de um login (ex.: a senha foi trocada). */
    @Transactional
    public void revogarTodas(String login) {
        repo.removerDoLogin(login);
    }

    @Scheduled(cron = "0 0 4 * * *")
    @Transactional
    public void limparExpiradas() {
        repo.removerExpiradas(LocalDateTime.now(clock));
    }
}
