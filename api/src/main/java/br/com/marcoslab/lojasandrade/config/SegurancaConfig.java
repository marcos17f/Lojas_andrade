package br.com.marcoslab.lojasandrade.config;

import br.com.marcoslab.lojasandrade.equipe.EquipeController.UsuarioRepository;
import br.com.marcoslab.lojasandrade.equipe.Usuario;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.factory.PasswordEncoderFactories;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.www.BasicAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.time.Clock;
import java.time.ZoneId;
import java.util.List;

/** Login do painel (HTTP Basic, sem sessão): o dono vem do application.yml / variáveis de ambiente, a equipe vem do banco. */
@Configuration
public class SegurancaConfig {

    @Bean
    public SecurityFilterChain filtro(HttpSecurity http, LimiteDeLogin limiteDeLogin, FiltroSessao filtroSessao) throws Exception {
        http
                .addFilterBefore(limiteDeLogin, BasicAuthenticationFilter.class)
                .addFilterBefore(filtroSessao, BasicAuthenticationFilter.class)
                .csrf(c -> c.disable()) // API consumida via proxy same-origin com cookie SameSite=Lax ou HTTP Basic
                .cors(Customizer.withDefaults())
                .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(a -> a
                        // segunda passagem interna de uma requisição já autorizada (fim do tempo real/SSE) e página de erro:
                        // sem sessão no servidor ela chega sem login, o Security tentava responder 401 com a resposta já enviada
                        // e enchia o log de erro a cada desconexão
                        .dispatcherTypeMatchers(jakarta.servlet.DispatcherType.ASYNC, jakarta.servlet.DispatcherType.ERROR).permitAll()
                        .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()
                        .requestMatchers("/error").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/publico/**", "/api/saude", "/actuator/health").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/publico/garantia", "/api/auth/login", "/api/auth/logout").permitAll()
                        // link do cliente: aprova ou recusa o orçamento pelo código secreto da OS (sem login)
                        .requestMatchers(HttpMethod.POST, "/api/publico/os/*/decisao", "/api/publico/proposta/*/decisao").permitAll()
                        // webhook da Meta: sem login, protegido pela assinatura do corpo
                        .requestMatchers("/api/whatsapp/webhook").permitAll()
                        // webhook da Evolution: sem login, protegido pelo token na URL
                        .requestMatchers(HttpMethod.POST, "/api/whatsapp/evolution").permitAll()
                        // conexão do WhatsApp (status, QR, desconectar): só o dono
                        .requestMatchers("/api/whatsapp/**").hasRole("DONO")
                        // dono: dinheiro, equipe e configurações; atendente: balcão (venda, produtos, campanhas);
                        // técnico: só o que sobra (ordens, clientes, garantias, lembretes, leitura de categorias e da loja)
                        .requestMatchers("/api/usuarios/**", "/api/financeiro/**", "/api/metas/**", "/api/notas/**").hasRole("DONO")
                        .requestMatchers(HttpMethod.PUT, "/api/loja").hasRole("DONO")
                        // o que o agente consulta (unidades, vagas, preços, artigos, mídias): todos leem, só o dono escreve
                        .requestMatchers(HttpMethod.POST, "/api/unidades/**", "/api/precos/**", "/api/artigos/**", "/api/midias/**").hasRole("DONO")
                        .requestMatchers(HttpMethod.PUT, "/api/unidades/**", "/api/precos/**", "/api/artigos/**", "/api/midias/**").hasRole("DONO")
                        .requestMatchers(HttpMethod.PATCH, "/api/unidades/**", "/api/precos/**", "/api/artigos/**", "/api/midias/**").hasRole("DONO")
                        .requestMatchers(HttpMethod.DELETE, "/api/unidades/**", "/api/precos/**", "/api/artigos/**", "/api/midias/**").hasRole("DONO")
                        // ciclo da OS (spec 006): serviços e nota só o dono; orçamento dono e técnico; link de pagamento dono e atendente
                        .requestMatchers(HttpMethod.POST, "/api/servicos/**").hasRole("DONO")
                        .requestMatchers(HttpMethod.PUT, "/api/servicos/**").hasRole("DONO")
                        .requestMatchers(HttpMethod.PUT, "/api/ordens/*/opcoes").hasAnyRole("DONO", "TECNICO")
                        .requestMatchers(HttpMethod.DELETE, "/api/ordens/*/fotos/*").hasAnyRole("DONO", "TECNICO")
                        .requestMatchers(HttpMethod.POST, "/api/ordens/*/nota").hasRole("DONO")
                        .requestMatchers(HttpMethod.POST, "/api/ordens/*/link-pagamento").hasAnyRole("DONO", "ATENDENTE")
                        .requestMatchers("/api/painel/**", "/api/sistema/**").hasRole("DONO")
                        .requestMatchers(HttpMethod.POST, "/api/categorias").hasRole("DONO")
                        .requestMatchers(HttpMethod.PUT, "/api/categorias/**").hasRole("DONO")
                        .requestMatchers("/api/importar/**").hasRole("DONO")
                        // cancelar venda mexe no caixa: só o dono
                        .requestMatchers(HttpMethod.POST, "/api/vendas/*/cancelar").hasRole("DONO")
                        .requestMatchers("/api/vendas/**", "/api/produtos/**", "/api/estoque/**", "/api/campanhas/**", "/api/agendamentos/**", "/api/propostas/**", "/api/contratos/**").hasAnyRole("DONO", "ATENDENTE")
                        // barra lateral: só o dono muda quais itens aparecem; o estado de cada usuário é dele
                        .requestMatchers(HttpMethod.PUT, "/api/ui/menu").hasRole("DONO")
                        // agente de atendimento: configuração, execuções e indicadores só do dono
                        .requestMatchers("/api/agente/**").hasRole("DONO")
                        // CRM: conversas e funil de vendas
                        .requestMatchers("/api/conversas/**", "/api/cards/**", "/api/funis/**", "/api/colunas/**", "/api/tags/**", "/api/stream/**")
                        .hasAnyRole("DONO", "ATENDENTE")
                        .requestMatchers("/api/**").authenticated()
                        .anyRequest().denyAll())
                // 401 sem WWW-Authenticate, para o navegador não abrir a janela nativa de login
                .httpBasic(b -> b.authenticationEntryPoint((req, res, e) -> res.sendError(401)));
        return http.build();
    }

    /** O limite de login roda só dentro da cadeia de segurança (senão o Spring Boot o registraria duas vezes). */
    @Bean
    public FilterRegistrationBean<LimiteDeLogin> naoRegistrarLimiteDeLoginDeNovo(LimiteDeLogin filtro) {
        FilterRegistrationBean<LimiteDeLogin> r = new FilterRegistrationBean<>(filtro);
        r.setEnabled(false);
        return r;
    }

    /** O filtro de cookie de sessão também roda só dentro da cadeia do Spring Security. */
    @Bean
    public FilterRegistrationBean<FiltroSessao> naoRegistrarFiltroSessaoDeNovo(FiltroSessao filtro) {
        FilterRegistrationBean<FiltroSessao> r = new FilterRegistrationBean<>(filtro);
        r.setEnabled(false);
        return r;
    }

    @Bean
    public AuthenticationManager authenticationManager(AuthenticationConfiguration cfg) throws Exception {
        return cfg.getAuthenticationManager();
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return PasswordEncoderFactories.createDelegatingPasswordEncoder();
    }

    /** O dono vem do application.yml (sempre existe); técnicos e atendentes vêm do banco, só os ativos. */
    @Bean
    public UserDetailsService usuarios(@Value("${app.painel.usuario}") String usuario,
                                       @Value("${app.painel.senha}") String senha, UsuarioRepository repo) {
        return login -> {
            // objeto novo a cada consulta: o Spring apaga a senha do UserDetails depois do login
            if (login.equals(usuario)) return User.withUsername(usuario).password(senha).roles("DONO").build();
            return repo.findByLogin(login).filter(Usuario::isAtivo)
                    .<UserDetails>map(u -> User.withUsername(u.getLogin()).password(u.getSenhaHash()).roles(u.getPapel().name()).build())
                    .orElseThrow(() -> new UsernameNotFoundException("Usuário não encontrado."));
        };
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource(@Value("${app.cors.origens}") List<String> origens) {
        CorsConfiguration c = new CorsConfiguration();
        c.setAllowedOrigins(origens);
        c.setAllowCredentials(true);
        c.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE"));
        c.setAllowedHeaders(List.of("Authorization", "Content-Type"));
        UrlBasedCorsConfigurationSource fonte = new UrlBasedCorsConfigurationSource();
        fonte.registerCorsConfiguration("/api/**", c);
        return fonte;
    }

    /** Relógio em America/Sao_Paulo; injetado para os testes poderem controlar "hoje". */
    @Bean
    public Clock clock() {
        return Clock.system(ZoneId.of("America/Sao_Paulo"));
    }
}
