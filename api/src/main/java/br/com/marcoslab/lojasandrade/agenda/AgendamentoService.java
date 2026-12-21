package br.com.marcoslab.lojasandrade.agenda;

import br.com.marcoslab.lojasandrade.agenda.Agendamento.Estado;
import br.com.marcoslab.lojasandrade.agenda.AgendamentoController.AgendamentoRepository;
import br.com.marcoslab.lojasandrade.agenda.UnidadeController.UnidadeRepository;
import br.com.marcoslab.lojasandrade.cliente.Aparelho;
import br.com.marcoslab.lojasandrade.cliente.Cliente;
import br.com.marcoslab.lojasandrade.cliente.ClienteController;
import br.com.marcoslab.lojasandrade.cliente.ClienteController.AparelhoRepository;
import br.com.marcoslab.lojasandrade.cliente.ClienteController.ClienteRepository;
import br.com.marcoslab.lojasandrade.erro.Erros;
import br.com.marcoslab.lojasandrade.ordem.OrdemController.OrdemRepository;
import br.com.marcoslab.lojasandrade.ordem.OrdemServico;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.Map;
import java.util.stream.Collectors;

/** Reserva a vaga, reaproveita o cliente e abre o rascunho da OS. Usado pelo painel e pela agente. */
@Service
public class AgendamentoService {

    public record Agendado(Agendamento agendamento, String numeroOs) {
    }

    private static final DateTimeFormatter HORA = DateTimeFormatter.ofPattern("dd/MM 'às' HH:mm");

    private final AgendamentoRepository agendamentos;
    private final UnidadeRepository unidades;
    private final ClienteRepository clientes;
    private final AparelhoRepository aparelhos;
    private final OrdemRepository ordens;
    private final AgendaService agenda;

    public AgendamentoService(AgendamentoRepository agendamentos, UnidadeRepository unidades, ClienteRepository clientes,
                              AparelhoRepository aparelhos, OrdemRepository ordens, AgendaService agenda) {
        this.agendamentos = agendamentos;
        this.unidades = unidades;
        this.clientes = clientes;
        this.aparelhos = aparelhos;
        this.ordens = ordens;
        this.agenda = agenda;
    }

    /** Trava a unidade e confere a vaga; sem vaga, recusa já dizendo quais as próximas. */
    private void reservar(Long unidadeId, LocalDateTime inicio) {
        var unidade = unidades.travar(unidadeId).orElseThrow(() -> new Erros.NaoEncontrado("Unidade não encontrada."));
        if (!unidade.isAtiva()) throw new Erros.Conflito("Essa unidade não está atendendo.");
        if (!agenda.temVaga(unidadeId, inicio)) {
            String proximas = agenda.proximasVagas(unidadeId, 2).stream().map(HORA::format).collect(Collectors.joining(" ou "));
            throw new Erros.Conflito("Esse horário não está livre." + (proximas.isEmpty() ? "" : " Próximas vagas: " + proximas + "."));
        }
    }

    @Transactional
    public Agendado agendar(Long unidadeId, String nome, String whatsapp, String marca, String modelo, String defeito, LocalDateTime inicio) {
        String digitos = ClienteController.normalizarTelefone(whatsapp);
        if (digitos == null) throw new Erros.Validacao(Map.of("whatsapp", "Informe o telefone com DDD."));
        reservar(unidadeId, inicio);

        Cliente cliente = clientes.findFirstByWhatsappIn(ClienteController.variantesDoTelefone(digitos)).orElseGet(() -> {
            Cliente novo = new Cliente();
            novo.setNome(nome.trim());
            novo.setWhatsapp(digitos);
            return clientes.save(novo);
        });
        String modeloLimpo = modelo.trim();
        Aparelho aparelho = aparelhos.findByClienteId(cliente.getId()).stream()
                .filter(a -> a.getModelo().equalsIgnoreCase(modeloLimpo)).findFirst()
                .orElseGet(() -> aparelhos.save(new Aparelho(cliente.getId(), marca == null || marca.isBlank() ? "Não informada" : marca.trim(), modeloLimpo, null)));

        OrdemServico os = new OrdemServico();
        os.setClienteId(cliente.getId());
        os.setAparelhoId(aparelho.getId());
        os.setDefeito(defeito.trim());
        os.setRascunho(true);
        os.setOrigem("AGENDAMENTO");
        os = ordens.save(os);

        Agendamento a = new Agendamento();
        a.setUnidadeId(unidadeId);
        a.setClienteId(cliente.getId());
        a.setAparelhoId(aparelho.getId());
        a.setOrdemId(os.getId());
        a.setDefeito(defeito.trim());
        a.setInicio(inicio);
        return new Agendado(agendamentos.save(a), os.getNumero());
    }

    @Transactional
    public Agendamento cancelar(Long id) {
        Agendamento a = buscar(id);
        a.setEstado(Estado.CANCELADO);
        return agendamentos.save(a);
    }

    @Transactional
    public Agendamento remarcar(Long id, LocalDateTime inicio) {
        Agendamento a = buscar(id);
        reservar(a.getUnidadeId(), inicio);
        a.setInicio(inicio);
        return agendamentos.save(a);
    }

    private Agendamento buscar(Long id) {
        Agendamento a = agendamentos.findById(id).orElseThrow(() -> new Erros.NaoEncontrado("Agendamento não encontrado."));
        if (a.getEstado() != Estado.AGENDADO) throw new Erros.Conflito("Esse agendamento não está mais ativo.");
        return a;
    }
}
