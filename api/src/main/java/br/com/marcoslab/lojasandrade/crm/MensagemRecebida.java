package br.com.marcoslab.lojasandrade.crm;

/** Publicado quando uma mensagem NOVA do cliente é registrada (o agente escuta). */
public record MensagemRecebida(Long conversaId, Long mensagemId) {
}
