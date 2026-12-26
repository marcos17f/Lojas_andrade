package br.com.marcoslab.lojasandrade.crm;

import br.com.marcoslab.lojasandrade.cliente.ClienteController;
import br.com.marcoslab.lojasandrade.cliente.ClienteController.ClienteRepository;
import br.com.marcoslab.lojasandrade.crm.CrmRepos.CardRepository;
import br.com.marcoslab.lojasandrade.crm.CrmRepos.CardTagRepository;
import br.com.marcoslab.lojasandrade.crm.CrmRepos.ColunaRepository;
import br.com.marcoslab.lojasandrade.crm.CrmRepos.ConversaRepository;
import br.com.marcoslab.lojasandrade.crm.CrmRepos.FunilRepository;
import br.com.marcoslab.lojasandrade.crm.CrmRepos.MensagemRepository;
import br.com.marcoslab.lojasandrade.crm.CrmRepos.TagRepository;
import br.com.marcoslab.lojasandrade.crm.Mensagem.Autor;
import br.com.marcoslab.lojasandrade.crm.Mensagem.Direcao;
import br.com.marcoslab.lojasandrade.crm.Mensagem.Status;
import br.com.marcoslab.lojasandrade.crm.Mensagem.Tipo;
import br.com.marcoslab.lojasandrade.erro.Erros;
import br.com.marcoslab.lojasandrade.whatsapp.EnviadorWhatsApp;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Clock;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

/** Regras do CRM: registrar mensagens sem duplicar, mover cards, aplicar tags e passar para atendimento humano. */
@Service
public class CrmService {

    /** Depois de 24 h da última mensagem do cliente, só template aprovado pela Meta. */
    static final Duration JANELA = Duration.ofHours(24);
    static final String TAG_IA_PAUSADA = "IA Pausada";

    /** Mensagem que chegou do cliente (o webhook da E4 monta isto). */
    public record Entrada(String whatsapp, String nome, String wamid, Tipo tipo, String texto, String midiaUrl,
                          String contextoWamid, String referral) {
    }

    /** {@code nova = false} quando o wamid já tinha sido registrado. */
    public record Registro(Conversa conversa, Mensagem mensagem, boolean nova) {
    }

    private static final org.slf4j.Logger log = org.slf4j.LoggerFactory.getLogger(CrmService.class);

    private final ConversaRepository conversas;
    private final MensagemRepository mensagens;
    private final FunilRepository funis;
    private final ColunaRepository colunas;
    private final CardRepository cards;
    private final TagRepository tags;
    private final CardTagRepository cardTags;
    private final ClienteRepository clientes;
    private final EnviadorWhatsApp enviador;
    private final ApplicationEventPublisher eventos;
    private final Clock clock;
    private final TransactionTemplate tx;

    public CrmService(ConversaRepository conversas, MensagemRepository mensagens, FunilRepository funis, ColunaRepository colunas,
                      CardRepository cards, TagRepository tags, CardTagRepository cardTags, ClienteRepository clientes, EnviadorWhatsApp enviador,
                      ApplicationEventPublisher eventos, Clock clock, TransactionTemplate tx) {
        this.conversas = conversas;
        this.mensagens = mensagens;
        this.funis = funis;
        this.colunas = colunas;
        this.cards = cards;
        this.tags = tags;
        this.cardTags = cardTags;
        this.clientes = clientes;
        this.enviador = enviador;
        this.eventos = eventos;
        this.clock = clock;
        this.tx = tx;
    }

    /** Avisa as telas abertas (tempo real) que o quadro mudou. */
    public void avisarQuadro() {
        eventos.publishEvent(new QuadroMudou());
    }

    @Transactional
    public void marcarLida(Long conversaId) {
        conversas.findById(conversaId).ifPresent(c -> {
            if (c.isNaoLida()) {
                c.setNaoLida(false);
                conversas.save(c);
                avisarQuadro();
            }
        });
    }

    /** Etapas que a automação (agente, follow-up e OS) procura pelo nome no funil padrão: renomear ou excluir faria o card parar de andar. */
    public static final Set<String> ETAPAS_DA_AUTOMACAO = Set.of("Em atendimento (IA)", "Orçamento enviado", "Agendado", "Não fechado", "Garantia", "Pós-venda",
            "Na loja / em análise", "Pronto para retirada", "Retirado / venda fechada");

    /** A etapa do funil padrão com esse nome. Se ela não existir mais, avisa no log em vez de deixar o card parado sem ninguém saber. */
    public Optional<Coluna> etapa(String nome) {
        Optional<Coluna> c = colunas.findByFunilIdOrderByPosicao(funilPadrao().getId()).stream().filter(x -> x.getNome().equals(nome)).findFirst();
        if (c.isEmpty()) log.warn("A etapa \"{}\" não existe no funil padrão: o card não foi movido", nome);
        return c;
    }

    public Funil funilPadrao() {
        return funis.findFirstByOrderByIdAsc().orElseThrow(() -> new Erros.NaoEncontrado("Funil não configurado."));
    }

    /** A conversa do número, criando conversa + card na primeira coluna do funil padrão (com evento) se for a primeira vez. */
    @Transactional
    public Conversa obterConversa(String whatsapp, String nome, String referral) {
        return obterConversa(whatsapp, nome, referral, null);
    }

    /** A conversa do número, podendo escolher a coluna inicial (inclusive de outro funil) quando o card é criado pela primeira vez. */
    @Transactional
    public Conversa obterConversa(String whatsapp, String nome, String referral, Coluna colunaInicial) {
        String digitos = ClienteController.validarTelefoneComDdd(whatsapp);
        var existente = conversas.findFirstByWhatsappIn(ClienteController.variantesDoTelefone(digitos));
        if (existente.isPresent()) {
            Conversa c = existente.get();
            if (c.getNome() == null && nome != null && !nome.isBlank()) c.setNome(nome.trim());
            if (cards.findByConversaId(c.getId()).isEmpty()) criarCard(c, colunaInicial);
            return c;
        }
        Conversa nova = new Conversa();
        nova.setWhatsapp(digitos);
        nova.setNome(nome == null || nome.isBlank() ? null : nome.trim());
        nova.setReferral(referral);
        clientes.findFirstByWhatsappIn(ClienteController.variantesDoTelefone(digitos)).ifPresent(cl -> nova.setClienteId(cl.getId()));
        Conversa c = conversas.save(nova);

        criarCard(c, colunaInicial);
        evento(c.getId(), "Lead criado");
        return c;
    }

    private void criarCard(Conversa c, Coluna colunaInicial) {
        Coluna destino = colunaInicial != null ? colunaInicial
                : colunas.findByFunilIdOrderByPosicao(funilPadrao().getId()).stream().findFirst().orElseGet(this::recriarPrimeiraEtapa);
        Card card = new Card();
        card.setConversaId(c.getId());
        card.setColunaId(destino.getId());
        cards.save(card);
        avisarQuadro();
    }

    /** Funil sem etapa nenhuma: recria "Novo lead" para a mensagem do cliente não se perder. */
    private Coluna recriarPrimeiraEtapa() {
        log.warn("O funil padrão estava sem etapas: recriada \"Novo lead\" para não perder a mensagem do cliente");
        Coluna c = new Coluna();
        c.setFunilId(funilPadrao().getId());
        c.setNome("Novo lead");
        c.setInfo("Primeiro contato, ainda sem atendimento");
        c.setPosicao(1);
        return colunas.save(c);
    }

    public boolean jaRegistrada(String wamid) {
        return wamid != null && mensagens.findByWamid(wamid).isPresent();
    }

    /** Guarda a mensagem do cliente uma só vez por wamid e renova a janela de 24 h. */
    @Transactional
    public Registro registrarEntrada(Entrada e) {
        if (e.wamid() != null) {
            var ja = mensagens.findByWamid(e.wamid());
            if (ja.isPresent()) return new Registro(conversas.findById(ja.get().getConversaId()).orElseThrow(), ja.get(), false);
        }
        Conversa c = obterConversa(e.whatsapp(), e.nome(), e.referral());
        Mensagem m = new Mensagem();
        m.setConversaId(c.getId());
        m.setWamid(e.wamid());
        m.setDirecao(Direcao.ENTRADA);
        m.setAutor(Autor.CLIENTE);
        m.setTipo(e.tipo() == null ? Tipo.TEXTO : e.tipo());
        m.setTexto(e.texto());
        m.setMidiaUrl(e.midiaUrl());
        m.setContextoWamid(e.contextoWamid());
        m.setCriadaEm(agora());
        m = mensagens.save(m);

        c.setUltimaMensagemEm(m.getCriadaEm());
        c.setNaoLida(true);
        c.setArquivada(false); // o cliente voltou a escrever: a conversa volta para a caixa
        c.setJanelaExpiraEm(m.getCriadaEm().plus(JANELA));
        conversas.save(c);
        tocar(c.getId());
        avisarQuadro();
        eventos.publishEvent(new MensagemRecebida(c.getId(), m.getId()));
        return new Registro(c, m, true);
    }

    public boolean janelaAberta(Conversa c) {
        if (!enviador.temJanela24h()) return true;
        return c.getJanelaExpiraEm() != null && c.getJanelaExpiraEm().isAfter(agora());
    }

    private void exigirJanela(Conversa c) {
        if (!janelaAberta(c)) {
            throw new Erros.Conflito("A janela de 24 h do WhatsApp está fechada: só modelos de mensagem aprovados podem ser enviados.");
        }
    }

    /** Números do simulador da agente (DDD 00) nunca saem pelo WhatsApp de verdade. */
    private static final br.com.marcoslab.lojasandrade.whatsapp.EnviadorSimulado SIMULADOR = new br.com.marcoslab.lojasandrade.whatsapp.EnviadorSimulado();

    private br.com.marcoslab.lojasandrade.whatsapp.EnviadorWhatsApp para(String whatsapp) {
        return br.com.marcoslab.lojasandrade.agente.SimuladorController.ehSimulado(whatsapp) ? SIMULADOR : enviador;
    }

    /** Texto para o cliente, pelo WhatsApp (só dentro da janela de 24 h). Autor IA ou EQUIPE. */
    public Mensagem enviarTexto(Conversa c, Autor autor, String texto) {
        exigirJanela(c);
        String wamid = para(c.getWhatsapp()).enviarTexto(c.getWhatsapp(), texto);
        return tx.execute(s -> gravarSaida(c, autor, Tipo.TEXTO, texto, null, wamid));
    }

    public Mensagem enviarImagem(Conversa c, Autor autor, String url, String legenda) {
        exigirJanela(c);
        String wamid = para(c.getWhatsapp()).enviarImagem(c.getWhatsapp(), url, legenda);
        return tx.execute(s -> gravarSaida(c, autor, Tipo.IMAGEM, legenda, url, wamid));
    }

    /** Modelo aprovado pela Meta: único tipo de mensagem que pode sair com a janela de 24 h fechada. */
    public Mensagem enviarModelo(Conversa c, String nomeMeta, java.util.List<String> parametros, String textoRenderizado) {
        String wamid = para(c.getWhatsapp()).enviarModelo(c.getWhatsapp(), nomeMeta, parametros, textoRenderizado);
        return tx.execute(s -> gravarSaida(c, Autor.IA, Tipo.TEXTO, textoRenderizado, null, wamid));
    }

    private Mensagem gravarSaida(Conversa c, Autor autor, Tipo tipo, String texto, String midiaUrl, String wamid) {
        Mensagem m = new Mensagem();
        m.setConversaId(c.getId());
        m.setWamid(wamid);
        m.setDirecao(Direcao.SAIDA);
        m.setAutor(autor);
        m.setTipo(tipo);
        m.setTexto(texto);
        m.setMidiaUrl(midiaUrl);
        m.setCriadaEm(agora());
        m = mensagens.save(m);
        Conversa fresca = conversas.findById(c.getId()).orElse(c);
        fresca.setUltimaMensagemEm(m.getCriadaEm());
        conversas.save(fresca);
        tocar(c.getId());
        return m;
    }

    /** O roteiro terminou: a conversa fica marcada como aguardando uma pessoa (a IA não pausa). */
    @Transactional
    public void aguardarEquipe(Long conversaId, String texto) {
        Conversa fresca = conversas.findById(conversaId).orElseThrow();
        fresca.setAguardandoHumano(true);
        conversas.save(fresca);
        evento(conversaId, texto);
    }

    /** Resposta da equipe: sai pelo WhatsApp (fora da transação), só então descarta rascunhos, grava e pausa a IA. */
    public Mensagem registrarSaidaEquipe(Conversa c, String texto, String quem) {
        exigirJanela(c);
        String wamid = para(c.getWhatsapp()).enviarTexto(c.getWhatsapp(), texto);
        return tx.execute(s -> {
            descartarRascunhos(c.getId());
            Mensagem m = gravarSaida(c, Autor.EQUIPE, Tipo.TEXTO, texto, null, wamid);
            return m;
        });
    }

    /** Resposta da agente no modo sombra: fica guardada, sem sair, até alguém aprovar. */
    @Transactional
    public Mensagem criarRascunho(Conversa c, Tipo tipo, String texto, String midiaUrl) {
        Mensagem m = new Mensagem();
        m.setConversaId(c.getId());
        m.setDirecao(Direcao.SAIDA);
        m.setAutor(Autor.IA);
        m.setTipo(tipo);
        m.setTexto(texto);
        m.setMidiaUrl(midiaUrl);
        m.setStatus(Status.RASCUNHO);
        m.setCriadaEm(agora());
        return mensagens.save(m);
    }

    public List<Mensagem> rascunhos(Long conversaId) {
        return mensagens.findByConversaIdOrderByCriadaEmAscIdAsc(conversaId).stream().filter(m -> m.getStatus() == Status.RASCUNHO).toList();
    }

    /** Aprovar: reserva atomicamente o rascunho, envia pelo WhatsApp fora da transação e confirma no banco (evita envio duplicado). */
    public Mensagem aprovarRascunho(Long conversaId, Long mensagemId) {
        record Preparado(Conversa conversa, Tipo tipo, String texto, String midiaUrl) {
        }
        Preparado p = tx.execute(s -> {
            Mensagem m = mensagens.findById(mensagemId).orElseThrow(() -> new Erros.NaoEncontrado("Mensagem não encontrada."));
            if (!m.getConversaId().equals(conversaId)) throw new Erros.NaoEncontrado("Rascunho não pertence a esta conversa.");
            if (m.getStatus() != Status.RASCUNHO) throw new Erros.Conflito("Essa mensagem não é mais um rascunho.");
            Conversa c = conversas.findById(conversaId).orElseThrow();
            exigirJanela(c);
            if (mensagens.reservarRascunho(conversaId, mensagemId) != 1) {
                throw new Erros.Conflito("Essa mensagem já está sendo enviada ou não é mais um rascunho.");
            }
            return new Preparado(c, m.getTipo(), m.getTexto(), m.getMidiaUrl());
        });
        String wamid;
        try {
            wamid = p.tipo() == Tipo.IMAGEM ? para(p.conversa().getWhatsapp()).enviarImagem(p.conversa().getWhatsapp(), p.midiaUrl(), p.texto())
                    : para(p.conversa().getWhatsapp()).enviarTexto(p.conversa().getWhatsapp(), p.texto());
        } catch (RuntimeException e) {
            tx.executeWithoutResult(s -> mensagens.liberarRascunho(mensagemId));
            throw e;
        }
        return tx.execute(s -> {
            Mensagem atual = mensagens.findById(mensagemId).orElseThrow();
            atual.setWamid(wamid);
            atual.setStatus(Status.ENVIADA);
            atual.setCriadaEm(agora());
            atual = mensagens.save(atual);
            Conversa fresca = conversas.findById(conversaId).orElseThrow();
            fresca.setUltimaMensagemEm(atual.getCriadaEm());
            conversas.save(fresca);
            tocar(conversaId);
            avisarQuadro();
            return atual;
        });
    }

    @Transactional
    public int descartarRascunhos(Long conversaId) {
        List<Mensagem> r = rascunhos(conversaId);
        r.forEach(m -> {
            m.setStatus(Status.DESCARTADA);
            mensagens.save(m);
        });
        return r.size();
    }

    /** A agente chamou a equipe: a conversa fica marcada como aguardando uma pessoa, mas a IA continua respondendo. */
    @Transactional
    public void passarParaEquipe(Conversa c, String motivo) {
        evento(c.getId(), "Equipe avisada: " + motivo);
        avisarQuadro();
        Conversa fresca = conversas.findById(c.getId()).orElseThrow();
        fresca.setAguardandoHumano(true);
        conversas.save(fresca);
        c.setAguardandoHumano(true);
    }

    /** Aviso interno na conversa do cliente (se ele já conversou pelo WhatsApp), para a equipe ver no painel. */
    @Transactional
    public void avisarNaConversaDoCliente(Long clienteId, String texto) {
        clientes.findById(clienteId).filter(cl -> cl.getWhatsapp() != null && !cl.getWhatsapp().isBlank())
                .flatMap(cl -> conversas.findFirstByWhatsappIn(ClienteController.variantesDoTelefone(cl.getWhatsapp().replaceAll("\\D", ""))))
                .ifPresent(c -> {
                    evento(c.getId(), texto);
                    avisarQuadro();
                });
    }

    @Transactional
    public Mensagem evento(Long conversaId, String texto) {
        Mensagem m = new Mensagem();
        m.setConversaId(conversaId);
        m.setDirecao(Direcao.SISTEMA);
        m.setAutor(Autor.SISTEMA);
        m.setTipo(Tipo.EVENTO);
        m.setTexto(texto);
        m.setCriadaEm(agora());
        return mensagens.save(m);
    }

    @Transactional
    public Card mover(Card card, Coluna destino, String quem) {
        Coluna atual = colunas.findById(card.getColunaId()).orElseThrow();
        if (!atual.getFunilId().equals(destino.getFunilId())) throw new Erros.Conflito("Essa coluna é de outro funil.");
        if (!atual.getId().equals(destino.getId())) {
            card.setColunaId(destino.getId());
            card.setAtualizadoEm(agora());
            cards.save(card);
            avisarQuadro();
            evento(card.getConversaId(), "Movido para a etapa " + destino.getNome() + (quem == null ? "" : " por " + quem));
        }
        return card;
    }

    @Transactional
    public void aplicarTag(Card card, Tag tag) {
        if (cardTags.findByCardIdAndTagId(card.getId(), tag.getId()).isEmpty()) cardTags.save(new CardTag(card.getId(), tag.getId()));
        tocar(card.getConversaId());
        avisarQuadro();
    }

    @Transactional
    public void removerTag(Card card, Tag tag) {
        cardTags.findByCardIdAndTagId(card.getId(), tag.getId()).ifPresent(cardTags::delete);
        tocar(card.getConversaId());
        avisarQuadro();
    }

    /** Passagem para humano: a IA não responde mais nessa conversa até alguém retomar. */
    @Transactional
    public void pausarIa(Conversa c, String motivo) {
        Conversa fresca = conversas.findById(c.getId()).orElseThrow();
        fresca.setIaPausada(true);
        fresca.setAguardandoHumano(false);
        conversas.save(fresca);
        c.setIaPausada(true);
        c.setAguardandoHumano(false);
        cards.findByConversaId(fresca.getId()).ifPresent(card ->
                tags.findByNome(TAG_IA_PAUSADA).ifPresent(t -> aplicarTag(card, t)));
        evento(fresca.getId(), "IA pausada: " + motivo);
        avisarQuadro();
    }

    @Transactional
    public void retomarIa(Conversa c, String quem) {
        Conversa fresca = conversas.findById(c.getId()).orElseThrow();
        fresca.setIaPausada(false);
        conversas.save(fresca);
        c.setIaPausada(false);
        cards.findByConversaId(fresca.getId()).ifPresent(card ->
                tags.findByNome(TAG_IA_PAUSADA).ifPresent(t -> removerTag(card, t)));
        evento(fresca.getId(), "IA retomada por " + quem);
        avisarQuadro();
    }

    private void tocar(Long conversaId) {
        cards.findByConversaId(conversaId).ifPresent(card -> {
            card.setAtualizadoEm(agora());
            cards.save(card);
        });
    }

    private LocalDateTime agora() {
        return LocalDateTime.now(clock);
    }
}
