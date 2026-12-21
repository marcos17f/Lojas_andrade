package br.com.marcoslab.lojasandrade.preco;

import br.com.marcoslab.lojasandrade.preco.PrecoController.PrecoRepository;
import org.springframework.stereotype.Service;

import java.util.Comparator;
import java.util.Optional;

/** Orçamento só sai da tabela: sem linha cadastrada, não há preço. A linha da unidade vence a linha geral. */
@Service
public class PrecoService {

    private final PrecoRepository precos;

    public PrecoService(PrecoRepository precos) {
        this.precos = precos;
    }

    public Optional<PrecoServico> consultar(String servico, String modelo, Long unidadeId) {
        return precos.findByServicoIgnoreCaseAndModeloIgnoreCase(servico.trim(), modelo.trim()).stream()
                .filter(p -> p.getUnidadeId() == null || p.getUnidadeId().equals(unidadeId))
                .max(Comparator.comparing(p -> p.getUnidadeId() != null));
    }
}
