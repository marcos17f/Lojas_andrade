package br.com.marcoslab.lojasandrade.ordem;

import java.security.SecureRandom;
import java.util.Base64;

/** Código dos links públicos (OS e recibo): 128 bits aleatórios em base64url, 22 caracteres, impossível de adivinhar. */
public final class CodigoPublico {

    private static final SecureRandom ALEATORIO = new SecureRandom();

    private CodigoPublico() {
    }

    public static String novo() {
        byte[] b = new byte[16];
        ALEATORIO.nextBytes(b);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(b);
    }

    /** Só aceita o formato gerado aqui: barra entrada estranha antes de ir ao banco. */
    public static boolean valido(String codigo) {
        return codigo != null && codigo.matches("[A-Za-z0-9_-]{22}");
    }
}
