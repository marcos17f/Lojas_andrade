package br.com.marcoslab.lojasandrade.config;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.util.HexFormat;

/** Códigos e tokens que não podem ser adivinhados (SecureRandom) e o hash que vai para o banco no lugar deles. */
public final class Tokens {

    private static final SecureRandom ALEATORIO = new SecureRandom();

    private Tokens() {
    }

    /** {@code bytes} aleatórios em hexadecimal (16 bytes = 32 caracteres). */
    public static String aleatorio(int bytes) {
        byte[] b = new byte[bytes];
        ALEATORIO.nextBytes(b);
        return HexFormat.of().formatHex(b);
    }

    /** Código numérico de {@code digitos} dígitos, com zeros à esquerda. */
    public static String numerico(int digitos) {
        return String.format("%0" + digitos + "d", ALEATORIO.nextInt((int) Math.pow(10, digitos)));
    }

    /** SHA-256 em hexadecimal (64 caracteres). Serve para tokens longos e aleatórios, não para senhas. */
    public static String sha256(String valor) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(valor.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    /** Compara em tempo constante (não deixa medir pelo tempo quantos caracteres acertou). */
    public static boolean iguais(String a, String b) {
        return a != null && b != null
                && MessageDigest.isEqual(a.getBytes(StandardCharsets.UTF_8), b.getBytes(StandardCharsets.UTF_8));
    }
}
