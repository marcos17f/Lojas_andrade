package br.com.marcoslab.lojasandrade.garantia;

import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface GarantiaRepository extends JpaRepository<Garantia, Long> {
    boolean existsByCodigo(String codigo);

    Optional<Garantia> findByCodigo(String codigo);

    List<Garantia> findByOrigemAndOrigemId(Garantia.Origem origem, Long origemId);

    List<Garantia> findByClienteIdOrderByFimDesc(Long clienteId);

    /** Garantias que ainda não venceram e vencem até {@code limite}. */
    List<Garantia> findByFimGreaterThanEqualAndFimLessThanEqualOrderByFim(LocalDate de, LocalDate limite);
}
