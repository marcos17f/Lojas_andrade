package br.com.marcoslab.lojasandrade.equipe;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import org.springframework.data.jpa.repository.JpaRepository;

/** Nome, e-mail, telefone e cargo que a própria pessoa edita em "Minha conta". */
@Entity
@Table(name = "perfil")
public class Perfil {

    public interface PerfilRepository extends JpaRepository<Perfil, String> {
    }

    @Id
    private String login;
    @Column(nullable = false)
    private String nome;
    private String email;
    private String telefone;
    private String cargo;

    protected Perfil() {
    }

    public Perfil(String login) {
        this.login = login;
    }

    public String getLogin() { return login; }
    public String getNome() { return nome; }
    public void setNome(String v) { nome = v; }
    public String getEmail() { return email; }
    public void setEmail(String v) { email = v; }
    public String getTelefone() { return telefone; }
    public void setTelefone(String v) { telefone = v; }
    public String getCargo() { return cargo; }
    public void setCargo(String v) { cargo = v; }
}
