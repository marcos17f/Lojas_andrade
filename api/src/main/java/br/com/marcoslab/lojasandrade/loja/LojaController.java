package br.com.marcoslab.lojasandrade.loja;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
public class LojaController {

    public record LojaDto(@NotBlank String nome, String whatsapp, String cidade, String endereco, String horarioTexto,
                          String instagram, @Min(0) @Max(365) int diasAvisoGarantia, @jakarta.validation.constraints.Size(max = 2000) String condicoesOs) {
        static LojaDto de(Loja l) {
            return new LojaDto(l.getNome(), l.getWhatsapp(), l.getCidade(), l.getEndereco(), l.getHorarioTexto(),
                    l.getInstagram(), l.getDiasAvisoGarantia(), l.getCondicoesOs());
        }
    }

    private final LojaRepository repo;

    public LojaController(LojaRepository repo) {
        this.repo = repo;
    }

    @GetMapping("/api/saude")
    public Map<String, String> saude() {
        return Map.of("status", "UP");
    }

    @GetMapping("/api/publico/loja")
    public LojaDto publica() {
        return LojaDto.de(repo.findById(1L).orElseThrow());
    }

    @GetMapping("/api/loja")
    public LojaDto ver() {
        return LojaDto.de(repo.findById(1L).orElseThrow());
    }

    @PutMapping("/api/loja")
    public LojaDto salvar(@Valid @RequestBody LojaDto d) {
        Loja l = repo.findById(1L).orElseThrow();
        l.setNome(d.nome());
        l.setWhatsapp(d.whatsapp());
        l.setCidade(d.cidade());
        l.setEndereco(d.endereco());
        l.setHorarioTexto(d.horarioTexto());
        l.setInstagram(d.instagram());
        l.setDiasAvisoGarantia(d.diasAvisoGarantia());
        if (d.condicoesOs() != null) l.setCondicoesOs(d.condicoesOs().trim());
        return LojaDto.de(repo.save(l));
    }
}
