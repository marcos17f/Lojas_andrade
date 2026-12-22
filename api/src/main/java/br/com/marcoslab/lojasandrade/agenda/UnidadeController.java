package br.com.marcoslab.lojasandrade.agenda;

import br.com.marcoslab.lojasandrade.erro.Erros;
import jakarta.persistence.LockModeType;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/** Unidades da loja, os horários em que atendem e os dias bloqueados. Escrita só do DONO (ver SegurancaConfig). */
@RestController
public class UnidadeController {

    public interface UnidadeRepository extends JpaRepository<Unidade, Long> {
        /** Trava a unidade até o fim da transação: quem agenda recontando vagas não corre com outro agendamento. */
        @Lock(LockModeType.PESSIMISTIC_WRITE)
        @Query("select u from Unidade u where u.id = :id")
        Optional<Unidade> travar(@Param("id") Long id);
    }

    public interface RegraVagaRepository extends JpaRepository<RegraVaga, Long> {
        List<RegraVaga> findByUnidadeIdOrderByDiaSemanaAscInicioAsc(Long unidadeId);
    }

    public interface BloqueioRepository extends JpaRepository<BloqueioData, Long> {
        List<BloqueioData> findByUnidadeIdOrderByData(Long unidadeId);
    }

    public record UnidadeDto(Long id, @NotBlank String nome, @NotBlank String endereco, String referencia,
                             String estacionamento, String mapaUrl, boolean ativa) {
        static UnidadeDto de(Unidade u) {
            return new UnidadeDto(u.getId(), u.getNome(), u.getEndereco(), u.getReferencia(), u.getEstacionamento(),
                    u.getMapaUrl(), u.isAtiva());
        }
    }

    public record RegraDto(Long id, @Min(1) @Max(7) int diaSemana, @NotNull LocalTime inicio, @NotNull LocalTime fim,
                           @Min(1) int duracaoMin, @Min(1) int vagas) {
        static RegraDto de(RegraVaga r) {
            return new RegraDto(r.getId(), r.getDiaSemana(), r.getInicio(), r.getFim(), r.getDuracaoMin(), r.getVagas());
        }
    }

    public record BloqueioDto(Long id, @NotNull LocalDate data, String motivo) {
        static BloqueioDto de(BloqueioData b) {
            return new BloqueioDto(b.getId(), b.getData(), b.getMotivo());
        }
    }

    private final UnidadeRepository unidades;
    private final RegraVagaRepository regras;
    private final BloqueioRepository bloqueios;

    public UnidadeController(UnidadeRepository unidades, RegraVagaRepository regras, BloqueioRepository bloqueios) {
        this.unidades = unidades;
        this.regras = regras;
        this.bloqueios = bloqueios;
    }

    private Unidade buscar(Long id) {
        return unidades.findById(id).orElseThrow(() -> new Erros.NaoEncontrado("Unidade não encontrada."));
    }

    private static String limpo(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }

    private Unidade aplicar(Unidade u, UnidadeDto d) {
        String mapa = limpo(d.mapaUrl());
        if (mapa != null && !mapa.startsWith("http://") && !mapa.startsWith("https://")) {
            throw new Erros.Validacao(Map.of("mapaUrl", "O link do mapa deve começar com http:// ou https://."));
        }
        u.setNome(d.nome().trim());
        u.setEndereco(d.endereco().trim());
        u.setReferencia(limpo(d.referencia()));
        u.setEstacionamento(limpo(d.estacionamento()));
        u.setMapaUrl(mapa);
        u.setAtiva(d.ativa());
        return unidades.save(u);
    }

    @GetMapping("/api/unidades")
    public List<UnidadeDto> listar() {
        return unidades.findAll().stream().map(UnidadeDto::de).toList();
    }

    @PostMapping("/api/unidades")
    @ResponseStatus(HttpStatus.CREATED)
    public UnidadeDto criar(@Valid @RequestBody UnidadeDto d) {
        return UnidadeDto.de(aplicar(new Unidade(), d));
    }

    @PutMapping("/api/unidades/{id}")
    public UnidadeDto editar(@PathVariable Long id, @Valid @RequestBody UnidadeDto d) {
        return UnidadeDto.de(aplicar(buscar(id), d));
    }

    @GetMapping("/api/unidades/{id}/regras")
    public List<RegraDto> listarRegras(@PathVariable Long id) {
        buscar(id);
        return regras.findByUnidadeIdOrderByDiaSemanaAscInicioAsc(id).stream().map(RegraDto::de).toList();
    }

    @PostMapping("/api/unidades/{id}/regras")
    @ResponseStatus(HttpStatus.CREATED)
    public RegraDto criarRegra(@PathVariable Long id, @Valid @RequestBody RegraDto d) {
        buscar(id);
        if (!d.fim().isAfter(d.inicio())) throw new Erros.Validacao(Map.of("fim", "O fim precisa ser depois do início."));
        RegraVaga r = new RegraVaga();
        r.setUnidadeId(id);
        r.setDiaSemana(d.diaSemana());
        r.setInicio(d.inicio());
        r.setFim(d.fim());
        r.setDuracaoMin(d.duracaoMin());
        r.setVagas(d.vagas());
        return RegraDto.de(regras.save(r));
    }

    @DeleteMapping("/api/unidades/{id}/regras/{regraId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void removerRegra(@PathVariable Long id, @PathVariable Long regraId) {
        RegraVaga r = regras.findById(regraId).filter(x -> x.getUnidadeId().equals(id))
                .orElseThrow(() -> new Erros.NaoEncontrado("Regra não encontrada."));
        regras.delete(r);
    }

    @GetMapping("/api/unidades/{id}/bloqueios")
    public List<BloqueioDto> listarBloqueios(@PathVariable Long id) {
        buscar(id);
        return bloqueios.findByUnidadeIdOrderByData(id).stream().map(BloqueioDto::de).toList();
    }

    @PostMapping("/api/unidades/{id}/bloqueios")
    @ResponseStatus(HttpStatus.CREATED)
    public BloqueioDto bloquear(@PathVariable Long id, @Valid @RequestBody BloqueioDto d) {
        buscar(id);
        BloqueioData b = new BloqueioData();
        b.setUnidadeId(id);
        b.setData(d.data());
        b.setMotivo(limpo(d.motivo()));
        return BloqueioDto.de(bloqueios.save(b));
    }

    @DeleteMapping("/api/unidades/{id}/bloqueios/{bloqueioId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void desbloquear(@PathVariable Long id, @PathVariable Long bloqueioId) {
        BloqueioData b = bloqueios.findById(bloqueioId).filter(x -> x.getUnidadeId().equals(id))
                .orElseThrow(() -> new Erros.NaoEncontrado("Bloqueio não encontrado."));
        bloqueios.delete(b);
    }
}
