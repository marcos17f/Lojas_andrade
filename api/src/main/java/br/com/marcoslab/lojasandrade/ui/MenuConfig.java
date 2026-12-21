package br.com.marcoslab.lojasandrade.ui;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** Um item da barra lateral: o dono pode desligar ou reordenar. Sem linha, o item aparece normalmente. */
@Entity
@Table(name = "menu_config")
public class MenuConfig {
    @Id
    private String chave;
    @Column(nullable = false)
    private boolean ativo = true;
    private Integer ordem;

    public MenuConfig() {
    }

    public MenuConfig(String chave, boolean ativo, Integer ordem) {
        this.chave = chave;
        this.ativo = ativo;
        this.ordem = ordem;
    }

    public String getChave() { return chave; }
    public boolean isAtivo() { return ativo; }
    public void setAtivo(boolean v) { ativo = v; }
    public Integer getOrdem() { return ordem; }
    public void setOrdem(Integer v) { ordem = v; }
}
