package br.com.marcoslab.lojasandrade.ui;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** Preferências de interface de um usuário (barra recolhida, seções fechadas…), guardadas como JSON. */
@Entity
@Table(name = "ui_estado")
public class UiEstado {
    @Id
    private String usuario;
    @Column(nullable = false)
    private String json;

    public UiEstado() {
    }

    public UiEstado(String usuario, String json) {
        this.usuario = usuario;
        this.json = json;
    }

    public String getUsuario() { return usuario; }
    public String getJson() { return json; }
    public void setJson(String v) { json = v; }
}
