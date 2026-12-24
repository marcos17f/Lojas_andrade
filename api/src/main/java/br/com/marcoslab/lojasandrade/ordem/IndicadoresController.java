package br.com.marcoslab.lojasandrade.ordem;

import br.com.marcoslab.lojasandrade.ordem.OrdemController.ItemOrdemRepository;
import br.com.marcoslab.lojasandrade.ordem.OrdemController.OrdemRepository;
import br.com.marcoslab.lojasandrade.ordem.OrdemRepos.EventoRepository;
import br.com.marcoslab.lojasandrade.ordem.OrdemServico.Status;
import br.com.marcoslab.lojasandrade.venda.Venda;
import br.com.marcoslab.lojasandrade.venda.VendaController.VendaRepository;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** Dashboard da assistência: OS por situação, aprovação de orçamentos, faturamento do mês, esquecidos e tarefas. Só o dono. */
@RestController
public class IndicadoresController {

    public record Tarefa(Long ordemId, String numero, String texto, LocalDateTime desde) {
    }

    public record Indicadores(Map<Status, Long> porSituacao, long orcamentosEnviados, long aprovados, double taxaAprovacao,
                              BigDecimal faturamentoOs, BigDecimal faturamentoVendas, BigDecimal ticketMedio, long esquecidos, List<Tarefa> tarefas) {
    }

    private static final Set<Status> FINAIS = Set.of(Status.ENTREGUE, Status.RECUSADO);

    private final OrdemRepository ordens;
    private final ItemOrdemRepository itens;
    private final EventoRepository eventos;
    private final VendaRepository vendas;
    private final Clock clock;

    public IndicadoresController(OrdemRepository ordens, ItemOrdemRepository itens, EventoRepository eventos, VendaRepository vendas, Clock clock) {
        this.ordens = ordens;
        this.itens = itens;
        this.eventos = eventos;
        this.vendas = vendas;
        this.clock = clock;
    }

    static double taxa(long aprovados, long enviados) {
        return enviados == 0 ? 0 : Math.round(aprovados * 1000.0 / enviados) / 10.0;
    }

    @GetMapping("/api/painel/assistencia")
    public Indicadores assistencia(@RequestParam(required = false) String mes) {
        YearMonth m = mes == null ? YearMonth.now(clock) : YearMonth.parse(mes);
        LocalDateTime ini = m.atDay(1).atStartOfDay();
        LocalDateTime fim = m.plusMonths(1).atDay(1).atStartOfDay();
        LocalDateTime agora = LocalDateTime.now(clock);

        // shortcut: calcula em memória (uma loja, dezenas de OS por dia); trocar por consultas agregadas se passar de alguns milhares de OS
        List<OrdemServico> todas = ordens.findAll();
        Map<Status, Long> porSituacao = new EnumMap<>(Status.class);
        for (Status s : Status.values()) porSituacao.put(s, 0L);
        List<Tarefa> tarefas = new ArrayList<>();
        long esquecidos = 0;
        BigDecimal faturamentoOs = BigDecimal.ZERO;
        long entreguesNoMes = 0;
        for (OrdemServico o : todas) {
            porSituacao.merge(o.getStatus(), 1L, Long::sum);
            LocalDateTime desde = o.getSituacaoDesde();
            if (o.getStatus() == Status.PRONTO && desde != null && desde.isBefore(agora.minusDays(3))) esquecidos++;
            if (o.getStatus() == Status.AGUARDANDO_APROVACAO) tarefas.add(new Tarefa(o.getId(), o.getNumero(), "Aguardando aprovação do cliente", desde));
            else if (!FINAIS.contains(o.getStatus()) && desde != null && desde.isBefore(agora.minusDays(2))) {
                tarefas.add(new Tarefa(o.getId(), o.getNumero(), "Parada em \"" + OrdemCicloService.nomeDaSituacao(o.getStatus()) + "\" há mais de 2 dias", desde));
            }
            if (o.getStatus() == Status.ENTREGUE && o.getEntregueEm() != null && YearMonth.from(o.getEntregueEm()).equals(m)) {
                entreguesNoMes++;
                faturamentoOs = faturamentoOs.add(itens.findByOrdemId(o.getId()).stream().map(ItemOrdem::getValor).reduce(BigDecimal.ZERO, BigDecimal::add));
            }
        }
        // enviados e aprovados no mês, pela linha do tempo das OS
        long enviados = 0;
        long aprovados = 0;
        for (EventoOrdem e : eventos.findAll()) {
            if (e.getCriadoEm().isBefore(ini) || !e.getCriadoEm().isBefore(fim)) continue;
            if (e.getTipo() == EventoOrdem.Tipo.SITUACAO && e.getTexto().equals(OrdemCicloService.nomeDaSituacao(Status.AGUARDANDO_APROVACAO))) enviados++;
            if (e.getTipo() == EventoOrdem.Tipo.APROVACAO) aprovados++;
        }
        List<Venda> doMes = vendas.findAll().stream()
                .filter(v -> !"CANCELADA".equals(v.getSituacao()) && !v.getCriadaEm().isBefore(ini) && v.getCriadaEm().isBefore(fim)).toList();
        BigDecimal faturamentoVendas = doMes.stream().map(Venda::getTotal).reduce(BigDecimal.ZERO, BigDecimal::add);
        long atendimentos = entreguesNoMes + doMes.size();
        BigDecimal ticket = atendimentos == 0 ? BigDecimal.ZERO
                : faturamentoOs.add(faturamentoVendas).divide(BigDecimal.valueOf(atendimentos), 2, RoundingMode.HALF_UP);
        tarefas.sort((a, b) -> a.desde() == null ? 1 : b.desde() == null ? -1 : a.desde().compareTo(b.desde()));
        return new Indicadores(porSituacao, enviados, aprovados, taxa(aprovados, enviados), faturamentoOs, faturamentoVendas, ticket, esquecidos, tarefas);
    }
}
