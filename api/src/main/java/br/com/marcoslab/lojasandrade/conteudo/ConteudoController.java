package br.com.marcoslab.lojasandrade.conteudo;

import br.com.marcoslab.lojasandrade.conteudo.Midia.Finalidade;
import br.com.marcoslab.lojasandrade.erro.Erros;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/** Base técnica e mídias da loja. Escrita só do DONO (ver SegurancaConfig). */
@RestController
public class ConteudoController {

    public interface ArtigoRepository extends JpaRepository<ArtigoTecnico, Long> {
        @Query("select a from ArtigoTecnico a where lower(a.titulo) like lower(concat('%', :q, '%')) "
                + "or lower(a.defeito) like lower(concat('%', :q, '%')) or lower(a.texto) like lower(concat('%', :q, '%')) "
                + "or lower(a.tipoAparelho) like lower(concat('%', :q, '%')) order by a.titulo")
        List<ArtigoTecnico> buscar(@Param("q") String q);
    }

    public interface MidiaRepository extends JpaRepository<Midia, Long> {
        List<Midia> findByFinalidadeOrderById(String finalidade);
    }

    public record ArtigoDto(Long id, @NotBlank String tipoAparelho, @NotBlank String defeito, @NotBlank String titulo,
                            @NotBlank @Size(max = 4000) String texto) {
        static ArtigoDto de(ArtigoTecnico a) {
            return new ArtigoDto(a.getId(), a.getTipoAparelho(), a.getDefeito(), a.getTitulo(), a.getTexto());
        }
    }

    public record MidiaDto(Long id, Long unidadeId, @NotNull Finalidade finalidade,
                           @NotBlank @Pattern(regexp = "^https?://.+", message = "A URL deve começar com http:// ou https://.") String url, String legenda) {
        static MidiaDto de(Midia m) {
            return new MidiaDto(m.getId(), m.getUnidadeId(), m.getFinalidade(), m.getUrl(), m.getLegenda());
        }
    }

    private final ArtigoRepository artigos;
    private final MidiaRepository midias;

    public ConteudoController(ArtigoRepository artigos, MidiaRepository midias) {
        this.artigos = artigos;
        this.midias = midias;
    }

    private ArtigoTecnico aplicar(ArtigoTecnico a, ArtigoDto d) {
        a.setTipoAparelho(d.tipoAparelho().trim());
        a.setDefeito(d.defeito().trim());
        a.setTitulo(d.titulo().trim());
        a.setTexto(d.texto().trim());
        return artigos.save(a);
    }

    @GetMapping("/api/artigos")
    public List<ArtigoDto> buscar(@RequestParam(defaultValue = "") String q) {
        return artigos.buscar(q.trim()).stream().map(ArtigoDto::de).toList();
    }

    @PostMapping("/api/artigos")
    @ResponseStatus(HttpStatus.CREATED)
    public ArtigoDto criarArtigo(@Valid @RequestBody ArtigoDto d) {
        return ArtigoDto.de(aplicar(new ArtigoTecnico(), d));
    }

    @PutMapping("/api/artigos/{id}")
    public ArtigoDto editarArtigo(@PathVariable Long id, @Valid @RequestBody ArtigoDto d) {
        var a = artigos.findById(id).orElseThrow(() -> new Erros.NaoEncontrado("Artigo não encontrado."));
        return ArtigoDto.de(aplicar(a, d));
    }

    /** Sem {@code unidadeId} vêm todas as mídias da finalidade; com ele, as da unidade e as gerais. */
    @GetMapping("/api/midias")
    public List<MidiaDto> listarMidias(@RequestParam Finalidade finalidade, @RequestParam(required = false) Long unidadeId) {
        return midias.findByFinalidadeOrderById(finalidade.name()).stream()
                .filter(m -> unidadeId == null || m.getUnidadeId() == null || m.getUnidadeId().equals(unidadeId))
                .map(MidiaDto::de).toList();
    }

    @PostMapping("/api/midias")
    @ResponseStatus(HttpStatus.CREATED)
    public MidiaDto criarMidia(@Valid @RequestBody MidiaDto d) {
        Midia m = new Midia();
        m.setUnidadeId(d.unidadeId());
        m.setFinalidade(d.finalidade());
        m.setUrl(d.url().trim());
        m.setLegenda(d.legenda() == null || d.legenda().isBlank() ? null : d.legenda().trim());
        return MidiaDto.de(midias.save(m));
    }

    @DeleteMapping("/api/midias/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void removerMidia(@PathVariable Long id) {
        if (!midias.existsById(id)) throw new Erros.NaoEncontrado("Mídia não encontrada.");
        midias.deleteById(id);
    }
}
