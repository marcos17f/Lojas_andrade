package br.com.marcoslab.lojasandrade.agente;

import br.com.marcoslab.lojasandrade.agenda.AgendaService;
import br.com.marcoslab.lojasandrade.agenda.AgendamentoService;
import br.com.marcoslab.lojasandrade.agenda.RegraVaga;
import br.com.marcoslab.lojasandrade.agenda.UnidadeController.RegraVagaRepository;
import br.com.marcoslab.lojasandrade.agenda.UnidadeController.UnidadeRepository;
import br.com.marcoslab.lojasandrade.agente.Roteiro.AgendadoInfo;
import br.com.marcoslab.lojasandrade.agente.Roteiro.GarantiaInfo;
import br.com.marcoslab.lojasandrade.cliente.ClienteController;
import br.com.marcoslab.lojasandrade.cliente.ClienteController.ClienteRepository;
import br.com.marcoslab.lojasandrade.garantia.GarantiaRepository;
import br.com.marcoslab.lojasandrade.agente.Roteiro.Ferramentas;
import br.com.marcoslab.lojasandrade.agente.Roteiro.MidiaInfo;
import br.com.marcoslab.lojasandrade.agente.Roteiro.OrcamentoInfo;
import br.com.marcoslab.lojasandrade.agente.Roteiro.ProdutoInfo;
import br.com.marcoslab.lojasandrade.agente.Roteiro.UnidadeInfo;
import br.com.marcoslab.lojasandrade.conteudo.ArtigoTecnico;
import br.com.marcoslab.lojasandrade.conteudo.ConteudoController.ArtigoRepository;
import br.com.marcoslab.lojasandrade.conteudo.ConteudoController.MidiaRepository;
import br.com.marcoslab.lojasandrade.conteudo.Midia;
import br.com.marcoslab.lojasandrade.conteudo.Midia.Finalidade;
import br.com.marcoslab.lojasandrade.preco.PrecoService;
import br.com.marcoslab.lojasandrade.produto.EstoqueService;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.LocalDateTime;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;

/** As ferramentas da agente, ligadas aos serviços reais da loja. Nada aqui inventa dado: tudo vem do cadastro. */
@Component
public class FerramentasLoja implements Ferramentas {

    private final UnidadeRepository unidades;
    private final RegraVagaRepository regras;
    private final AgendaService agenda;
    private final AgendamentoService agendamentos;
    private final PrecoService precos;
    private final ArtigoRepository artigos;
    private final MidiaRepository midias;
    private final EstoqueService estoque;
    private final ClienteRepository clientes;
    private final GarantiaRepository garantias;
    private final Clock clock;

    public FerramentasLoja(UnidadeRepository unidades, RegraVagaRepository regras, AgendaService agenda, AgendamentoService agendamentos,
                           PrecoService precos, ArtigoRepository artigos, MidiaRepository midias, EstoqueService estoque, ClienteRepository clientes,
                           GarantiaRepository garantias, Clock clock) {
        this.unidades = unidades;
        this.regras = regras;
        this.agenda = agenda;
        this.agendamentos = agendamentos;
        this.precos = precos;
        this.artigos = artigos;
        this.midias = midias;
        this.estoque = estoque;
        this.clientes = clientes;
        this.garantias = garantias;
        this.clock = clock;
    }

    @Override
    public List<UnidadeInfo> unidades() {
        return unidades.findAll().stream().filter(u -> u.isAtiva()).sorted(Comparator.comparing(u -> u.getId()))
                .map(u -> new UnidadeInfo(u.getId(), u.getNome(), u.getEndereco(), u.getReferencia(), u.getEstacionamento(), u.getMapaUrl())).toList();
    }

    @Override
    public List<LocalDateTime> vagas(Long unidadeId, int quantidade) {
        return agenda.proximasVagas(unidadeId, quantidade);
    }

    @Override
    public boolean temVaga(Long unidadeId, LocalDateTime inicio) {
        return agenda.temVaga(unidadeId, inicio);
    }

    @Override
    public AgendadoInfo agendar(Long unidadeId, String nome, String whatsapp, String marca, String modelo, String defeito, LocalDateTime inicio) {
        var r = agendamentos.agendar(unidadeId, nome, whatsapp, marca, modelo, defeito, inicio);
        return new AgendadoInfo(r.agendamento().getId(), r.numeroOs());
    }

    @Override
    public void cancelar(Long agendamentoId) {
        agendamentos.cancelar(agendamentoId);
    }

    @Override
    public void remarcar(Long agendamentoId, LocalDateTime novoInicio) {
        agendamentos.remarcar(agendamentoId, novoInicio);
    }

    /** As garantias do cliente com esse telefone, da mais recente para a mais antiga. */
    @Override
    public List<GarantiaInfo> garantias(String whatsapp) {
        String digitos = ClienteController.normalizarTelefone(whatsapp);
        if (digitos == null) return List.of();
        return clientes.findFirstByWhatsappIn(ClienteController.variantesDoTelefone(digitos))
                .map(c -> garantias.findByClienteIdOrderByFimDesc(c.getId()).stream().map(g -> new GarantiaInfo(g.getDescricao(), g.getFim())).toList())
                .orElse(List.of());
    }

    @Override
    public Optional<OrcamentoInfo> orcar(String servico, String modelo, Long unidadeId) {
        return precos.consultar(servico, modelo, unidadeId).map(p -> new OrcamentoInfo(p.getServico(), p.getValorMin(), p.getValorMax(), p.getObservacao()));
    }

    /** Primeira frase do artigo técnico que fala do defeito (busca pela frase e, se não achar, pela palavra mais longa). */
    @Override
    public Optional<String> conhecimento(String defeito) {
        if (defeito == null || defeito.isBlank()) return Optional.empty();
        List<ArtigoTecnico> achados = artigos.buscar(defeito.trim());
        if (achados.isEmpty()) {
            String palavra = java.util.Arrays.stream(defeito.split("\\W+")).filter(w -> w.length() >= 4).max(Comparator.comparingInt(String::length)).orElse(null);
            if (palavra != null) achados = artigos.buscar(palavra);
        }
        return achados.stream().findFirst().map(a -> {
            String texto = a.getTexto().strip();
            int ponto = texto.indexOf(". ");
            String frase = ponto > 0 ? texto.substring(0, ponto + 1) : texto;
            return frase.length() > 240 ? frase.substring(0, 240) : frase;
        });
    }

    private List<MidiaInfo> midias(Finalidade f, Long unidadeId) {
        return midias.findByFinalidadeOrderById(f.name()).stream().filter(m -> m.getUnidadeId() == null || m.getUnidadeId().equals(unidadeId))
                .map((Midia m) -> new MidiaInfo(m.getUrl(), m.getLegenda())).toList();
    }

    @Override
    public List<MidiaInfo> provaSocial(Long unidadeId) {
        return midias(Finalidade.PROVA_SOCIAL, unidadeId);
    }

    @Override
    public List<MidiaInfo> fachada(Long unidadeId) {
        return midias(Finalidade.FACHADA, unidadeId);
    }

    @Override
    public List<MidiaInfo> mapa(Long unidadeId) {
        return midias(Finalidade.MAPA, unidadeId);
    }

    /** Alguma unidade ativa atende agora, segundo as regras de horário cadastradas. */
    @Override
    public boolean abertoAgora() {
        LocalDateTime agora = agora();
        return unidades.findAll().stream().filter(u -> u.isAtiva()).anyMatch(u -> {
            for (RegraVaga r : regras.findByUnidadeIdOrderByDiaSemanaAscInicioAsc(u.getId())) {
                if (r.getDiaSemana() == agora.getDayOfWeek().getValue() && !agora.toLocalTime().isBefore(r.getInicio()) && agora.toLocalTime().isBefore(r.getFim())) return true;
            }
            return false;
        });
    }

    private static final String[] DIAS = {"segunda", "terça", "quarta", "quinta", "sexta", "sábado", "domingo"};

    /** Junta os dias seguidos com o mesmo horário: "segunda a sexta, das 8h às 18h; sábado, das 8h às 13h". Lojas com horários diferentes saem uma a uma. */
    @Override
    public String funcionamento() {
        java.util.Map<String, String> porLoja = new java.util.LinkedHashMap<>();
        for (var u : unidades.findAll()) {
            if (!u.isAtiva()) continue;
            String h = horarioDa(regras.findByUnidadeIdOrderByDiaSemanaAscInicioAsc(u.getId()));
            if (h != null) porLoja.put(u.getNome(), h);
        }
        if (porLoja.isEmpty()) return null;
        if (new java.util.HashSet<>(porLoja.values()).size() == 1) return porLoja.values().iterator().next();
        StringBuilder b = new StringBuilder();
        porLoja.forEach((loja, h) -> b.append(b.isEmpty() ? "" : " | ").append(loja).append(": ").append(h));
        return b.toString();
    }

    static String horarioDa(List<RegraVaga> rs) {
        // por dia, os intervalos em ordem; regras que se encostam viram um intervalo só (o almoço continua separado)
        String[] porDia = new String[8];
        for (int d = 1; d <= 7; d++) {
            final int dia = d;
            List<RegraVaga> doDia = rs.stream().filter(r -> r.getDiaSemana() == dia)
                    .sorted(java.util.Comparator.comparing(RegraVaga::getInicio)).toList();
            List<String> faixas = new java.util.ArrayList<>();
            java.time.LocalTime ini = null, fim = null;
            for (RegraVaga r : doDia) {
                if (fim != null && !r.getInicio().isAfter(fim)) {
                    if (r.getFim().isAfter(fim)) fim = r.getFim();
                    continue;
                }
                if (ini != null) faixas.add("das " + hora(ini) + " às " + hora(fim));
                ini = r.getInicio();
                fim = r.getFim();
            }
            if (ini != null) faixas.add("das " + hora(ini) + " às " + hora(fim));
            porDia[d] = faixas.isEmpty() ? null : String.join(" e ", faixas);
        }
        List<String> partes = new java.util.ArrayList<>();
        for (int d = 1; d <= 7; d++) {
            if (porDia[d] == null) continue;
            int ate = d;
            while (ate < 7 && porDia[d].equals(porDia[ate + 1])) ate++;
            String dias = ate == d ? DIAS[d - 1] : DIAS[d - 1] + " a " + DIAS[ate - 1];
            partes.add(dias + ", " + porDia[d]);
            d = ate;
        }
        return partes.isEmpty() ? null : String.join("; ", partes);
    }

    private static String hora(java.time.LocalTime t) {
        return t.getMinute() == 0 ? t.getHour() + "h" : t.getHour() + "h" + String.format("%02d", t.getMinute());
    }

    @Override
    public List<ProdutoInfo> produtos(String consulta) {
        return estoque.buscar(consulta).stream().map(p -> new ProdutoInfo(p.nome(), p.preco(), p.quantidade())).toList();
    }

    @Override
    public LocalDateTime agora() {
        return LocalDateTime.now(clock);
    }
}
