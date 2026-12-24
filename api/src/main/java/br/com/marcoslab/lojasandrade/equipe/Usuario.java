package br.com.marcoslab.lojasandrade.equipe;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "usuario")
public class Usuario {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(nullable = false)
    private String nome;
    @Column(nullable = false, unique = true)
    private String login;
    @Column(name = "senha_hash", nullable = false)
    private String senhaHash;
    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Papel papel;
    @Column(nullable = false)
    private boolean ativo = true;
    /** grupo de trabalho (Balcão, Bancada...); não muda o que a pessoa pode ver */
    private String equipe;

    public String getEquipe() { return equipe; }
    public void setEquipe(String v) { equipe = v; }

    public Long getId() { return id; }
    public String getNome() { return nome; }
    public void setNome(String v) { nome = v; }
    public String getLogin() { return login; }
    public void setLogin(String v) { login = v; }
    public String getSenhaHash() { return senhaHash; }
    public void setSenhaHash(String v) { senhaHash = v; }
    public Papel getPapel() { return papel; }
    public void setPapel(Papel v) { papel = v; }
    public boolean isAtivo() { return ativo; }
    public void setAtivo(boolean v) { ativo = v; }
}
