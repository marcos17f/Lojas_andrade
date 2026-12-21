package br.com.marcoslab.lojasandrade.followup;

import br.com.marcoslab.lojasandrade.cliente.Cliente;
import br.com.marcoslab.lojasandrade.cliente.ClienteController;
import br.com.marcoslab.lojasandrade.cliente.ClienteController.ClienteRepository;
import br.com.marcoslab.lojasandrade.crm.Card;
import br.com.marcoslab.lojasandrade.crm.Conversa;
import br.com.marcoslab.lojasandrade.crm.CrmRepos.CardRepository;
import br.com.marcoslab.lojasandrade.crm.CrmRepos.ColunaRepository;
import br.com.marcoslab.lojasandrade.crm.CrmRepos.ConversaRepository;
import br.com.marcoslab.lojasandrade.crm.CrmService;
import br.com.marcoslab.lojasandrade.ordem.OrdemStatusMudou;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * O ciclo do serviço no Kanban: quando a OS anda, o card do cliente anda junto (orçamento, na bancada, pronto, retirado), a venda entra
 * no valor do card e, na entrega, o pós-venda é agendado. Só mexe em quem já tem conversa; uma falha aqui nunca atrapalha a OS.
 */
@Component
public class OrdemSync {

    private static final Logger log = LoggerFactory.getLogger(OrdemSync.class);

    private final ClienteRepository clientes;
    private final ConversaRepository conversas;
    private final CardRepository cards;
    private final ColunaRepository colunas;
    private final CrmService crm;
    private final FollowupService followups;

    public OrdemSync(ClienteRepository clientes, ConversaRepository conversas, CardRepository cards, ColunaRepository colunas, CrmService crm, FollowupService followups) {
        this.clientes = clientes;
        this.conversas = conversas;
        this.cards = cards;
        this.colunas = colunas;
        this.crm = crm;
        this.followups = followups;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void aoMudar(OrdemStatusMudou e) {
        try {
            Cliente cliente = clientes.findById(e.clienteId()).orElse(null);
            if (cliente == null || cliente.getWhatsapp() == null) return;
            Conversa conversa = conversas.findFirstByWhatsappIn(ClienteController.variantesDoTelefone(cliente.getWhatsapp())).orElse(null);
            if (conversa == null) return;
            Card card = cards.findByConversaId(conversa.getId()).orElse(null);
            if (card == null) return;

            String destino = switch (e.status()) {
                case "ORCAMENTO" -> "Orçamento enviado";
                case "RECEBIDO", "APROVADO" -> "Na loja / em análise";
                case "PRONTO" -> "Pronto para retirada";
                case "ENTREGUE" -> "Retirado / venda fechada";
                default -> null;
            };
            if (destino != null) {
                colunas.findByFunilIdOrderByPosicao(crm.funilPadrao().getId()).stream().filter(c -> c.getNome().equals(destino)).findFirst()
                        .ifPresent(col -> crm.mover(card, col, "sistema (ordem de serviço)"));
            }
            if ("ENTREGUE".equals(e.status())) {
                if (e.total() != null && e.total().signum() > 0) {
                    card.setValor(e.total());
                    cards.save(card);
                }
                followups.agendarPosVenda(conversa.getId(), e.ordemId());
            }
        } catch (RuntimeException ex) {
            log.warn("Não foi possível acompanhar a OS no Kanban ({})", ex.getClass().getSimpleName());
        }
    }
}
