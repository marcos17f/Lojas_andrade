package br.com.marcoslab.lojasandrade.whatsapp;

import java.util.List;

/** Saída para o WhatsApp. Cada método devolve o wamid (id da mensagem no WhatsApp). */
public interface EnviadorWhatsApp {

    String enviarTexto(String paraDigitos, String texto);

    String enviarImagem(String paraDigitos, String url, String legenda);

    /** Modelo (template) aprovado pela Meta; obrigatório fora da janela de 24 h. Quem não tem modelos (Evolution) manda o texto pronto. */
    /** A Meta só deixa mandar texto livre até 24 h depois da última mensagem do cliente; a Evolution não tem essa regra. */
    default boolean temJanela24h() {
        return true;
    }

    String enviarModelo(String paraDigitos, String nomeModelo, List<String> parametros, String textoRenderizado);
}
