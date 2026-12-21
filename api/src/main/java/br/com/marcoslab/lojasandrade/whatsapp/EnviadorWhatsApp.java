package br.com.marcoslab.lojasandrade.whatsapp;

import java.util.List;

/** Saída para o WhatsApp. Cada método devolve o wamid (id da mensagem no WhatsApp). */
public interface EnviadorWhatsApp {

    String enviarTexto(String paraDigitos, String texto);

    String enviarImagem(String paraDigitos, String url, String legenda);

    /** Modelo (template) aprovado pela Meta; obrigatório fora da janela de 24 h. */
    String enviarModelo(String paraDigitos, String nomeModelo, List<String> parametros);
}
