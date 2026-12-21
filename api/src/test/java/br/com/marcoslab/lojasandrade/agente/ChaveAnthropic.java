package br.com.marcoslab.lojasandrade.agente;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;

/** Onde os testes com o Claude de verdade acham a chave: variável ANTHROPIC_API_KEY ou o arquivo local api/.chave-anthropic.local (fora do Git). */
public final class ChaveAnthropic {

    private ChaveAnthropic() {
    }

    /** Vazio quando não há chave: os testes reais se pulam. */
    public static String ler() {
        String env = System.getenv("ANTHROPIC_API_KEY");
        if (env != null && !env.isBlank()) return env.strip();
        for (Path p : new Path[]{Path.of(".chave-anthropic.local"), Path.of("api", ".chave-anthropic.local")}) {
            try {
                if (Files.isRegularFile(p)) {
                    String c = Files.readString(p).strip();
                    if (!c.isEmpty()) return c;
                }
            } catch (IOException e) {
                // sem acesso ao arquivo: trata como sem chave
            }
        }
        return "";
    }
}
