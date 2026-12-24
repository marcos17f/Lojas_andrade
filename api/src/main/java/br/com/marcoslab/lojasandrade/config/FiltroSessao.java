package br.com.marcoslab.lojasandrade.config;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;

/** Autentica o usuário pelo cookie HttpOnly {@code la_sessao}, recarregando o papel/ativo do banco a cada pedido. */
@Component
public class FiltroSessao extends OncePerRequestFilter {

    private final SessaoService sessoes;
    private final UserDetailsService usuarios;

    public FiltroSessao(SessaoService sessoes, UserDetailsService usuarios) {
        this.sessoes = sessoes;
        this.usuarios = usuarios;
    }

    public static String lerCookie(HttpServletRequest req) {
        Cookie[] cookies = req.getCookies();
        if (cookies == null) return null;
        for (Cookie c : cookies) {
            if (SessaoService.COOKIE.equals(c.getName())) return c.getValue();
        }
        return null;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
            throws ServletException, IOException {
        if (SecurityContextHolder.getContext().getAuthentication() == null) {
            String token = lerCookie(req);
            sessoes.loginValido(token).ifPresent(login -> {
                try {
                    UserDetails u = usuarios.loadUserByUsername(login);
                    var auth = new UsernamePasswordAuthenticationToken(u, null, u.getAuthorities());
                    auth.setDetails(new WebAuthenticationDetailsSource().buildDetails(req));
                    SecurityContextHolder.getContext().setAuthentication(auth);
                } catch (UsernameNotFoundException desativado) {
                    // usuário foi desativado depois do login: revoga a sessão
                    sessoes.revogar(token);
                }
            });
        }
        chain.doFilter(req, res);
    }
}
