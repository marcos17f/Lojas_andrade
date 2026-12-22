package br.com.marcoslab.lojasandrade.ordem;

import br.com.marcoslab.lojasandrade.agente.FerramentasLoja;
import br.com.marcoslab.lojasandrade.cliente.ClienteController.AparelhoRepository;
import br.com.marcoslab.lojasandrade.ordem.OrdemController.OrdemRepository;
import br.com.marcoslab.lojasandrade.ordem.OrdemServico.Status;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Optional;

/** Textos que a loja manda ao cliente sobre a OS. Preço, prazo e situação vêm da OS; o texto não inventa nada. */
@Component
public class OrdemMensagens {

    /** O que mandar: texto livre (na janela), chave do modelo e parâmetros (fora dela). */
    public record Mensagem(String texto, String chaveModelo, List<String> parametros) {
    }

    private final OrdemRepository ordens;
    private final AparelhoRepository aparelhos;
    private final FerramentasLoja ferramentas;
    private final String siteUrl;

    public OrdemMensagens(OrdemRepository ordens, AparelhoRepository aparelhos, FerramentasLoja ferramentas,
                          @Value("${app.site-url:http://localhost:3000}") String siteUrl) {
        this.ordens = ordens;
        this.aparelhos = aparelhos;
        this.ferramentas = ferramentas;
        this.siteUrl = siteUrl.replaceAll("/+$", "");
    }

    public String linkDaOs(OrdemServico o) {
        return siteUrl + "/os/" + o.getCodigoPublico();
    }

    public String linkDoRecibo(String codigo) {
        return siteUrl + "/recibo/" + codigo;
    }

    private String aparelho(OrdemServico o) {
        return aparelhos.findById(o.getAparelhoId()).map(a -> (a.getMarca() + " " + a.getModelo()).trim()).filter(s -> !s.isBlank()).orElse("aparelho");
    }

    private String horario() {
        String h = ferramentas.funcionamento();
        return h == null ? "" : " Funcionamos " + h + ".";
    }

    /**
     * A mensagem do tipo pedido, ou vazio se ela não faz mais sentido (ex.: o cliente já decidiu ou já retirou).
     * {@code tipo}: ORCAMENTO_ENVIADO, OS_PRONTA ou ESQUECIDO_*.
     */
    public Optional<Mensagem> para(String tipo, Long ordemId, String primeiroNome) {
        OrdemServico o = ordens.findById(ordemId).orElse(null);
        if (o == null || o.getCodigoPublico() == null) return Optional.empty();
        String ap = aparelho(o);
        String link = linkDaOs(o);
        if (tipo.equals("ORCAMENTO_ENVIADO")) {
            if (o.getStatus() != Status.AGUARDANDO_APROVACAO) return Optional.empty();
            return Optional.of(new Mensagem("Oi " + primeiroNome + "! O orçamento do seu " + ap + " (" + o.getNumero() + ") está pronto 😊 "
                    + "Veja as opções e aprove por aqui: " + link, "orcamento_os", List.of(primeiroNome, o.getNumero(), link)));
        }
        if (o.getStatus() != Status.PRONTO) return Optional.empty();
        if (tipo.equals("OS_PRONTA")) {
            return Optional.of(new Mensagem("Oi " + primeiroNome + "! Seu " + ap + " está pronto para retirada ✅" + horario()
                    + " Acompanhe por aqui: " + link, "os_pronta", List.of(primeiroNome, ap, link)));
        }
        return Optional.of(new Mensagem("Oi " + primeiroNome + "! Seu " + ap + " continua aqui na loja esperando por você 😊 Pode passar para retirar?"
                + horario(), "aparelho_esquecido", List.of(primeiroNome, ap)));
    }
}
