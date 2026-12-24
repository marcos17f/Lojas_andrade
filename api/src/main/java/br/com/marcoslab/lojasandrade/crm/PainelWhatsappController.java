package br.com.marcoslab.lojasandrade.crm;

import br.com.marcoslab.lojasandrade.agente.SimuladorController;
import br.com.marcoslab.lojasandrade.crm.CrmRepos.ConversaRepository;
import br.com.marcoslab.lojasandrade.crm.CrmRepos.MensagemRepository;
import br.com.marcoslab.lojasandrade.erro.Erros;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.Duration;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** Painel do atendimento no WhatsApp (dashboard): mensagens recebidas e enviadas, conversas e 1ª resposta por período. */
@RestController
public class PainelWhatsappController {

    public record Dia(LocalDate dia, int conversas, int recebidas, int enviadas) {
    }

    /** {@code respondidas}: conversas em que o cliente escreveu e recebeu resposta no período. */
    public record PainelWhatsapp(LocalDate de, LocalDate ate, int conversas, int recebidas, int enviadas, int clientesQueEscreveram, int respondidas,
                                 Long primeiraRespostaMediaSeg, int aguardando, List<Dia> porDia) {
    }

    private final MensagemRepository mensagens;
    private final ConversaRepository conversas;

    public PainelWhatsappController(MensagemRepository mensagens, ConversaRepository conversas) {
        this.mensagens = mensagens;
        this.conversas = conversas;
    }

    @GetMapping("/api/painel/whatsapp")
    public PainelWhatsapp painel(@RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate de,
                                 @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate ate) {
        if (ate.isBefore(de) || de.plusDays(400).isBefore(ate)) throw new Erros.Validacao(Map.of("ate", "Período inválido (até 400 dias)."));
        // conversas do simulador (DDD 00) não são clientes: ficam fora dos números
        Set<Long> simuladas = new HashSet<>();
        conversas.findAll().forEach(c -> {
            if (SimuladorController.ehSimulado(c.getWhatsapp())) simuladas.add(c.getId());
        });
        List<Mensagem> doPeriodo = mensagens.findByCriadaEmAfter(de.atStartOfDay()).stream()
                .filter(m -> m.getCriadaEm().isBefore(ate.plusDays(1).atStartOfDay()) && !simuladas.contains(m.getConversaId())
                        && m.getDirecao() != Mensagem.Direcao.SISTEMA && m.getStatus() == Mensagem.Status.ENVIADA)
                .sorted(java.util.Comparator.comparing(Mensagem::getCriadaEm)).toList();

        Map<LocalDate, Set<Long>> conversasDoDia = new HashMap<>();
        Map<LocalDate, int[]> contagem = new HashMap<>();
        Set<Long> todas = new HashSet<>(), escreveram = new HashSet<>(), respondidas = new HashSet<>();
        Map<Long, java.time.LocalDateTime> esperando = new HashMap<>();
        List<Long> esperas = new ArrayList<>();
        int recebidas = 0, enviadas = 0;
        for (Mensagem m : doPeriodo) {
            LocalDate dia = m.getCriadaEm().toLocalDate();
            todas.add(m.getConversaId());
            conversasDoDia.computeIfAbsent(dia, d -> new HashSet<>()).add(m.getConversaId());
            int[] c = contagem.computeIfAbsent(dia, d -> new int[2]);
            if (m.getDirecao() == Mensagem.Direcao.ENTRADA) {
                recebidas++;
                c[0]++;
                escreveram.add(m.getConversaId());
                esperando.putIfAbsent(m.getConversaId(), m.getCriadaEm());
            } else {
                enviadas++;
                c[1]++;
                java.time.LocalDateTime desde = esperando.remove(m.getConversaId());
                if (desde != null) {
                    respondidas.add(m.getConversaId());
                    esperas.add(Duration.between(desde, m.getCriadaEm()).getSeconds());
                }
            }
        }
        List<Dia> porDia = new ArrayList<>();
        for (LocalDate d = de; !d.isAfter(ate); d = d.plusDays(1)) {
            int[] c = contagem.getOrDefault(d, new int[2]);
            porDia.add(new Dia(d, conversasDoDia.getOrDefault(d, Set.of()).size(), c[0], c[1]));
        }
        Long media = esperas.isEmpty() ? null : Math.round(esperas.stream().mapToLong(Long::longValue).average().orElse(0));
        return new PainelWhatsapp(de, ate, todas.size(), recebidas, enviadas, escreveram.size(), respondidas.size(), media, esperando.size(), porDia);
    }
}
