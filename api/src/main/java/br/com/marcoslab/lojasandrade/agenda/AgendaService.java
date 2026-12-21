package br.com.marcoslab.lojasandrade.agenda;

import br.com.marcoslab.lojasandrade.agenda.AgendamentoController.AgendamentoRepository;
import br.com.marcoslab.lojasandrade.agenda.UnidadeController.BloqueioRepository;
import br.com.marcoslab.lojasandrade.agenda.UnidadeController.RegraVagaRepository;
import org.springframework.stereotype.Service;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

/** Calcula as vagas livres: funcionamento da unidade menos bloqueios, horários passados e agendamentos ativos. */
@Service
public class AgendaService {

    /** Quantos dias à frente procurar vaga. */
    static final int HORIZONTE_DIAS = 30;

    private final RegraVagaRepository regras;
    private final BloqueioRepository bloqueios;
    private final AgendamentoRepository agendamentos;
    private final Clock clock;

    public AgendaService(RegraVagaRepository regras, BloqueioRepository bloqueios, AgendamentoRepository agendamentos, Clock clock) {
        this.regras = regras;
        this.bloqueios = bloqueios;
        this.agendamentos = agendamentos;
        this.clock = clock;
    }

    /** Os próximos {@code quantidade} horários livres da unidade, do mais próximo para o mais distante. */
    public List<LocalDateTime> proximasVagas(Long unidadeId, int quantidade) {
        LocalDateTime agora = LocalDateTime.now(clock);
        Set<LocalDate> bloqueados = bloqueados(unidadeId);
        List<RegraVaga> todas = regras.findByUnidadeIdOrderByDiaSemanaAscInicioAsc(unidadeId);
        List<LocalDateTime> achadas = new ArrayList<>();
        for (int i = 0; i < HORIZONTE_DIAS && achadas.size() < quantidade; i++) {
            LocalDate dia = agora.toLocalDate().plusDays(i);
            if (!bloqueados.contains(dia)) achadas.addAll(vagasDoDia(unidadeId, dia, todas, agora));
        }
        return achadas.size() > quantidade ? achadas.subList(0, quantidade) : achadas;
    }

    /** Vale só se o horário é exatamente uma das vagas livres (na grade, dentro do funcionamento, sem lotar). */
    public boolean temVaga(Long unidadeId, LocalDateTime inicio) {
        if (bloqueados(unidadeId).contains(inicio.toLocalDate())) return false;
        var todas = regras.findByUnidadeIdOrderByDiaSemanaAscInicioAsc(unidadeId);
        return vagasDoDia(unidadeId, inicio.toLocalDate(), todas, LocalDateTime.now(clock)).contains(inicio);
    }

    private Set<LocalDate> bloqueados(Long unidadeId) {
        return bloqueios.findByUnidadeIdOrderByData(unidadeId).stream().map(BloqueioData::getData).collect(Collectors.toSet());
    }

    private List<LocalDateTime> vagasDoDia(Long unidadeId, LocalDate dia, List<RegraVaga> todas, LocalDateTime agora) {
        var existentes = agendamentos.ativosNoDia(unidadeId, dia.atStartOfDay(), dia.plusDays(1).atStartOfDay());
        List<LocalDateTime> livres = new ArrayList<>();
        for (RegraVaga r : todas) {
            if (r.getDiaSemana() != dia.getDayOfWeek().getValue()) continue;
            // em minutos do dia: LocalTime.plusMinutes dá a volta na meia-noite e o laço nunca acabaria
            int fim = r.getFim().toSecondOfDay() / 60;
            for (int m = r.getInicio().toSecondOfDay() / 60; m + r.getDuracaoMin() <= fim; m += r.getDuracaoMin()) {
                LocalDateTime h = dia.atTime(LocalTime.of(m / 60, m % 60));
                long usadas = existentes.stream().filter(a -> a.getInicio().equals(h)).count();
                if (h.isAfter(agora) && usadas < r.getVagas()) livres.add(h);
            }
        }
        livres.sort(null);
        return livres;
    }
}
