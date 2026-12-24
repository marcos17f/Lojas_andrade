package br.com.marcoslab.lojasandrade.followup;

import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public final class FollowupRepos {

    private FollowupRepos() {
    }

    public interface JobRepository extends JpaRepository<FollowupJob, Long> {
        /** Tarefas pendentes cujo horário já chegou, as mais antigas primeiro. */
        List<FollowupJob> findByStatusAndExecutarEmLessThanEqualOrderByExecutarEm(String status, LocalDateTime ate);

        List<FollowupJob> findByConversaIdAndStatus(Long conversaId, String status);

        List<FollowupJob> findByAgendamentoIdAndStatus(Long agendamentoId, String status);

        List<FollowupJob> findByConversaIdOrderByIdDesc(Long conversaId);

        List<FollowupJob> findByOrdemIdAndStatus(Long ordemId, String status);

        List<FollowupJob> findByCampanhaId(Long campanhaId);

        List<FollowupJob> findTop300ByExecutarEmAfterOrderByExecutarEmDesc(LocalDateTime desde);

        List<FollowupJob> findByClienteIdAndTipoAndStatus(Long clienteId, String tipo, String status);
    }

    public interface ModeloRepository extends JpaRepository<ModeloWhatsapp, Long> {
        Optional<ModeloWhatsapp> findByChave(String chave);
    }
}
