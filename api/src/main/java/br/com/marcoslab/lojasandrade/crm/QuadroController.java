package br.com.marcoslab.lojasandrade.crm;

import br.com.marcoslab.lojasandrade.agenda.Unidade;
import br.com.marcoslab.lojasandrade.agenda.UnidadeController.UnidadeRepository;
import br.com.marcoslab.lojasandrade.crm.CrmRepos.CampoRepository;
import br.com.marcoslab.lojasandrade.crm.CrmRepos.CardRepository;
import br.com.marcoslab.lojasandrade.crm.CrmRepos.CardTagRepository;
import br.com.marcoslab.lojasandrade.crm.CrmRepos.ColunaRepository;
import br.com.marcoslab.lojasandrade.crm.CrmRepos.ConversaRepository;
import br.com.marcoslab.lojasandrade.crm.CrmRepos.FunilRepository;
import br.com.marcoslab.lojasandrade.crm.CrmRepos.TagRepository;
import br.com.marcoslab.lojasandrade.erro.Erros;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/** O quadro Kanban: funis, colunas, cards, valor, resumo, responsável, tags e campos. Acesso só de DONO e ATENDENTE (ver SegurancaConfig). */
@RestController
public class QuadroController {

    private static final String COR = "^#[0-9a-fA-F]{6}$";

    public record TagDto(Long id, String nome, String cor) {
    }

    public record CardDto(Long id, Long ticket, Long conversaId, String nome, String whatsapp, BigDecimal valor, String resumo,
                          LocalDateTime atualizadoEm, boolean iaPausada, boolean aguardandoHumano, boolean naoLida, String responsavel,
                          Double posicao, List<TagDto> tags, Map<String, String> campos, boolean favorita, boolean arquivada) {
    }

    public record ColunaDto(Long id, String nome, String info, int posicao, String cor, Long unidadeId, BigDecimal total, int quantidade, List<CardDto> cards) {
    }

    public record QuadroDto(Long funilId, String funil, List<ColunaDto> colunas) {
    }

    public record FunilDto(Long id, String nome) {
    }

    public record NovoFunil(@NotBlank @Size(max = 80) String nome) {
    }

    public record NovaColuna(@NotBlank @Size(max = 80) String nome, @Size(max = 300) String info, @Pattern(regexp = COR) String cor, Long funilId) {
    }

    public record EditarColuna(@NotBlank @Size(max = 80) String nome, @Size(max = 300) String info, @Pattern(regexp = COR) String cor) {
    }

    public record Indice(@NotNull Integer indice) {
    }

    public record NovoCard(@NotBlank String nome, @NotBlank String whatsapp, Long colunaId, @DecimalMin("0.00") BigDecimal valor) {
    }

    public record Movimento(@NotNull Long colunaId, Integer indice) {
    }

    public record Dados(@DecimalMin("0.00") BigDecimal valor, @Size(max = 2000) String resumo) {
    }

    public record Responsavel(@Size(max = 80) String responsavel) {
    }

    private final CrmService crm;
    private final ConversaRepository conversas;
    private final FunilRepository funis;
    private final ColunaRepository colunas;
    private final CardRepository cards;
    private final TagRepository tags;
    private final CardTagRepository cardTags;
    private final CampoRepository campos;
    private final UnidadeRepository unidades;
    private final Clock clock;

    public QuadroController(CrmService crm, ConversaRepository conversas, FunilRepository funis, ColunaRepository colunas, CardRepository cards,
                            TagRepository tags, CardTagRepository cardTags, CampoRepository campos, UnidadeRepository unidades, Clock clock) {
        this.crm = crm;
        this.conversas = conversas;
        this.funis = funis;
        this.colunas = colunas;
        this.cards = cards;
        this.tags = tags;
        this.cardTags = cardTags;
        this.campos = campos;
        this.unidades = unidades;
        this.clock = clock;
    }

    private Card buscarCard(Long id) {
        return cards.findById(id).orElseThrow(() -> new Erros.NaoEncontrado("Card não encontrado."));
    }

    private Coluna buscarColuna(Long id) {
        return colunas.findById(id).orElseThrow(() -> new Erros.NaoEncontrado("Coluna não encontrada."));
    }

    private Funil buscarFunil(Long id) {
        return funis.findById(id).orElseThrow(() -> new Erros.NaoEncontrado("Funil não encontrado."));
    }

    private CardDto dto(Card c, Conversa v, List<TagDto> tagsDoCard, Map<String, String> camposDoCard) {
        return new CardDto(c.getId(), c.getId(), v.getId(), v.getNome() == null ? v.getWhatsapp() : v.getNome(), v.getWhatsapp(),
                c.getValor(), c.getResumo(), c.getAtualizadoEm(), v.isIaPausada(), v.isAguardandoHumano(), v.isNaoLida(), c.getResponsavel(),
                c.getPosicao(), tagsDoCard, camposDoCard, v.isFavorita(), v.isArquivada());
    }

    private CardDto dto(Card c) {
        Conversa v = conversas.findById(c.getConversaId()).orElseThrow();
        List<TagDto> tagsDoCard = cardTags.findByCardId(c.getId()).stream()
                .map(ct -> tags.findById(ct.getTagId()).orElseThrow()).map(t -> new TagDto(t.getId(), t.getNome(), t.getCor())).toList();
        Map<String, String> camposDoCard = new LinkedHashMap<>();
        this.campos.findByCardId(c.getId()).forEach(f -> camposDoCard.put(f.getChave(), f.getValor()));
        return dto(c, v, tagsDoCard, camposDoCard);
    }

    private ColunaDto colunaDto(Coluna col, List<CardDto> cards) {
        BigDecimal total = cards.stream().map(CardDto::valor).filter(v -> v != null).reduce(BigDecimal.ZERO, BigDecimal::add);
        return new ColunaDto(col.getId(), col.getNome(), col.getInfo(), col.getPosicao(), col.getCor(), col.getUnidadeId(), total, cards.size(), cards);
    }

    private QuadroDto quadro(Funil funil) {
        List<Coluna> cols = colunas.findByFunilIdOrderByPosicao(funil.getId());
        if (cols.isEmpty()) return new QuadroDto(funil.getId(), funil.getNome(), List.of());

        List<Card> todosCards = cards.findByColunaIdIn(cols.stream().map(Coluna::getId).toList());
        Map<Long, Conversa> convMap = conversas.findAllById(todosCards.stream().map(Card::getConversaId).distinct().toList())
                .stream().collect(Collectors.toMap(Conversa::getId, v -> v));

        List<Long> cardIds = todosCards.stream().map(Card::getId).toList();
        Map<Long, TagDto> tagMap = tags.findAll().stream()
                .collect(Collectors.toMap(Tag::getId, t -> new TagDto(t.getId(), t.getNome(), t.getCor())));
        Map<Long, List<TagDto>> tagsPorCard = new LinkedHashMap<>();
        if (!cardIds.isEmpty()) {
            for (CardTag ct : cardTags.findByCardIdIn(cardIds)) {
                TagDto td = tagMap.get(ct.getTagId());
                if (td != null) tagsPorCard.computeIfAbsent(ct.getCardId(), k -> new ArrayList<>()).add(td);
            }
        }
        Map<Long, Map<String, String>> camposPorCard = new LinkedHashMap<>();
        if (!cardIds.isEmpty()) {
            for (CampoCard f : campos.findByCardIdIn(cardIds)) {
                camposPorCard.computeIfAbsent(f.getCardId(), k -> new LinkedHashMap<>()).put(f.getChave(), f.getValor());
            }
        }
        Map<Long, List<Card>> cardsPorColuna = todosCards.stream().collect(Collectors.groupingBy(Card::getColunaId));

        List<ColunaDto> saida = cols.stream().map(col -> {
            List<CardDto> doCol = cardsPorColuna.getOrDefault(col.getId(), List.of()).stream()
                    .sorted(Comparator.comparing((Card c) -> convMap.get(c.getConversaId()).getUltimaMensagemEm()).reversed())
                    .map(c -> dto(c, convMap.get(c.getConversaId()), tagsPorCard.getOrDefault(c.getId(), List.of()),
                            camposPorCard.getOrDefault(c.getId(), Map.of())))
                    .toList();
            return colunaDto(col, doCol);
        }).toList();
        return new QuadroDto(funil.getId(), funil.getNome(), saida);
    }

    // ---------- funis ----------

    @GetMapping("/api/funis")
    public List<FunilDto> listarFunis() {
        return funis.findAll().stream().sorted(Comparator.comparing(Funil::getId)).map(f -> new FunilDto(f.getId(), f.getNome())).toList();
    }

    @GetMapping("/api/funis/padrao/quadro")
    public QuadroDto quadroPadrao() {
        return quadro(crm.funilPadrao());
    }

    @GetMapping("/api/funis/{id}/quadro")
    public QuadroDto quadroDoFunil(@PathVariable Long id) {
        return quadro(buscarFunil(id));
    }

    @PostMapping("/api/funis")
    @ResponseStatus(HttpStatus.CREATED)
    public FunilDto novoFunil(@Valid @RequestBody NovoFunil d) {
        Funil f = new Funil();
        f.setNome(d.nome().trim());
        f = funis.save(f);
        crm.avisarQuadro();
        return new FunilDto(f.getId(), f.getNome());
    }

    /** "Usar um modelo": funil de assistência técnica, com as etapas de orçamento, retirada e pronto repetidas por loja. */
    @PostMapping("/api/funis/modelo-assistencia")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public FunilDto modeloAssistencia() {
        Funil f = new Funil();
        f.setNome("Assistência técnica");
        f = funis.save(f);
        List<Unidade> lojas = unidades.findAll().stream().filter(Unidade::isAtiva).sorted(Comparator.comparing(Unidade::getId)).toList();
        List<String[]> etapas = new ArrayList<>();
        etapas.add(new String[]{"Em aberto", "#4b5563", "n"});
        etapas.add(new String[]{"Suporte", "#f97316", "n"});
        etapas.add(new String[]{"Agendado", "#2563eb", "n"});
        etapas.add(new String[]{"Orçamento Enviado", "#f59e0b", "u"});
        etapas.add(new String[]{"Pronto para retirada", "#16a34a", "u"});
        etapas.add(new String[]{"Retirado em loja", "#84cc16", "u"});
        etapas.add(new String[]{"Não qualificado", "#a3a635", "n"});
        etapas.add(new String[]{"Não fechado", "#dc2626", "n"});
        int pos = 1;
        for (String[] e : etapas) {
            if (e[2].equals("u") && !lojas.isEmpty()) {
                for (Unidade u : lojas) novaColuna(f.getId(), pos++, e[0] + " – " + u.getNome(), "Etapa \"" + e[0] + "\" da " + u.getNome(), e[1], u.getId());
            } else {
                novaColuna(f.getId(), pos++, e[0], null, e[1], null);
            }
        }
        crm.avisarQuadro();
        return new FunilDto(f.getId(), f.getNome());
    }

    private Coluna novaColuna(Long funilId, int posicao, String nome, String info, String cor, Long unidadeId) {
        Coluna c = new Coluna();
        c.setFunilId(funilId);
        c.setNome(nome);
        c.setInfo(info);
        c.setCor(cor);
        c.setUnidadeId(unidadeId);
        c.setPosicao(posicao);
        return colunas.save(c);
    }

    // ---------- colunas ----------

    @PostMapping("/api/colunas")
    @ResponseStatus(HttpStatus.CREATED)
    public ColunaDto criarColuna(@Valid @RequestBody NovaColuna d) {
        Funil funil = d.funilId() == null ? crm.funilPadrao() : buscarFunil(d.funilId());
        int proxima = colunas.findByFunilIdOrderByPosicao(funil.getId()).stream().mapToInt(Coluna::getPosicao).max().orElse(0) + 1;
        Coluna c = novaColuna(funil.getId(), proxima, d.nome().trim(), d.info() == null || d.info().isBlank() ? null : d.info().trim(), d.cor(), null);
        crm.avisarQuadro();
        return colunaDto(c, List.of());
    }

    @PutMapping("/api/colunas/{id}")
    public ColunaDto editarColuna(@PathVariable Long id, @Valid @RequestBody EditarColuna d) {
        Coluna c = buscarColuna(id);
        if (daAutomacao(c) && !c.getNome().equals(d.nome().trim())) {
            throw new Erros.Conflito("A etapa \"" + c.getNome() + "\" é usada pela automação (agente, OS e follow-up): dá para mudar a cor e a descrição, mas não o nome.");
        }
        c.setNome(d.nome().trim());
        c.setInfo(d.info() == null || d.info().isBlank() ? null : d.info().trim());
        c.setCor(d.cor());
        colunas.save(c);
        crm.avisarQuadro();
        return colunaDto(c, cards.findByColunaId(id).stream().map(this::dto).toList());
    }

    @DeleteMapping("/api/colunas/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void excluirColuna(@PathVariable Long id) {
        Coluna c = buscarColuna(id);
        if (daAutomacao(c)) throw new Erros.Conflito("A etapa \"" + c.getNome() + "\" é usada pela automação (agente, OS e follow-up) e não pode ser excluída.");
        if (!cards.findByColunaId(id).isEmpty()) throw new Erros.Conflito("A coluna tem cards: mova ou exclua os cards antes.");
        colunas.delete(c);
        crm.avisarQuadro();
    }

    private boolean daAutomacao(Coluna c) {
        return CrmService.ETAPAS_DA_AUTOMACAO.contains(c.getNome()) && c.getFunilId().equals(crm.funilPadrao().getId());
    }

    /** Muda a coluna de lugar dentro do funil (índice a partir de 0). */
    @PutMapping("/api/colunas/{id}/mover")
    @Transactional
    public void moverColuna(@PathVariable Long id, @Valid @RequestBody Indice d) {
        Coluna c = buscarColuna(id);
        List<Coluna> todas = new ArrayList<>(colunas.findByFunilIdOrderByPosicao(c.getFunilId()));
        todas.removeIf(x -> x.getId().equals(id));
        todas.add(Math.max(0, Math.min(d.indice(), todas.size())), c);
        for (int i = 0; i < todas.size(); i++) {
            todas.get(i).setPosicao(i + 1);
            colunas.save(todas.get(i));
        }
        crm.avisarQuadro();
    }

    // ---------- cards ----------

    @PostMapping("/api/cards")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public CardDto novoCard(@Valid @RequestBody NovoCard d, Authentication auth) {
        Coluna inicial = d.colunaId() == null ? null : buscarColuna(d.colunaId());
        Conversa c = crm.obterConversa(d.whatsapp(), d.nome(), null, inicial);
        Card card = cards.findByConversaId(c.getId()).orElseThrow();
        if (inicial != null && !card.getColunaId().equals(inicial.getId())) card = crm.mover(card, inicial, auth.getName());
        if (d.valor() != null) {
            card.setValor(d.valor());
            cards.save(card);
        }
        crm.avisarQuadro();
        return dto(card);
    }

    /** Muda de coluna; com {@code indice}, também escolhe a posição dentro dela (ordem manual). */
    @PutMapping("/api/cards/{id}/mover")
    @Transactional
    public CardDto mover(@PathVariable Long id, @Valid @RequestBody Movimento d, Authentication auth) {
        Card antes = buscarCard(id);
        boolean mudouColuna = !antes.getColunaId().equals(d.colunaId());
        Card card = crm.mover(antes, buscarColuna(d.colunaId()), auth.getName());
        if (d.indice() != null) {
            List<Card> naColuna = cards.findByColunaId(card.getColunaId()).stream().filter(c -> !c.getId().equals(card.getId())).toList();
            // uma consulta só para a data da última mensagem de todos (antes era uma por comparação da ordenação)
            Map<Long, LocalDateTime> ultima = new HashMap<>();
            conversas.findAllById(naColuna.stream().map(Card::getConversaId).toList()).forEach(v -> ultima.put(v.getId(), v.getUltimaMensagemEm()));
            List<Card> alvo = new ArrayList<>(naColuna.stream()
                    .sorted(Comparator.comparing((Card c) -> c.getPosicao() == null ? Double.MAX_VALUE : c.getPosicao())
                            .thenComparing(c -> ultima.get(c.getConversaId()), Comparator.nullsLast(Comparator.reverseOrder()))).toList());
            alvo.add(Math.max(0, Math.min(d.indice(), alvo.size())), card);
            for (int i = 0; i < alvo.size(); i++) alvo.get(i).setPosicao((double) i);
            cards.saveAll(alvo);
            if (!mudouColuna) crm.avisarQuadro();
        }
        return dto(card);
    }

    @PutMapping("/api/cards/{id}")
    public CardDto editar(@PathVariable Long id, @Valid @RequestBody Dados d) {
        Card c = buscarCard(id);
        c.setValor(d.valor());
        c.setResumo(d.resumo() == null || d.resumo().isBlank() ? null : d.resumo().trim());
        c.setAtualizadoEm(LocalDateTime.now(clock));
        cards.save(c);
        crm.avisarQuadro();
        return dto(c);
    }

    @PutMapping("/api/cards/{id}/responsavel")
    public CardDto atribuir(@PathVariable Long id, @Valid @RequestBody Responsavel d) {
        Card c = buscarCard(id);
        c.setResponsavel(d.responsavel() == null || d.responsavel().isBlank() ? null : d.responsavel().trim());
        cards.save(c);
        crm.avisarQuadro();
        return dto(c);
    }

    /** Remove o card do quadro (a conversa e o histórico continuam guardados). */
    @DeleteMapping("/api/cards/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    public void excluir(@PathVariable Long id) {
        Card c = buscarCard(id);
        cardTags.deleteAll(cardTags.findByCardId(id));
        campos.deleteAll(campos.findByCardId(id));
        cards.delete(c);
        crm.avisarQuadro();
    }

    @GetMapping("/api/tags")
    public List<TagDto> listarTags() {
        return tags.findAll().stream().map(t -> new TagDto(t.getId(), t.getNome(), t.getCor())).toList();
    }

    @PostMapping("/api/cards/{id}/tags/{tagId}")
    public CardDto aplicarTag(@PathVariable Long id, @PathVariable Long tagId) {
        Card c = buscarCard(id);
        crm.aplicarTag(c, tags.findById(tagId).orElseThrow(() -> new Erros.NaoEncontrado("Tag não encontrada.")));
        return dto(c);
    }

    @DeleteMapping("/api/cards/{id}/tags/{tagId}")
    public CardDto removerTag(@PathVariable Long id, @PathVariable Long tagId) {
        Card c = buscarCard(id);
        crm.removerTag(c, tags.findById(tagId).orElseThrow(() -> new Erros.NaoEncontrado("Tag não encontrada.")));
        return dto(c);
    }

    /** Grava os campos enviados; um valor vazio apaga o campo. */
    @PutMapping("/api/cards/{id}/campos")
    @Transactional
    public CardDto gravarCampos(@PathVariable Long id, @RequestBody Map<String, String> d) {
        Card c = buscarCard(id);
        d.forEach((chave, valor) -> {
            String k = chave.trim();
            if (k.isEmpty() || k.length() > 60) throw new Erros.Validacao(Map.of("campos", "Nome de campo inválido."));
            if (valor != null && valor.trim().length() > 300) throw new Erros.Validacao(Map.of("campos", "Valor do campo grande demais (máx. 300 caracteres)."));
            var atual = campos.findByCardIdAndChave(c.getId(), k);
            if (valor == null || valor.isBlank()) atual.ifPresent(campos::delete);
            else if (atual.isPresent()) {
                atual.get().setValor(valor.trim());
                campos.save(atual.get());
            } else campos.save(new CampoCard(c.getId(), k, valor.trim()));
        });
        crm.avisarQuadro();
        return dto(c);
    }
}
