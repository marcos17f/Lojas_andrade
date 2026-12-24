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

    /** Um envio automático da fila, com o contato (para a Central). */
    public record EnvioDto(Long id, String tipo, LocalDateTime executarEm, String status, String detalhe, LocalDateTime executadoEm,
                           Long conversaId, String contato, String whatsapp, Long ordemId, Long campanhaId) {
    }

    private final ModeloRepository modelos;
    private final JobRepository jobs;
    private final br.com.marcoslab.lojasandrade.crm.CrmRepos.ConversaRepository conversas;
    private final java.time.Clock clock;

    public FollowupController(ModeloRepository modelos, JobRepository jobs,
                              br.com.marcoslab.lojasandrade.crm.CrmRepos.ConversaRepository conversas, java.time.Clock clock) {
        this.modelos = modelos;
        this.jobs = jobs;
        this.conversas = conversas;
        this.clock = clock;
    }

    /** Central: todos os envios automáticos (pendentes e dos últimos {@code dias}), do mais novo ao mais antigo, até 300. */
    @GetMapping("/api/agente/fila")
    public List<EnvioDto> fila(@RequestParam(defaultValue = "7") int dias) {
        List<FollowupJob> js = jobs.findTop300ByExecutarEmAfterOrderByExecutarEmDesc(LocalDateTime.now(clock).minusDays(Math.max(1, Math.min(dias, 90))));
        var porId = new java.util.HashMap<Long, br.com.marcoslab.lojasandrade.crm.Conversa>();
        conversas.findAllById(js.stream().map(FollowupJob::getConversaId).distinct().toList()).forEach(c -> porId.put(c.getId(), c));
        return js.stream().map(j -> {
            var c = porId.get(j.getConversaId());
            return new EnvioDto(j.getId(), j.getTipo().name(), j.getExecutarEm(), j.getStatus().name(), j.getDetalhe(), j.getExecutadoEm(),
                    j.getConversaId(), c == null ? null : c.getNome(), c == null ? null : c.getWhatsapp(), j.getOrdemId(), j.getCampanhaId());
        }).toList();
    }

    @org.springframework.web.bind.annotation.PostMapping("/api/agente/fila/{id}/cancelar")
    public JobDto cancelar(@PathVariable Long id) {
        FollowupJob j = jobs.findById(id).orElseThrow(() -> new Erros.NaoEncontrado("Envio não encontrado."));
        if (j.getStatus() != FollowupJob.Status.PENDENTE) throw new Erros.Conflito("Esse envio já saiu ou foi encerrado.");
        j.setStatus(FollowupJob.Status.CANCELADO);
        j.setDetalhe("cancelado pela loja na Central");
        j.setExecutadoEm(LocalDateTime.now(clock));
        return JobDto.de(jobs.save(j));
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
