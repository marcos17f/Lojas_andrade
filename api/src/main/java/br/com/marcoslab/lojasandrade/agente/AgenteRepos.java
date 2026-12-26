package br.com.marcoslab.lojasandrade.agente;

import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public final class AgenteRepos {

    private AgenteRepos() {
    }

    public interface ConfigRepository extends JpaRepository<ConfigAgente, Long> {
    }

    public interface RunRepository extends JpaRepository<AgenteRun, Long> {
        /** A última execução que terminou bem: dela vem a última mensagem do cliente já tratada. */
        Optional<AgenteRun> findFirstByConversaIdAndMensagemIdIsNotNullOrderByIdDesc(Long conversaId);

        List<AgenteRun> findTop50ByConversaIdOrderByIdDesc(Long conversaId);

        List<AgenteRun> findByCriadoEmAfter(LocalDateTime desde);

        /** Rodadas da agente numa conversa desde um horário (freio contra loop com outro robô). */
        long countByConversaIdAndCriadoEmAfter(Long conversaId, LocalDateTime desde);
    }
}
