package br.com.marcoslab.lojasandrade.ordem;

import java.math.BigDecimal;

/** Publicado quando a OS avança de status (o CRM acompanha: o card anda no funil e, na entrega, agenda o pós-venda). */
public record OrdemStatusMudou(Long ordemId, Long clienteId, String status, BigDecimal total) {
}
