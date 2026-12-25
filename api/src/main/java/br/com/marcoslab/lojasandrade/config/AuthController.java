package br.com.marcoslab.lojasandrade.config;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import java.time.Duration;
import java.util.Map;

/** Login e logout do painel por cookie HttpOnly (SameSite=Lax). A senha nunca fica guardada no navegador. */
@RestController
public class AuthController {

    public record Credenciais(@NotBlank String usuario, @NotBlank String senha) {
    }

    private final AuthenticationManager authManager;
    private final SessaoService sessoes;
    private final LimiteDeLogin limite;

    public AuthController(AuthenticationManager authManager, SessaoService sessoes, LimiteDeLogin limite) {
        this.authManager = authManager;
        this.sessoes = sessoes;
        this.limite = limite;
    }

    private static boolean ehHttps(HttpServletRequest req) {
        return req.isSecure() || "https".equalsIgnoreCase(req.getHeader("X-Forwarded-Proto"));
    }

    private static ResponseCookie cookie(String valor, Duration maxAge, boolean secure) {
        return ResponseCookie.from(SessaoService.COOKIE, valor)
                .httpOnly(true)
                .secure(secure)
                .sameSite("Lax")
                .path("/")
                .maxAge(maxAge)
                .build();
    }

    @PostMapping("/api/auth/login")
    public ResponseEntity<?> entrar(@Valid @RequestBody Credenciais d, HttpServletRequest req) {
        // usuário travado por senhas erradas: nem confere a senha (mesmo a certa espera o bloqueio acabar)
        long espera = limite.segundosBloqueado(d.usuario());
        if (espera > 0) {
            return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS).header(HttpHeaders.RETRY_AFTER, String.valueOf(espera))
                    .body(ProblemDetail.forStatusAndDetail(HttpStatus.TOO_MANY_REQUESTS, "Muitas tentativas de login erradas. Tente de novo em alguns minutos."));
        }
        var pedido = new UsernamePasswordAuthenticationToken(d.usuario().trim(), d.senha());
        // anexa o IP para o LimiteDeLogin contar falhas/sucessos deste endereço
        pedido.setDetails(new WebAuthenticationDetailsSource().buildDetails(req));
        try {
            Authentication auth = authManager.authenticate(pedido);
            String token = sessoes.criar(auth.getName(), req.getHeader(HttpHeaders.USER_AGENT));
            return ResponseEntity.ok()
                    .header(HttpHeaders.SET_COOKIE, cookie(token, SessaoService.DURACAO, ehHttps(req)).toString())
                    .body(Map.of("ok", true));
        } catch (AuthenticationException e) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(ProblemDetail.forStatusAndDetail(HttpStatus.UNAUTHORIZED, "Usuário ou senha incorretos."));
        }
    }

    /** Aparelhos conectados em Minha conta. */
    @org.springframework.web.bind.annotation.GetMapping("/api/me/sessoes")
    public java.util.List<SessaoService.SessaoDto> minhasSessoes(Authentication quem, HttpServletRequest req) {
        return sessoes.doLogin(quem.getName(), FiltroSessao.lerCookie(req));
    }

    @org.springframework.web.bind.annotation.DeleteMapping("/api/me/sessoes/{id}")
    public ResponseEntity<Void> encerrarSessao(@org.springframework.web.bind.annotation.PathVariable String id, Authentication quem) {
        if (!id.matches("[0-9a-f]{16}")) return ResponseEntity.badRequest().build();
        sessoes.revogarDoLogin(quem.getName(), id);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/api/me/sessoes/sair-das-outras")
    public Map<String, Integer> sairDasOutras(Authentication quem, HttpServletRequest req) {
        return Map.of("encerradas", sessoes.revogarOutras(quem.getName(), FiltroSessao.lerCookie(req)));
    }

    @PostMapping("/api/auth/logout")
    public ResponseEntity<Void> sair(HttpServletRequest req) {
        sessoes.revogar(FiltroSessao.lerCookie(req));
        return ResponseEntity.noContent()
                .header(HttpHeaders.SET_COOKIE, cookie("", Duration.ZERO, ehHttps(req)).toString())
                .build();
    }
}
