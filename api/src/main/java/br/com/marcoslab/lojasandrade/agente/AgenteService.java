package br.com.marcoslab.lojasandrade.agente;

import br.com.marcoslab.lojasandrade.agente.AgenteRepos.ConfigRepository;
import br.com.marcoslab.lojasandrade.agente.AgenteRepos.RunRepository;
import br.com.marcoslab.lojasandrade.agente.ConfigAgente.Modo;
import br.com.marcoslab.lojasandrade.agente.Llm.Extracao;
import br.com.marcoslab.lojasandrade.agente.Llm.PedidoExtracao;
import br.com.marcoslab.lojasandrade.agente.Llm.PedidoRedacao;
import br.com.marcoslab.lojasandrade.agente.Llm.ResultadoExtracao;
import br.com.marcoslab.lojasandrade.agente.Llm.ResultadoRedacao;
import br.com.marcoslab.lojasandrade.agente.Llm.Turno;
import br.com.marcoslab.lojasandrade.agente.Llm.Uso;
import br.com.marcoslab.lojasandrade.agente.Roteiro.Acao;
import br.com.marcoslab.lojasandrade.agente.Roteiro.Decisao;
import br.com.marcoslab.lojasandrade.agente.Roteiro.Estado;
import br.com.marcoslab.lojasandrade.agente.Roteiro.Saida;
import br.com.marcoslab.lojasandrade.crm.Card;
import br.com.marcoslab.lojasandrade.crm.CampoCard;
import br.com.marcoslab.lojasandrade.crm.Coluna;
import br.com.marcoslab.lojasandrade.crm.Conversa;
import br.com.marcoslab.lojasandrade.crm.CrmRepos.CampoRepository;
import br.com.marcoslab.lojasandrade.crm.CrmRepos.CardRepository;
import br.com.marcoslab.lojasandrade.crm.CrmRepos.ColunaRepository;
import br.com.marcoslab.lojasandrade.crm.CrmRepos.ConversaRepository;
import br.com.marcoslab.lojasandrade.crm.CrmRepos.MensagemRepository;
import br.com.marcoslab.lojasandrade.crm.CrmRepos.TagRepository;
import br.com.marcoslab.lojasandrade.crm.CrmService;
import br.com.marcoslab.lojasandrade.crm.Mensagem;
import br.com.marcoslab.lojasandrade.crm.Mensagem.Autor;
import br.com.marcoslab.lojasandrade.crm.Mensagem.Direcao;
import br.com.marcoslab.lojasandrade.crm.Mensagem.Status;
import br.com.marcoslab.lojasandrade.crm.Mensagem.Tipo;
import br.com.marcoslab.lojasandrade.crm.MensagemRecebida;
import br.com.marcoslab.lojasandrade.followup.FollowupService;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.annotation.PreDestroy;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.ScheduledFuture;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;
import java.util.concurrent.locks.ReentrantLock;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Orquestra o atendimento: espera o cliente terminar de escrever (debounce), roda uma execução por vez por conversa,
 * entende a mensagem, deixa o {@link Roteiro} decidir, aplica os efeitos no CRM e responde (ou deixa o rascunho, no modo sombra).
 * Cada execução fica registrada para o replay.
 */
@Service
public class AgenteService {

    private static final Logger log = LoggerFactory.getLogger(AgenteService.class);
    private static final List<String> TAGS_TEMPERATURA = List.of("Lead Quente", "Lead Morno", "Lead Frio");

    private final ConfigRepository config;
    private final RunRepository runs;
    private final ConversaRepository conversas;
    private final MensagemRepository mensagens;
    private final CardRepository cards;
    private final ColunaRepository colunas;
    private final TagRepository tags;
    private final CampoRepository campos;
    private final CrmService crm;
    private final Llm llm;
    private final FerramentasLoja ferramentas;
    private final ProcessadorDeMidia midia;
    private final FollowupService followups;
    private final ObjectMapper json;
    private final long debounceMs;
    private final long atrasoBalaoMs;

    private final ScheduledExecutorService exec = Executors.newScheduledThreadPool(4, r -> {
        Thread t = new Thread(r, "agente");
        t.setDaemon(true);
        return t;
    });
    private final Map<Long, ScheduledFuture<?>> agendados = new ConcurrentHashMap<>();
    // uma trava POR conversa: com travas compartilhadas, a conversa que cai na trava ocupada por outra fica em "pendentes" e nunca roda
    private final Map<Long, ReentrantLock> travas = new ConcurrentHashMap<>();
    private final Set<Long> pendentes = ConcurrentHashMap.newKeySet();
    private final AtomicInteger emAndamento = new AtomicInteger();
    private final java.time.Clock clock;
    private final boolean folgaDomingo;

    /** Dia de folga da IA (a loja fecha): a mensagem fica para a equipe e a IA não responde. Feriados entram aqui depois. */
    static boolean deFolga(java.time.LocalDate dia) {
        return dia.getDayOfWeek() == java.time.DayOfWeek.SUNDAY;
    }

    public AgenteService(ConfigRepository config, RunRepository runs, ConversaRepository conversas, MensagemRepository mensagens, CardRepository cards,
                         ColunaRepository colunas, TagRepository tags, CampoRepository campos, CrmService crm, Llm llm, FerramentasLoja ferramentas,
                         ProcessadorDeMidia midia, FollowupService followups, ObjectMapper json, @Value("${app.agente.debounce-ms:5000}") long debounceMs,
                         @Value("${app.agente.atraso-balao-ms:900}") long atrasoBalaoMs, java.time.Clock clock,
                         @Value("${app.agente.folga-domingo:true}") boolean folgaDomingo) {
        this.clock = clock;
        this.folgaDomingo = folgaDomingo;
        this.config = config;
        this.runs = runs;
        this.conversas = conversas;
        this.mensagens = mensagens;
        this.cards = cards;
        this.colunas = colunas;
        this.tags = tags;
        this.campos = campos;
        this.crm = crm;
        this.llm = llm;
        this.ferramentas = ferramentas;
        this.midia = midia;
        this.followups = followups;
        this.json = json;
        this.debounceMs = debounceMs;
        this.atrasoBalaoMs = atrasoBalaoMs;
    }

    @PreDestroy
    void parar() {
        exec.shutdownNow();
    }

    // ---------- debounce e trava ----------

    /** Depois de gravada a mensagem, espera o cliente parar de escrever e só então roda. Mensagens seguidas viram uma execução. */
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void aoReceber(MensagemRecebida e) {
        agendar(e.conversaId());
    }

    void agendar(Long conversaId) {
        AtomicReference<ScheduledFuture<?>> ref = new AtomicReference<>();
        ScheduledFuture<?> novo = exec.schedule(() -> {
            // conta como em andamento ANTES de sair da lista de agendados: sem isso há uma janela em que aguardarOcioso vê tudo vazio
            emAndamento.incrementAndGet();
            try {
                agendados.remove(conversaId, ref.get());
                processar(conversaId);
            } finally {
                emAndamento.decrementAndGet();
            }
        }, debounceMs, TimeUnit.MILLISECONDS);
        ref.set(novo);
        ScheduledFuture<?> antigo = agendados.put(conversaId, novo);
        if (antigo != null) antigo.cancel(false);
    }

    /** Uma execução por vez por conversa: se já há uma rodando, esta fica pendente e roda logo depois. */
    public void processar(Long conversaId) {
        // pegar e soltar a trava dentro do compute do mapa: assim dá para tirar a trava do mapa quando ninguém a usa
        // (senão ele cresce uma trava por conversa para sempre) sem duas execuções da mesma conversa ao mesmo tempo
        ReentrantLock[] minha = {null};
        travas.compute(conversaId, (k, t) -> {
            ReentrantLock l = t != null ? t : new ReentrantLock();
            if (l.tryLock()) minha[0] = l;
            return l;
        });
        ReentrantLock trava = minha[0];
        if (trava == null) {
            pendentes.add(conversaId);
            return;
        }
        emAndamento.incrementAndGet();
        try {
            do {
                pendentes.remove(conversaId);
                try {
                    processarUma(conversaId);
                } catch (RuntimeException e) {
                    log.warn("Falha inesperada na agente ({})", e.getClass().getSimpleName());
                }
            } while (pendentes.contains(conversaId));
        } finally {
            emAndamento.decrementAndGet();
            travas.compute(conversaId, (k, t) -> {
                trava.unlock();
                return t == trava && !trava.isLocked() ? null : t;
            });
        }
    }

    /** Só para testes: quantas conversas têm trava guardada agora. */
    int travasGuardadas() {
        return travas.size();
    }

    /** Só para testes: espera acabar tudo que está agendado ou rodando. */
    public boolean aguardarOcioso(Duration limite) {
        long fim = System.nanoTime() + limite.toNanos();
        while (System.nanoTime() < fim) {
            if (agendados.isEmpty() && emAndamento.get() == 0 && pendentes.isEmpty()) return true;
            try {
                Thread.sleep(20);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                return false;
            }
        }
        return false;
    }

    // ---------- a execução ----------

    private boolean automatico(ConfigAgente cfg) {
        return switch (cfg.getModo()) {
            case AUTOMATICO -> true;
            case PILOTO -> !cfg.isPilotoForaDoHorario() || !ferramentas.abertoAgora();
            case SOMBRA -> false;
        };
    }

    private Estado lerEstado(Conversa c) {
        if (c.getEstadoIa() == null || c.getEstadoIa().isBlank()) return new Estado();
        try {
            return json.readValue(c.getEstadoIa(), Estado.class);
        } catch (JsonProcessingException e) {
            return new Estado();
        }
    }

    private void gravarEstado(Long conversaId, Estado e) {
        Conversa fresca = conversas.findById(conversaId).orElseThrow();
        try {
            fresca.setEstadoIa(json.writeValueAsString(e));
        } catch (JsonProcessingException ex) {
            throw new IllegalStateException(ex);
        }
        conversas.save(fresca);
    }

    /** As últimas 8 mensagens deste atendimento (de {@code desde} até {@code ate}, inclusive), do cliente e da agente: a IA precisa ver o que a agente perguntou. */
    private List<Turno> historico(Long conversaId, long desde, long ate) {
        List<Mensagem> todas = mensagens.findByConversaIdOrderByCriadaEmAscIdAsc(conversaId).stream()
                .filter(m -> m.getId() >= desde && m.getId() <= ate && m.getTipo() != Tipo.EVENTO && m.getStatus() == Status.ENVIADA && m.getTexto() != null).toList();
        return todas.subList(Math.max(0, todas.size() - 8), todas.size()).stream().map(m -> new Turno(m.getAutor() == Autor.CLIENTE, m.getTexto())).toList();
    }

    /**
     * Freio contra loop: a IA rodou {@link #FREIO_RODADAS} vezes em {@link #FREIO_JANELA} na mesma conversa (ex.: robô de outra
     * empresa respondendo a IA; o do Mercado Pago chegou a ~28 rodadas em 10 min). Conta rodadas, não balões: o cliente que manda
     * várias mensagens seguidas vira uma rodada só (debounce). Ela para nesta conversa e a equipe assume; volta quando alguém da
     * equipe responder ou depois de 24 h.
     */
    boolean freada(Long conversaId, Estado estado, List<Mensagem> todas) {
        LocalDateTime agora = LocalDateTime.now(clock);
        if (estado.freioEm != null) {
            LocalDateTime em = LocalDateTime.parse(estado.freioEm);
            boolean equipeRespondeu = todas.stream().anyMatch(m -> m.getAutor() == Autor.EQUIPE && m.getCriadaEm().isAfter(em));
            if (!equipeRespondeu && em.isAfter(agora.minusHours(24))) return true;
            estado.freioEm = null; // gravado junto com o resto do estado no fim da execução
            return false;
        }
        long recentes = runs.countByConversaIdAndCriadoEmAfter(conversaId, agora.minus(FREIO_JANELA));
        if (recentes < FREIO_RODADAS) return false;
        estado.freioEm = agora.toString();
        gravarEstado(conversaId, estado);
        log.warn("Freio da agente: {} rodadas em {} min numa conversa; a IA parou nela", recentes, FREIO_JANELA.toMinutes());
        crm.aguardarEquipe(conversaId, "A IA parou de responder nesta conversa: foram " + recentes + " rodadas de resposta em " + FREIO_JANELA.toMinutes()
                + " minutos (pode ser outro robô). Ela volta quando alguém da equipe responder aqui.");
        return true;
    }

    static final int FREIO_RODADAS = 15;
    static final Duration FREIO_JANELA = Duration.ofMinutes(10);

    private void processarUma(Long conversaId) {
        ConfigAgente cfg = config.findById(1L).orElseGet(ConfigAgente::new);
        if (!cfg.isAtiva()) return;
        // domingo: não responde nem marca as mensagens como vistas; se o cliente escrever de novo na segunda, a IA vê tudo junto
        if (folgaDomingo && deFolga(java.time.LocalDate.now(clock))) return;
        Conversa c = conversas.findById(conversaId).orElse(null);
        // a IA nunca fica pausada: a equipe responde junto quando precisar
        if (c == null) return;

        Optional<AgenteRun> anterior = runs.findFirstByConversaIdAndMensagemIdIsNotNullOrderByIdDesc(conversaId);
        long ultimo = anterior.map(AgenteRun::getMensagemId).orElse(0L);
        List<Mensagem> todas = mensagens.findByConversaIdOrderByCriadaEmAscIdAsc(conversaId);
        List<Mensagem> novas = todas.stream()
                .filter(m -> m.getId() > ultimo && m.getDirecao() == Direcao.ENTRADA && m.getStatus() == Status.ENVIADA).toList();
        if (novas.isEmpty()) return;

        Estado estado = lerEstado(c);
        if (freada(conversaId, estado, todas)) return;

        long inicio = System.nanoTime();
        AgenteRun run = new AgenteRun();
        run.setConversaId(conversaId);
        run.setModo(cfg.getModo().name());
        // cliente que volta depois de horas começa um atendimento novo ("Bom dia" no dia seguinte não continua o de ontem)
        if (anterior.isPresent() && Roteiro.deveRecomecar(anterior.get().getCriadoEm(), ferramentas.agora())) estado = Roteiro.recomecar(estado);
        // atendimento novo (primeiro contato, depois de 12 h ou zerado): o histórico começa nesta mensagem
        if (!estado.saudou) estado.inicioId = novas.get(0).getId();
        // nome do perfil do WhatsApp: a agente já cumprimenta pelo nome e não precisa perguntar
        if (estado.nome == null && !estado.saudou) {
            estado.nome = Roteiro.primeiroNome(c.getNome());
            estado.apresentou = estado.nome != null;
        }
        run.setPassoAntes(estado.passo.name());
        Uso[] uso = {Uso.ZERO};
        Decisao decisao = null;
        List<String> enviados = new ArrayList<>();
        try {
            List<String> textos = new ArrayList<>();
            for (Mensagem m : novas) midia.textoDe(m).ifPresent(textos::add);
            String entrada = String.join("\n", textos);
            run.setEntrada(entrada);

            Extracao x = Extracao.vazia();
            if (textos.isEmpty()) {
                boolean audio = novas.stream().anyMatch(m -> m.getTipo() == Mensagem.Tipo.AUDIO);
                decisao = new Decisao(List.of(Saida.texto(audio ? "Ainda não consigo ouvir áudio por aqui 😅 Pode me escrever o que você precisa?"
                        : "Recebi! Pode me contar por escrito o que você precisa? 😊", true)), List.of(), null, false);
            } else {
                List<String> lojas = ferramentas.unidades().stream().map(u -> u.nome() + " — " + u.endereco()).toList();
                ResultadoExtracao rx = llm.extrair(new PedidoExtracao(entrada, Roteiro.passoParaIa(estado), lojas, estado.horarios, historico(conversaId, estado.inicioId, novas.get(0).getId() - 1)));
                x = rx.extracao();
                uso[0] = uso[0].mais(rx.uso());
                decisao = Roteiro.decidir(estado, x, c.getWhatsapp(), new Roteiro.Config(cfg.getNomeAgente(), cfg.isAvisaAssistenteVirtual(), cfg.isOrcamentoDireto()), ferramentas);
            }
            run.setExtraido(json.writeValueAsString(x));
            run.setAcoes(json.writeValueAsString(decisao.acoes()));

            List<Saida> finais = reescrever(cfg, decisao.saidas(), historico(conversaId, estado.inicioId, novas.get(novas.size() - 1).getId()), uso);
            aplicarAcoes(c, decisao.acoes(), cfg.getNomeAgente());
            enviar(conversaId, finais, automatico(cfg), enviados);

            estado.erros = 0;
            gravarEstado(conversaId, estado);
            if (decisao.handoff() != null) {
                crm.passarParaEquipe(conversas.findById(conversaId).orElseThrow(), decisao.handoff());
                run.setHandoff(true);
            } else if (decisao.aguardandoHumano()) {
                crm.aguardarEquipe(conversaId, "A agente concluiu o atendimento: aguardando a equipe");
            }
            run.setMensagemId(novas.get(novas.size() - 1).getId());
            boolean esperaResposta = decisao.handoff() == null && !decisao.aguardandoHumano() && estado.passo != Roteiro.Passo.HUMANO && estado.passo != Roteiro.Passo.FIM_NAO
                    && !decisao.saidas().isEmpty();
            if (esperaResposta) followups.reengajar(conversaId);
            else followups.cancelarReengajamento(conversaId);
        } catch (Exception e) {
            run.setErro(e.getClass().getSimpleName() + ": " + e.getMessage());
            // grava o estado como ficou: o roteiro pode já ter agendado e aberto a OS; voltar ao passo anterior faria a agente agendar de novo
            estado.erros++;
            gravarEstado(conversaId, estado);
            // o cliente não fica sem resposta: na primeira falha recebe um texto fixo (nada gerado) e a equipe assume a resposta
            if (estado.erros == 1) {
                if (enviados.isEmpty()) {
                    try {
                        enviar(conversaId, List.of(Saida.texto(MENSAGEM_DE_FALHA, false)), automatico(cfg), enviados);
                    } catch (RuntimeException falhouEnvio) {
                        log.warn("Não foi possível avisar o cliente da falha da agente ({})", falhouEnvio.getClass().getSimpleName());
                    }
                }
                crm.passarParaEquipe(conversas.findById(conversaId).orElseThrow(), "a IA não conseguiu responder (falha técnica): a equipe precisa responder");
                run.setHandoff(true);
            }
        }
        run.setPassoDepois(estado.passo.name());
        try {
            run.setBaloes(json.writeValueAsString(enviados));
        } catch (JsonProcessingException ignora) {
            run.setBaloes(null);
        }
        run.setTokensIn(uso[0].entrada());
        run.setTokensOut(uso[0].saida());
        run.setCustoUsd(uso[0].custoUsd());
        run.setLatenciaMs((System.nanoTime() - inicio) / 1_000_000);
        runs.save(run);
    }

    // ---------- redação, envio e efeitos ----------

    /** O modelo só muda o tom dos balões marcados; se mudar algum número, endereço ou a quantidade de balões, vale o texto padrão. */
    private List<Saida> reescrever(ConfigAgente cfg, List<Saida> saidas, List<Turno> hist, Uso[] uso) {
        List<Integer> alvos = new ArrayList<>();
        for (int i = 0; i < saidas.size(); i++) if (!saidas.get(i).ehImagem() && saidas.get(i).reescrever()) alvos.add(i);
        if (alvos.isEmpty()) return saidas;
        List<String> base = alvos.stream().map(i -> saidas.get(i).texto()).toList();
        try {
            ResultadoRedacao r = llm.redigir(new PedidoRedacao(cfg.getNomeAgente(), base, List.of(), hist));
            uso[0] = uso[0].mais(r.uso());
            if (!conferem(base, r.baloes())) return saidas;
            List<Saida> novas = new ArrayList<>(saidas);
            for (int k = 0; k < alvos.size(); k++) novas.set(alvos.get(k), Saida.texto(r.baloes().get(k), false));
            return novas;
        } catch (RuntimeException e) {
            return saidas; // falha na redação não derruba o atendimento: segue com o texto padrão
        }
    }

    /** Texto fixo quando a IA falha: não promete nada nem traz dado, só avisa que uma pessoa responde. */
    public static final String MENSAGEM_DE_FALHA = "Recebi sua mensagem! Já já alguém da nossa equipe te responde 😊";

    private static final Pattern NUMEROS = Pattern.compile("\\d+");

    /** Palavras que afirmam algo já concluído ("reserva feita", "já agendei"): a reescrita não pode acrescentar nenhuma que o texto-base não tenha. */
    private static final Pattern CONCLUIDO = Pattern.compile("\\b(feit[ao]s?|confirmad[ao]s?|agendad[ao]s?|reservad[ao]s?|garantid[ao]s?|marcad[ao]s?|reservei|agendei|confirmei|marquei|garanti)\\b", Pattern.CASE_INSENSITIVE);

    /** Mesmo número de balões, exatamente os mesmos números (horários, valores, endereços) e links, e nenhuma promessa de algo já feito que o texto-base não diga. */
    static boolean conferem(List<String> base, List<String> novo) {
        if (novo == null || novo.size() != base.size() || novo.stream().anyMatch(t -> t == null || t.isBlank())) return false;
        String antes = String.join(" ", base);
        String depois = String.join(" ", novo);
        return numeros(antes).equals(numeros(depois)) && contar(antes, "http") == contar(depois, "http")
                && concluidos(antes).containsAll(concluidos(depois));
    }

    private static Set<String> concluidos(String t) {
        Set<String> r = new HashSet<>();
        Matcher m = CONCLUIDO.matcher(t);
        while (m.find()) r.add(m.group().toLowerCase());
        return r;
    }

    private static Set<String> numeros(String t) {
        Set<String> r = new HashSet<>();
        Matcher m = NUMEROS.matcher(t);
        while (m.find()) r.add(m.group());
        return r;
    }

    private static int contar(String t, String trecho) {
        int n = 0;
        for (int i = t.indexOf(trecho); i >= 0; i = t.indexOf(trecho, i + 1)) n++;
        return n;
    }

    private void enviar(Long conversaId, List<Saida> saidas, boolean automatico, List<String> registro) {
        boolean primeiro = true;
        for (Saida s : saidas) {
            Conversa c = conversas.findById(conversaId).orElseThrow();
            if (!primeiro && automatico && atrasoBalaoMs > 0) {
                try {
                    Thread.sleep(atrasoBalaoMs);
                } catch (InterruptedException e) {
                    Thread.currentThread().interrupt();
                    return;
                }
            }
            primeiro = false;
            if (s.ehImagem()) {
                if (automatico) crm.enviarImagem(c, Autor.IA, s.imagemUrl(), s.legenda());
                else crm.criarRascunho(c, Tipo.IMAGEM, s.legenda(), s.imagemUrl());
                registro.add("[imagem] " + s.imagemUrl());
            } else {
                if (automatico) crm.enviarTexto(c, Autor.IA, s.texto());
                else crm.criarRascunho(c, Tipo.TEXTO, s.texto(), null);
                registro.add(s.texto());
            }
        }
    }

    private void aplicarAcoes(Conversa c, List<Acao> acoes, String quem) {
        Optional<Card> achado = cards.findByConversaId(c.getId());
        if (achado.isEmpty()) return;
        Card card = achado.get();
        for (Acao a : acoes) {
            switch (a.tipo()) {
                case "MOVER_SE_NOVO" -> {
                    List<Coluna> todas = colunas.findByFunilIdOrderByPosicao(crm.funilPadrao().getId());
                    if (!todas.isEmpty() && todas.get(0).getId().equals(card.getColunaId())) crm.etapa(a.a()).ifPresent(col -> crm.mover(card, col, quem));
                }
                case "MOVER" -> crm.etapa(a.a()).ifPresent(col -> crm.mover(card, col, quem));
                case "AGENDOU", "REMARCOU" -> followups.agendarLembretes(Long.valueOf(a.a()));
                case "CANCELOU" -> followups.cancelarDoAgendamento(Long.valueOf(a.a()));
                case "TAG" -> tags.findByNome(a.a()).ifPresent(t -> crm.aplicarTag(card, t));
                case "TEMPERATURA" -> TAGS_TEMPERATURA.forEach(nome -> tags.findByNome(nome).ifPresent(t -> {
                    if (nome.equals(a.a())) crm.aplicarTag(card, t);
                    else crm.removerTag(card, t);
                }));
                case "CAMPO" -> {
                    CampoCard campo = campos.findByCardIdAndChave(card.getId(), a.a()).orElseGet(() -> new CampoCard(card.getId(), a.a(), null));
                    campo.setValor(a.b());
                    campos.save(campo);
                }
                case "RESUMO" -> cards.findByConversaId(c.getId()).ifPresent(fresco -> {
                    fresco.setResumo(a.a());
                    cards.save(fresco);
                });
                default -> { }
            }
        }
    }
}
