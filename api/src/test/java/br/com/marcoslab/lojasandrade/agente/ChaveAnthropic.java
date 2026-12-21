package br.com.marcoslab.lojasandrade.agente;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;

/** Onde os testes com o Claude de verdade acham a chave: o arquivo local api/.chave-anthropic.local ou a variável ANTHROPIC_API_KEY (fora do Git). */
public final class ChaveAnthropic {

    private ChaveAnthropic() {
    }

    /** Vazio quando não há chave: os testes reais se pulam. */
    public static String ler() {
        return ler("ANTHROPIC_API_KEY", ".chave-anthropic.local");
    }

    /** Mesma busca para outro provedor (ex.: GEMINI_API_KEY e .chave-gemini.local). */
    public static String ler(String variavel, String arquivo) {
        // o arquivo do projeto vale mais que a variável do sistema (que pode ser de outra conta ou estar vencida)
        for (Path p : new Path[]{Path.of(arquivo), Path.of("api", arquivo)}) {
            try {
                if (Files.isRegularFile(p)) {
                    String c = Files.readString(p).strip();
                    if (!c.isEmpty()) return c;
                }
            } catch (IOException e) {
                // sem acesso ao arquivo: trata como sem chave
            }
        }
        String env = System.getenv(variavel);
        return env != null ? env.strip() : "";
    }
}
