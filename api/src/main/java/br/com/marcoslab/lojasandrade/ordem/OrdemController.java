package br.com.marcoslab.lojasandrade.ordem;

import br.com.marcoslab.lojasandrade.agenda.Agendamento;
import br.com.marcoslab.lojasandrade.agenda.AgendamentoController.AgendamentoRepository;
import br.com.marcoslab.lojasandrade.cliente.ClienteController.AparelhoRepository;
import br.com.marcoslab.lojasandrade.cliente.ClienteController.ClienteRepository;
import br.com.marcoslab.lojasandrade.erro.Erros;
import br.com.marcoslab.lojasandrade.garantia.Categoria;
import br.com.marcoslab.lojasandrade.garantia.CategoriaController.CategoriaRepository;
import br.com.marcoslab.lojasandrade.financeiro.FinanceiroController.FinanceiroService;
import br.com.marcoslab.lojasandrade.garantia.Garantia;
import br.com.marcoslab.lojasandrade.garantia.GarantiaService;
import br.com.marcoslab.lojasandrade.ordem.OrdemServico.Status;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@RestController
public class OrdemController {

    public interface OrdemRepository extends JpaRepository<OrdemServico, Long> {
    }

    public interface ItemOrdemRepository extends JpaRepository<ItemOrdem, Long> {
        List<ItemOrdem> findByOrdemId(Long ordemId);

        List<ItemOrdem> findByOrdemIdIn(Collection<Long> ordemIds);
    }

    public record NovaOrdem(@NotNull Long clienteId, @NotNull Long aparelhoId, @NotBlank String defeito) {
    }

    public record NovoStatus(@NotNull Status status) {
    }

    public record NovoItem(@NotBlank String descricao, @NotNull Long categoriaId, @NotNull @DecimalMin("0.00") BigDecimal valor,
                           @Min(0) Integer diasGarantia) {
    }

    public record OrdemDto(Long id, String numero, boolean rascunho, Long clienteId, Long aparelhoId, String defeito, Status status,
                           BigDecimal total, LocalDate entregueEm) {
    }

    private final OrdemRepository ordens;
    private final ItemOrdemRepository itens;
    private final ClienteRepository clientes;
    private final AparelhoRepository aparelhos;
    private final CategoriaRepository categorias;
    private final GarantiaService garantias;
    private final Clock clock;
    private final FinanceiroService financeiro;
    private final ApplicationEventPublisher eventos;
    private final AgendamentoRepository agendamentos;

    public OrdemController(OrdemRepository ordens, ItemOrdemRepository itens, ClienteRepository clientes,
                           AparelhoRepository aparelhos, CategoriaRepository categorias, GarantiaService garantias, Clock clock,
                           FinanceiroService financeiro, ApplicationEventPublisher eventos, AgendamentoRepository agendamentos) {
        this.financeiro = financeiro;
        this.eventos = eventos;
        this.agendamentos = agendamentos;
        this.ordens = ordens;
        this.itens = itens;
        this.clientes = clientes;
        this.aparelhos = aparelhos;
        this.categorias = categorias;
        this.garantias = garantias;
        this.clock = clock;
    }

    private OrdemDto dto(OrdemServico o, BigDecimal total) {
        return new OrdemDto(o.getId(), o.getNumero(), o.isRascunho(), o.getClienteId(), o.getAparelhoId(), o.getDefeito(), o.getStatus(),
                total, o.getEntregueEm());
    }

    private OrdemDto dto(OrdemServico o) {
        BigDecimal total = itens.findByOrdemId(o.getId()).stream().map(ItemOrdem::getValor).reduce(BigDecimal.ZERO, BigDecimal::add);
        return dto(o, total);
    }

    /** Quando a equipe começa a atuar numa OS nascida de agendamento, ela deixa de ser rascunho e o agendamento é concluído. */
    private void efetivarSeRascunho(OrdemServico o) {
        if (!o.isRascunho()) return;
        o.setRascunho(false);
        ordens.save(o);
        agendamentos.findByOrdemId(o.getId()).ifPresent(a -> {
            if (a.getEstado() == Agendamento.Estado.AGENDADO) {
                a.setEstado(Agendamento.Estado.CONCLUIDO);
                agendamentos.save(a);
            }
        });
    }

    private OrdemServico buscar(Long id) {
        return ordens.findById(id).orElseThrow(() -> new Erros.NaoEncontrado("Ordem de serviço não encontrada."));
    }

    @PostMapping("/api/ordens")
    @ResponseStatus(HttpStatus.CREATED)
    public OrdemDto abrir(@Valid @RequestBody NovaOrdem d) {
        if (!clientes.existsById(d.clienteId())) throw new Erros.NaoEncontrado("Cliente não encontrado.");
        var aparelho = aparelhos.findById(d.aparelhoId()).orElseThrow(() -> new Erros.NaoEncontrado("Aparelho não encontrado."));
        if (!aparelho.getClienteId().equals(d.clienteId())) throw new Erros.Conflito("Esse aparelho é de outro cliente.");
        OrdemServico o = new OrdemServico();
        o.setClienteId(d.clienteId());
        o.setAparelhoId(d.aparelhoId());
        o.setDefeito(d.defeito().trim());
        return dto(ordens.save(o));
    }

    @GetMapping("/api/ordens")
    public List<OrdemDto> listar() {
        List<OrdemServico> todas = ordens.findAll();
        if (todas.isEmpty()) return List.of();
        Map<Long, BigDecimal> totais = itens.findByOrdemIdIn(todas.stream().map(OrdemServico::getId).toList()).stream()
                .collect(Collectors.groupingBy(ItemOrdem::getOrdemId, Collectors.reducing(BigDecimal.ZERO, ItemOrdem::getValor, BigDecimal::add)));
        return todas.stream().map(o -> dto(o, totais.getOrDefault(o.getId(), BigDecimal.ZERO))).toList();
    }

    @PostMapping("/api/ordens/{id}/itens")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public OrdemDto adicionarItem(@PathVariable Long id, @Valid @RequestBody NovoItem d) {
        OrdemServico o = buscar(id);
        if (o.getStatus() == Status.ENTREGUE) throw new Erros.Conflito("A ordem já foi entregue e não pode mais mudar.");
        if (!categorias.existsById(d.categoriaId())) throw new Erros.NaoEncontrado("Categoria não encontrada.");
        efetivarSeRascunho(o);
        itens.save(new ItemOrdem(id, d.descricao().trim(), d.categoriaId(), d.valor(), d.diasGarantia()));
        return dto(o);
    }

    /** Cada status só avança para o seguinte; ao entregar, cada item com prazo ganha a sua garantia. */
    @PutMapping("/api/ordens/{id}/status")
    @Transactional
    public OrdemDto mudarStatus(@PathVariable Long id, @Valid @RequestBody NovoStatus d) {
        OrdemServico o = buscar(id);
        Status atual = o.getStatus();
        if (d.status().ordinal() != atual.ordinal() + 1) {
            throw new Erros.Conflito("A ordem está em " + atual + " e só pode ir para o próximo passo.");
        }
        efetivarSeRascunho(o);
        o.setStatus(d.status());
        if (d.status() == Status.ENTREGUE) {
            LocalDate hoje = LocalDate.now(clock);
            o.setEntregueEm(hoje);
            BigDecimal total = BigDecimal.ZERO;
            for (ItemOrdem i : itens.findByOrdemId(id)) {
                Categoria c = categorias.findById(i.getCategoriaId()).orElseThrow();
                garantias.gerar(Garantia.Origem.ORDEM, id, o.getClienteId(), i.getDescricao(), c, hoje, i.getDiasGarantia());
                total = total.add(i.getValor());
            }
            financeiro.registrarEntrada("Ordem de serviço #" + id, total, "ORDEM", id);
        }
        OrdemServico salva = ordens.save(o);
        OrdemDto resposta = dto(salva);
        eventos.publishEvent(new OrdemStatusMudou(id, o.getClienteId(), d.status().name(), resposta.total()));
        return resposta;
    }
}
