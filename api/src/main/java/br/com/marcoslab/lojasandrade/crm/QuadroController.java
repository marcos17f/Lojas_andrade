package br.com.marcoslab.lojasandrade.crm;

import br.com.marcoslab.lojasandrade.crm.CrmRepos.CampoRepository;
import br.com.marcoslab.lojasandrade.crm.CrmRepos.CardRepository;
import br.com.marcoslab.lojasandrade.crm.CrmRepos.CardTagRepository;
import br.com.marcoslab.lojasandrade.crm.CrmRepos.ColunaRepository;
import br.com.marcoslab.lojasandrade.crm.CrmRepos.ConversaRepository;
import br.com.marcoslab.lojasandrade.crm.CrmRepos.TagRepository;
import br.com.marcoslab.lojasandrade.erro.Erros;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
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
import java.time.LocalDateTime;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** O quadro Kanban: colunas, cards, valor, resumo, tags e campos. Acesso só de DONO e ATENDENTE (ver SegurancaConfig). */
@RestController
public class QuadroController {

    public record TagDto(Long id, String nome, String cor) {
    }

    public record CardDto(Long id, Long ticket, Long conversaId, String nome, String whatsapp, BigDecimal valor, String resumo,
                          LocalDateTime atualizadoEm, boolean iaPausada, boolean aguardandoHumano, List<TagDto> tags,
                          Map<String, String> campos) {
    }

    public record ColunaDto(Long id, String nome, String info, int posicao, BigDecimal total, int quantidade, List<CardDto> cards) {
    }

    public record QuadroDto(Long funilId, String funil, List<ColunaDto> colunas) {
    }

    public record NovaColuna(@NotBlank String nome, String info) {
    }

    public record NovoCard(@NotBlank String nome, @NotBlank String whatsapp) {
    }

    public record Movimento(@NotNull Long colunaId) {
    }

    public record Dados(@DecimalMin("0.00") BigDecimal valor, String resumo) {
    }

    private final CrmService crm;
    private final ConversaRepository conversas;
    private final ColunaRepository colunas;
    private final CardRepository cards;
    private final TagRepository tags;
    private final CardTagRepository cardTags;
    private final CampoRepository campos;

    public QuadroController(CrmService crm, ConversaRepository conversas, ColunaRepository colunas, CardRepository cards,
                            TagRepository tags, CardTagRepository cardTags, CampoRepository campos) {
        this.crm = crm;
        this.conversas = conversas;
        this.colunas = colunas;
        this.cards = cards;
        this.tags = tags;
        this.cardTags = cardTags;
        this.campos = campos;
    }

    private Card buscarCard(Long id) {
        return cards.findById(id).orElseThrow(() -> new Erros.NaoEncontrado("Card não encontrado."));
    }

    private CardDto dto(Card c) {
        Conversa v = conversas.findById(c.getConversaId()).orElseThrow();
        List<TagDto> tagsDoCard = cardTags.findByCardId(c.getId()).stream()
                .map(ct -> tags.findById(ct.getTagId()).orElseThrow()).map(t -> new TagDto(t.getId(), t.getNome(), t.getCor())).toList();
        Map<String, String> campos = new LinkedHashMap<>();
        this.campos.findByCardId(c.getId()).forEach(f -> campos.put(f.getChave(), f.getValor()));
        return new CardDto(c.getId(), c.getId(), v.getId(), v.getNome() == null ? v.getWhatsapp() : v.getNome(), v.getWhatsapp(),
                c.getValor(), c.getResumo(), c.getAtualizadoEm(), v.isIaPausada(), v.isAguardandoHumano(), tagsDoCard, campos);
    }

    @GetMapping("/api/funis/padrao/quadro")
    public QuadroDto quadro() {
        Funil funil = crm.funilPadrao();
        List<ColunaDto> saida = colunas.findByFunilIdOrderByPosicao(funil.getId()).stream().map(col -> {
            // mais recente primeiro: a última mensagem manda na ordem
            List<CardDto> doCol = cards.findByColunaId(col.getId()).stream()
                    .sorted(Comparator.comparing((Card c) -> conversas.findById(c.getConversaId()).orElseThrow().getUltimaMensagemEm()).reversed())
                    .map(this::dto).toList();
            BigDecimal total = doCol.stream().map(CardDto::valor).filter(v -> v != null).reduce(BigDecimal.ZERO, BigDecimal::add);
            return new ColunaDto(col.getId(), col.getNome(), col.getInfo(), col.getPosicao(), total, doCol.size(), doCol);
        }).toList();
        return new QuadroDto(funil.getId(), funil.getNome(), saida);
    }

    @PostMapping("/api/colunas")
    @ResponseStatus(HttpStatus.CREATED)
    public ColunaDto novaColuna(@Valid @RequestBody NovaColuna d) {
        Funil funil = crm.funilPadrao();
        int proxima = colunas.findByFunilIdOrderByPosicao(funil.getId()).stream().mapToInt(Coluna::getPosicao).max().orElse(0) + 1;
        Coluna c = new Coluna();
        c.setFunilId(funil.getId());
        c.setNome(d.nome().trim());
        c.setInfo(d.info() == null || d.info().isBlank() ? null : d.info().trim());
        c.setPosicao(proxima);
        c = colunas.save(c);
        return new ColunaDto(c.getId(), c.getNome(), c.getInfo(), c.getPosicao(), BigDecimal.ZERO, 0, List.of());
    }

    @PostMapping("/api/cards")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public CardDto novoCard(@Valid @RequestBody NovoCard d) {
        Conversa c = crm.obterConversa(d.whatsapp(), d.nome(), null);
        return dto(cards.findByConversaId(c.getId()).orElseThrow());
    }

    @PutMapping("/api/cards/{id}/mover")
    public CardDto mover(@PathVariable Long id, @Valid @RequestBody Movimento d, Authentication auth) {
        Coluna destino = colunas.findById(d.colunaId()).orElseThrow(() -> new Erros.NaoEncontrado("Coluna não encontrada."));
        return dto(crm.mover(buscarCard(id), destino, auth.getName()));
    }

    @PutMapping("/api/cards/{id}")
    public CardDto editar(@PathVariable Long id, @Valid @RequestBody Dados d) {
        Card c = buscarCard(id);
        c.setValor(d.valor());
        c.setResumo(d.resumo() == null || d.resumo().isBlank() ? null : d.resumo().trim());
        c.setAtualizadoEm(LocalDateTime.now());
        return dto(cards.save(c));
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
            var atual = campos.findByCardIdAndChave(c.getId(), k);
            if (valor == null || valor.isBlank()) atual.ifPresent(campos::delete);
            else if (atual.isPresent()) {
                atual.get().setValor(valor.trim());
                campos.save(atual.get());
            } else campos.save(new CampoCard(c.getId(), k, valor.trim()));
        });
        return dto(c);
    }
}
