package br.com.marcoslab.lojasandrade.ui;

import br.com.marcoslab.lojasandrade.erro.Erros;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

/** Configuração da barra lateral (dono) e preferências de interface de cada usuário. */
@RestController
public class UiController {

    public interface MenuRepository extends JpaRepository<MenuConfig, String> {
    }

    public interface EstadoRepository extends JpaRepository<UiEstado, String> {
    }

    public record ItemMenu(@NotBlank @Size(max = 40) String chave, boolean ativo, Integer ordem) {
        static ItemMenu de(MenuConfig m) {
            return new ItemMenu(m.getChave(), m.isAtivo(), m.getOrdem());
        }
    }

    public record Estado(@Size(max = 2000) String json) {
    }

    private final MenuRepository menu;
    private final EstadoRepository estados;
    private final ObjectMapper mapper;

    public UiController(MenuRepository menu, EstadoRepository estados, ObjectMapper mapper) {
        this.menu = menu;
        this.estados = estados;
        this.mapper = mapper;
    }

    @GetMapping("/api/ui/menu")
    public List<ItemMenu> itens() {
        return menu.findAll().stream().map(ItemMenu::de).toList();
    }

    /** Só o dono (ver SegurancaConfig). Grava os itens enviados; os que não vierem ficam como estavam. */
    @PutMapping("/api/ui/menu")
    @Transactional
    public List<ItemMenu> salvarMenu(@RequestBody List<@Valid ItemMenu> itens) {
        for (ItemMenu i : itens) menu.save(new MenuConfig(i.chave(), i.ativo(), i.ordem()));
        return itens();
    }

    @GetMapping("/api/ui/estado")
    public Estado meuEstado(Authentication auth) {
        return new Estado(estados.findById(auth.getName()).map(UiEstado::getJson).orElse("{}"));
    }

    @PutMapping("/api/ui/estado")
    public Estado salvarEstado(@Valid @RequestBody Estado d, Authentication auth) {
        String json = d.json() == null ? "{}" : d.json();
        try {
            JsonNode n = mapper.readTree(json);
            if (!n.isObject()) throw new Erros.Validacao(Map.of("json", "O estado precisa ser um objeto JSON."));
        } catch (JsonProcessingException e) {
            throw new Erros.Validacao(Map.of("json", "JSON inválido."));
        }
        estados.save(new UiEstado(auth.getName(), json));
        return new Estado(json);
    }
}
