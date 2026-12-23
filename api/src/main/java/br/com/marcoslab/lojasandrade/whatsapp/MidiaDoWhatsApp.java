package br.com.marcoslab.lojasandrade.whatsapp;

import java.util.Optional;

/** Baixa o arquivo de uma foto ou áudio recebido (Evolution). Vazio quando não deu para baixar ou passou do limite. */
public interface MidiaDoWhatsApp {

    /** Limite por arquivo: foto e áudio de cliente cabem nisso; acima disso a agente pede para escrever. */
    int MAX_BYTES = 10 * 1024 * 1024;

    record Arquivo(byte[] dados, String tipoMime) {
    }

    Optional<Arquivo> baixarMidia(String idMensagem);
}
