package br.com.marcoslab.lojasandrade.ordem;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

/** Repositórios do ciclo da OS (spec 006). */
public final class OrdemRepos {

    private OrdemRepos() {
    }

    public interface OpcaoRepository extends JpaRepository<OpcaoOrcamento, Long> {
        List<OpcaoOrcamento> findByOrdemIdOrderByPosicaoAscIdAsc(Long ordemId);
    }

    public interface ItemOpcaoRepository extends JpaRepository<ItemOpcao, Long> {
        List<ItemOpcao> findByOpcaoIdIn(Collection<Long> opcaoIds);

        @Modifying
        @Query("delete from ItemOpcao i where i.opcaoId in :ids")
        void apagarDasOpcoes(@Param("ids") Collection<Long> ids);
    }

    public interface FotoRepository extends JpaRepository<FotoOrdem, Long> {
        /** Sem o conteúdo da imagem: só para listar. */
        @Query("select new br.com.marcoslab.lojasandrade.ordem.OrdemRepos$FotoResumo(f.id, f.tipo, f.criadaEm) from FotoOrdem f where f.ordemId = :ordemId order by f.id")
        List<FotoResumo> resumo(@Param("ordemId") Long ordemId);

        long countByOrdemIdAndTipo(Long ordemId, String tipo);

        Optional<FotoOrdem> findByIdAndOrdemId(Long id, Long ordemId);
    }

    public record FotoResumo(Long id, String tipo, LocalDateTime criadaEm) {
    }

    public interface EventoRepository extends JpaRepository<EventoOrdem, Long> {
        List<EventoOrdem> findByOrdemIdOrderByCriadoEmAscIdAsc(Long ordemId);

        /** Eventos de um período [de, ate): os indicadores do mês não leem a linha do tempo inteira. */
        List<EventoOrdem> findByCriadoEmGreaterThanEqualAndCriadoEmLessThan(java.time.LocalDateTime de, java.time.LocalDateTime ate);
    }

    public interface OrdemPublicaRepository extends JpaRepository<OrdemServico, Long> {
        Optional<OrdemServico> findByCodigoPublico(String codigo);

        Optional<OrdemServico> findByCodigoRecibo(String codigo);

        @Lock(LockModeType.PESSIMISTIC_WRITE)
        @Query("select o from OrdemServico o where o.id = :id")
        Optional<OrdemServico> travar(@Param("id") Long id);

        /** Grava a decisão só se a OS ainda espera por ela: a segunda decisão não muda nada. */
        @Modifying(clearAutomatically = true, flushAutomatically = true)
        @Query("update OrdemServico o set o.status = :para, o.opcaoAprovadaId = :opcao, o.decididaEm = :em, o.situacaoDesde = :em "
                + "where o.id = :id and o.status = 'AGUARDANDO_APROVACAO'")
        int decidir(@Param("id") Long id, @Param("para") String para, @Param("opcao") Long opcao, @Param("em") LocalDateTime em);
    }
}
