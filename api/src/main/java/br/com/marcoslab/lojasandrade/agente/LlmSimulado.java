package br.com.marcoslab.lojasandrade.agente;

import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression;
import org.springframework.stereotype.Component;

import java.text.Normalizer;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Sem ANTHROPIC_API_KEY a agente usa este "modelo": entende por palavras-chave e não reescreve os balões (mantém o texto padrão).
 * Serve para os testes e para a loja funcionar sem chave. Não é tão esperto quanto o Claude.
 */
@Component
@ConditionalOnExpression("!(('${app.agente.provedor:claude}' != 'gemini' and !'${app.agente.anthropic-api-key:}'.isEmpty()) or ('${app.agente.provedor:claude}' == 'gemini' and !'${app.agente.gemini-api-key:}'.isEmpty()))")
public class LlmSimulado implements Llm {

    private static final Pattern PADRAO_MODELO = Pattern.compile(
            "\\b(iphone|galaxy|samsung|moto|motorola|redmi|xiaomi|poco|lg|asus|positivo|ipad|ps[345]|xbox)[ -]?([a-z]*\\d+[a-z]*)?( (pro|max|plus|ultra|lite|mini))*");
    private static final Pattern HORA = Pattern.compile("\\b(\\d{1,2})\\s*(?:[:h]\\s*(\\d{2})?)\\b");
    private static final Pattern ISO = Pattern.compile("\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}");

    /** Minúsculas e sem acento, para casar palavras-chave. */
    static String norm(String s) {
        return Normalizer.normalize(s == null ? "" : s.toLowerCase(), Normalizer.Form.NFD).replaceAll("\\p{M}", "");
    }

    private static boolean tem(String t, String regex) {
        return Pattern.compile(regex).matcher(t).find();
    }

    @Override
    public ResultadoExtracao extrair(PedidoExtracao p) {
        String t = norm(p.mensagem());
        Intencao intencao = Intencao.ATENDIMENTO;
        if (tem(t, "procon|processo|advogad|justica|juiz|reclame aqui")) intencao = Intencao.JURIDICO;
        else if (tem(t, "absurdo|palhacada|horrivel|pessimo|vergonha|ridicul|inadmissivel|lixo|enganad|roubo|nunca mais|demora demais")) intencao = Intencao.IRRITADO;
        else if (tem(t, "desconto|mais barato|abaixa|baixa o preco|ultimo preco|faz por|melhor preco")) intencao = Intencao.DESCONTO;
        else if (tem(t, "\\bpix\\b|parcel|boleto|link de pagamento|forma de pagamento|cartao|pagar|pagamento")) intencao = Intencao.PAGAMENTO;
        else if (tem(t, "garantia")) intencao = Intencao.GARANTIA;
        else if (tem(t, "ja ficou pronto|ficou pronto|meu aparelho ja|como esta o meu|status do|ja consertaram|ja arrumaram|ja deu pra pegar")) intencao = Intencao.STATUS_APARELHO;
        else if (tem(t, "remarcar|trocar o horario|mudar o horario|outro horario|adiar|antecipar")) intencao = Intencao.REMARCAR;
        else if (tem(t, "cancelar|desmarcar")) intencao = Intencao.CANCELAR;
        else if (tem(t, "(^|\\W)(confirmado|confirmo|estarei la|pode deixar|vou sim)(\\W|$)")) intencao = Intencao.CONFIRMAR;
        else if (tem(t, "igreja|religi|politic|futebol|bitcoin|namorad|piada|receita de|previsao do tempo|horoscopo|jogo do bicho|eleicao")) intencao = Intencao.FORA_ESCOPO;
        else if (tem(t, "endereco|onde fica|onde voces ficam|localizacao|como chego")) intencao = Intencao.ENDERECO;
        else if (tem(t, "que horas|horario de funcionamento|horario de atendimento|abre(m)?\\b|fecha(m)? que horas|esta(o)? aberto")) intencao = Intencao.HORARIO;
        else if (tem(t, "^\\W*(ok )?(muito )?(obrigad[oa]|brigad[oa]|valeu|vlw|tchau|falou|ate mais)\\W*$")) intencao = Intencao.AGRADECIMENTO;
        else if (tem(t, "quanto|valor|preco|custa|orcamento|sai por quanto")) intencao = Intencao.PRECO;
        else if (tem(t, "pelicula|capinha|capa |carregador|fone|caixa de som|cabo |comprar|comprar um|tem .*novo")
                && !tem(t, "quebr|trinc|conserta|arrum|nao liga|nao carrega|molhou|defeito|problema")) intencao = Intencao.PRODUTO;

        String aparelho = null;
        if (tem(t, "celular|iphone|samsung|motorola|moto |xiaomi|redmi|galaxy|smartphone|poco")) aparelho = "celular";
        else if (tem(t, "tablet|ipad")) aparelho = "tablet";
        else if (tem(t, "notebook|laptop|macbook")) aparelho = "notebook";
        else if (tem(t, "videogame|video game|ps[345]|xbox|playstation|nintendo|switch")) aparelho = "videogame";
        else if (tem(t, "computador|\\bpc\\b")) aparelho = "computador";

        String modelo = null;
        Matcher m = PADRAO_MODELO.matcher(t);
        if (m.find()) modelo = capitalizar(m.group().trim());

        String defeito = null;
        if (tem(t, "molh|agua|liquido|caiu na")) defeito = tem(t, "tela|display") ? "tela com líquido" : "contato com líquido";
        else if (tem(t, "(tela|display|vidro).*(quebr|trinc|rach)|(quebr|trinc|rach).*(tela|display|vidro)")) defeito = "tela quebrada";
        else if (tem(t, "bateria|descarreg|dura pouco|esquent|inchou")) defeito = "bateria";
        else if (tem(t, "nao liga|nao esta ligando|morreu|nao da sinal")) defeito = "não liga";
        else if (tem(t, "nao carrega|carreg|conector|entrada do carregador|nao pega carga")) defeito = "não carrega";
        else if (tem(t, "camera")) defeito = "câmera";
        else if (tem(t, "som|audio|microfone|alto falante|nao ouve")) defeito = "áudio";
        else if (tem(t, "tela")) defeito = "tela";
        else if (tem(t, "problema|defeito|estragou|travando|lento|nao funciona")) defeito = p.mensagem().strip();

        String unidade = "UNIDADE".equals(p.passo()) || tem(t, "loja|unidade|outra|na primeira|na segunda") ? p.mensagem().strip() : null;

        String nome = null;
        Matcher n = Pattern.compile("(?:meu nome e|me chamo|sou o|sou a|aqui e o|aqui e a|nome:)\\s+([a-z]+(?: [a-z]+){0,2})").matcher(t);
        if (n.find()) nome = capitalizar(n.group(1));
        else if ("RESERVA_NOME".equals(p.passo())) {
            String limpo = p.mensagem().replaceAll("[^\\p{L} ]", " ").trim().replaceAll("\\s+", " ");
            if (!limpo.isEmpty() && limpo.split(" ").length <= 4 && !tem(t, "\\d")) nome = capitalizar(norm(limpo));
        }

        Boolean aceitou = null;
        if (tem(t, "(^|\\W)(nao|agora nao|sem interesse|prefiro nao|deixa pra la|nao quero)(\\W|$)") && !tem(t, "nao sei")) aceitou = Boolean.FALSE;
        else if (tem(t, "(^|\\W)(sim|claro|pode|com certeza|faz sentido|quero|bora|beleza|fechado|aceito|gostaria|uhum|isso|ok|pode ser|vamos)(\\W|$)")) aceitou = Boolean.TRUE;

        String escolha = null;
        if (!p.horariosOferecidos().isEmpty()) {
            Matcher iso = ISO.matcher(p.mensagem());
            if (iso.find()) escolha = iso.group();
            else if (tem(t, "primeir|opcao 1|^1$|^1\\W|\\b1\\)|a 1\\b")) escolha = "1";
            else if (tem(t, "segund|opcao 2|^2$|^2\\W|\\b2\\)|a 2\\b")) escolha = "2";
            else {
                Matcher h = HORA.matcher(t);
                if (h.find()) escolha = String.format("%02d:%s", Integer.parseInt(h.group(1)), h.group(2) == null ? "00" : h.group(2));
            }
        }

        String produto = intencao == Intencao.PRODUTO ? p.mensagem().strip() : null;
        Boolean antecipar = intencao == Intencao.REMARCAR && tem(t, "antecipar|mais cedo|adiantar") ? Boolean.TRUE : null;
        return new ResultadoExtracao(new Extracao(intencao, aparelho, modelo, defeito, unidade, nome, aceitou, escolha, produto, antecipar), Uso.ZERO);
    }

    private static String capitalizar(String s) {
        StringBuilder b = new StringBuilder();
        for (String w : s.split(" ")) {
            if (w.isEmpty()) continue;
            b.append(Character.toUpperCase(w.charAt(0))).append(w.substring(1)).append(' ');
        }
        return b.toString().trim();
    }

    @Override
    public ResultadoRedacao redigir(PedidoRedacao p) {
        return new ResultadoRedacao(p.baloes(), Uso.ZERO);
    }

    @Override
    public String descreverImagem(byte[] dados, String tipoMime) {
        return "[foto enviada pelo cliente]";
    }
}
