package br.com.marcoslab.lojasandrade.agente;

import java.math.BigDecimal;
import java.util.List;

/**
 * O modelo de IA só faz duas coisas: entender o que o cliente disse (extrair) e escrever os balões com um tom natural
 * (redigir). Quem decide o que acontece é o {@link Roteiro}. Trocável: simulado, Claude, outro.
 */
public interface Llm {

    enum Intencao { ATENDIMENTO, HORARIO, PRECO, PRODUTO, GARANTIA, STATUS_APARELHO, DESCONTO, PAGAMENTO, JURIDICO, IRRITADO, FORA_ESCOPO, REMARCAR, CANCELAR, CONFIRMAR, AGRADECIMENTO, ENDERECO }

    /** Um item da conversa recente (cliente = true, agente ou equipe = false). */
    record Turno(boolean cliente, String texto) {
    }

    record PedidoExtracao(String mensagem, String passo, List<String> lojas, List<String> horariosOferecidos, List<Turno> historico) {
    }

    /** Tudo que o cliente informou nesta mensagem; {@code null} onde a mensagem não diz nada. */
    record Extracao(Intencao intencao, String aparelho, String modelo, String defeito, String unidade, String nome, Boolean aceitou,
                    String escolhaHorario, String produto, Boolean antecipar) {
        public static Extracao vazia() {
            return new Extracao(Intencao.ATENDIMENTO, null, null, null, null, null, null, null, null, null);
        }
    }

    record PedidoRedacao(String nomeAgente, List<String> baloes, List<String> obrigatorios, List<Turno> historico) {
    }

    record Uso(long entrada, long saida, BigDecimal custoUsd) {
        public static final Uso ZERO = new Uso(0, 0, BigDecimal.ZERO);

        public Uso mais(Uso o) {
            return new Uso(entrada + o.entrada, saida + o.saida, custoUsd.add(o.custoUsd));
        }
    }

    record ResultadoExtracao(Extracao extracao, Uso uso) {
    }

    record ResultadoRedacao(List<String> baloes, Uso uso) {
    }

    ResultadoExtracao extrair(PedidoExtracao pedido);

    ResultadoRedacao redigir(PedidoRedacao pedido);

    /** Descrição curta de uma foto de aparelho (E8). */
    String descreverImagem(byte[] dados, String tipoMime);

    /** Transcrição de um áudio do cliente; vazio se o modelo não ouve áudio. */
    default java.util.Optional<String> transcreverAudio(byte[] dados, String tipoMime) {
        return java.util.Optional.empty();
    }
}
