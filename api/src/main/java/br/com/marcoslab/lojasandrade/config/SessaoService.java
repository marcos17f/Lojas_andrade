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
        String token = Tokens.aleatorio(32);
        LocalDateTime agora = LocalDateTime.now(clock);
        repo.save(new Sessao(Tokens.sha256(token), login, agora.plus(DURACAO), agora));
        return token;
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
