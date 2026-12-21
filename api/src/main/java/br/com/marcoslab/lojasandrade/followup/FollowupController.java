package br.com.marcoslab.lojasandrade.followup;

import br.com.marcoslab.lojasandrade.erro.Erros;
import br.com.marcoslab.lojasandrade.followup.FollowupRepos.JobRepository;
import br.com.marcoslab.lojasandrade.followup.FollowupRepos.ModeloRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Size;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDateTime;
import java.util.List;

/** Modelos de mensagem da Meta e o que está agendado. Só o dono (ver SegurancaConfig: /api/agente/**). */
@RestController
public class FollowupController {

    public record ModeloDto(String chave, String descricao, String corpo, String botoes, String nomeMeta, boolean aprovado) {
        static ModeloDto de(ModeloWhatsapp m) {
            return new ModeloDto(m.getChave(), m.getDescricao(), m.getCorpo(), m.getBotoes(), m.getNomeMeta(), m.aprovado());
        }
    }

    public record NomeMeta(@Size(max = 100) String nomeMeta) {
    }

    public record JobDto(Long id, String tipo, LocalDateTime executarEm, String status, String detalhe, LocalDateTime executadoEm) {
        static JobDto de(FollowupJob j) {
            return new JobDto(j.getId(), j.getTipo().name(), j.getExecutarEm(), j.getStatus().name(), j.getDetalhe(), j.getExecutadoEm());
        }
    }

    private final ModeloRepository modelos;
    private final JobRepository jobs;

    public FollowupController(ModeloRepository modelos, JobRepository jobs) {
        this.modelos = modelos;
        this.jobs = jobs;
    }

    @GetMapping("/api/agente/modelos")
    public List<ModeloDto> listar() {
        return modelos.findAll().stream().map(ModeloDto::de).toList();
    }

    /** Grave aqui o nome exato do modelo depois de aprovado na Meta; em branco desfaz a aprovação. */
    @PutMapping("/api/agente/modelos/{chave}")
    public ModeloDto aprovar(@PathVariable String chave, @Valid @RequestBody NomeMeta d) {
        ModeloWhatsapp m = modelos.findByChave(chave).orElseThrow(() -> new Erros.NaoEncontrado("Modelo não encontrado."));
        m.setNomeMeta(d.nomeMeta() == null || d.nomeMeta().isBlank() ? null : d.nomeMeta().trim());
        return ModeloDto.de(modelos.save(m));
    }

    @GetMapping("/api/agente/followups")
    public List<JobDto> agendados(@RequestParam Long conversaId) {
        return jobs.findByConversaIdOrderByIdDesc(conversaId).stream().map(JobDto::de).toList();
    }
}
