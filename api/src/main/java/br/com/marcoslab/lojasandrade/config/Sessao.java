package br.com.marcoslab.lojasandrade.config;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.LocalDateTime;

/** Sessão de login do painel (cookie HttpOnly). O token real nunca fica no banco — apenas o hash SHA-256. */
@Entity
@Table(name = "sessao")
public class Sessao {

    @Id
    @Column(name = "token_hash", length = 64)
    private String tokenHash;

    @Column(nullable = false, length = 80)
    private String login;

    @Column(name = "expira_em", nullable = false)
    private LocalDateTime expiraEm;

    @Column(name = "criada_em", nullable = false)
    private LocalDateTime criadaEm;

    /** "Chrome no Windows": para a pessoa reconhecer o aparelho em Minha conta. */
    @Column(length = 80)
    private String aparelho;

    public Sessao() {
    }

    public Sessao(String tokenHash, String login, LocalDateTime expiraEm, LocalDateTime criadaEm) {
        this.tokenHash = tokenHash;
        this.login = login;
        this.expiraEm = expiraEm;
        this.criadaEm = criadaEm;
    }

    public String getTokenHash() { return tokenHash; }
    public String getLogin() { return login; }
    public LocalDateTime getExpiraEm() { return expiraEm; }
    public LocalDateTime getCriadaEm() { return criadaEm; }
    public String getAparelho() { return aparelho; }
    public void setAparelho(String v) { aparelho = v; }
}
